# Sprint 8 (realtime & group life) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans, task by task. Kevin implements, Pam tests.

**Goal:** votes and comments move live, the group sees who is missing, and the organizer can clean up participants.

**Architecture:** unchanged layering. Pure domain rules in `src/lib/` (no React, no Supabase), data access in `features/*/api/`, use cases in `hooks/`, components receive props. Access rules live in Postgres (RLS + RPC), never in the UI.

**Tech stack:** React 19, TanStack Query 5, supabase-js 2 (Realtime `postgres_changes`), Postgres, Vitest, Playwright. **No new dependency.**

**Spec:** `docs/08-sprints.md` (Sprint 8, §8.2, §8.5), `docs/02` (RM-04, 07, 15), `docs/03` §3.4/3.6/3.10, `docs/04` §4.3/4.5/4.6.

## Global Constraints

- Branch `sprint/08-temps-reel` from `origin/main` (contains `11df3cd`). Never commit to `main`.
- No `supabase db push`: the human runs it.
- `budget_answers` emits **no** realtime event. Do **not** publish `trips` or `categories` either: a `budget_answers` write updates `trips.last_activity_at`, so publishing `trips` would signal budget activity.
- Realtime **invalidates** queries, never patches the cache.
- Budget amounts stay readable by their author only, including after a merge.
- RM-15: no deadline, countdown, or "late" wording anywhere.
- All visible strings in `src/lib/labels.ts`. No `any`. `supabase` imported only from `features/*/api/` and `lib/`.
- A feature never imports another feature's `components/`; shared UI goes to `components/common/`.
- Applied migrations are never edited. New SQL functions: `set search_path = public`, `revoke all ... from public, anon`.
- Done = `lint`, `typecheck`, `test`, `build`, `check:size`, `bash supabase/tests/local/run.sh`, `test:e2e` all green.

## Review Focus

1. Another participant **retracts** a vote (a DELETE): the score must move on my screen.
2. Merge/remove a participant who voted in a **closed** category: must succeed, not raise `category_closed`.
3. Organizer merges someone into **themselves**: must not gain that person's budget amount.
4. Phone sleeps, socket reconnects: the screen catches up without a reload.
5. A removed participant with the page open: falls back to the join screen, no crash.

## Order

6.1 → 6.5 → 6.2 → 6.3 → 6.4 → 6.6. (Avatars come early because participation, comments and admin display them.) One commit per task.

---

## 6.1 Realtime

**Files**
- Create: `supabase/migrations/20260101000900_realtime.sql`
- Create: `src/lib/realtimeKeys.ts` (pure) + `.test.ts`
- Create: `src/lib/realtime.ts` (`useTripRealtime`)
- Modify: `src/app/layouts/TripLayout.tsx` (mount the hook), `supabase/tests/local/02-rls.sql`, `supabase/README.md`

**Interfaces**
```ts
// realtimeKeys.ts
export type RealtimeTable = 'votes' | 'options' | 'availabilities' | 'participants' | 'decisions' | 'comments'
export type RealtimeChange = {
  table: RealtimeTable
  event: 'INSERT' | 'UPDATE' | 'DELETE'
  row: { category_id?: string; participant_id?: string }   // empty on DELETE
}
export function keysFor(change: RealtimeChange, ctx: { tripId: string; slug: string; meId: string }): QueryKey[]
// realtime.ts
export function useTripRealtime(ctx: { tripId: string; slug: string; meId: string } | null): void
```

**Mapping**

| Table | Keys to invalidate |
|---|---|
| votes | `results(cat)`, `progress`; nothing if `participant_id === meId` (optimistic state already there) |
| availabilities | `availabilities(cat)`, `progress`; nothing if mine |
| options | `options(cat)`, `results(cat)`, `progress` |
| participants | `participants`, `me`, `progress`, `tripPreview(slug)` |
| decisions | `decisions`, `categories`, `tripPreview(slug)`, `progress`, `['category', cat]` |
| comments | `['trip', tripId, 'comments']` |
| any DELETE | `cat` is unknown: replace per-category keys with the prefix `['category']`; the hook excludes `my-votes` keys from that prefix |

**Decisions**
- Publication: `votes, options, availabilities, participants, decisions`. The migration first creates `supabase_realtime` if absent (the local Postgres has none).
- Supabase **cannot filter DELETE events**. So per table: one binding for INSERT and UPDATE filtered `trip_id=eq.<id>`, and one unfiltered DELETE binding. DELETE payloads carry only the primary key, so nothing leaks; the cost is an extra refetch when another trip deletes a row.
- Do not use `replica identity full`.
- Coalesce invalidations over 250 ms (painting a calendar emits one event per day).
- On every `SUBSCRIBED` after the first, invalidate everything for the trip (reconnect catch-up).
- Cleanup with `supabase.removeChannel`. Channel `trip:<tripId>`.

**Tests (Pam)**
- `realtimeKeys.test.ts`: one case per table row above; own vote → `[]`; DELETE on votes → contains `['category']`.
- `02-rls.sql`: the set in `pg_publication_tables` for `supabase_realtime` equals exactly the published list; `budget_answers`, `trips`, `categories` absent.
- `e2e/temps-reel.spec.ts`, two browser contexts: A votes → B's score changes without reload; A retracts → B's score changes.
- Update existing tests that render `TripLayout` to mock `@/lib/realtime`.

## 6.5 Avatars

**Files:** create `src/lib/avatar.ts` + test, `src/components/common/ParticipantAvatar.tsx`; modify `CategoryCard`/hub header where participants are shown.

```ts
export function avatarFor(p: Pick<Participant,'id'|'avatar_emoji'|'avatar_color'>): { emoji: string; color: string }
export function ParticipantAvatar(props: { participant: Participant; size?: 'sm' | 'md' }): JSX.Element
```
- Derived from a hash of `id`; a stored column value wins. No migration, no picker (picking is story B11, priority P2).
- Colors from a fixed list of theme-safe values; the name is always available as text or `aria-label`.

**Tests:** same id → same result; stored values win.

## 6.2 Participation: who voted, who is missing

**Files:** create `src/components/common/ParticipationList.tsx` + test; modify `src/features/trip/hub-navigation.ts` (+ test), `TripHubPage.tsx`, `voting/pages/CategoryPage.tsx`, `labels.ts`.

```ts
export function splitParticipation(
  categories: Category[], progress: TripProgress, participants: Participant[]
): { answered: Participant[]; missing: Participant[] }   // includes me
export function ParticipationList(props: { answered: Participant[]; missing: Participant[] }): JSX.Element
```
- Data already exists (`app_trip_participation`). No SQL.
- Same rule as `missingParticipants`, which becomes a thin wrapper over this function (drops me, returns names). Budget categories never name anyone.
- A single-category trip redirects away from the hub, so `CategoryPage` shows the list when `categories.length === 1`.

**Tests:** answered/missing split; budget-only trip → both empty; component renders names under each group.

## 6.3 "Relancer" button

**Files:** modify `src/lib/share.ts` (+ test), `features/trip/components/ShareSheet.tsx` (optional `message?: string` prop), `TripHubPage.tsx`, `CategoryPage.tsx` (single-category case), `labels.ts`.

```ts
export function reminderMessage(title: string, missingNames: string[], url: string): string
```
- Organizer only; hidden when nobody is missing. Names everyone missing (no "+2 autres").
- Copy: `Pour « {title} », il manque encore l’avis de {A, B et C}. C’est par ici 👉` then the link.
- The app only prepares text; it sends nothing.

**Tests:** all names present; message does not match `/urgent|retard|délai|avant le|dernier|vite/i`; button absent for non-organizer. Since `CategoryPage` (voting) cannot import `ShareSheet` (trip), move `ShareSheet` to `components/common/` (update imports in `TripHubPage` and `CreateTripPage`).

## 6.4 Comments per option

**Files**
- Create: `supabase/migrations/20260101001000_comments.sql`, `features/voting/api/comments.ts`, `features/voting/hooks/useComments.ts`, `features/voting/components/CommentThread.tsx` + test
- Modify: `OptionCard.tsx`, `CategoryPage.tsx`, `lib/queryKeys.ts` (replace `comments(optionId)` with `comments(tripId)`), `lib/realtimeKeys.ts`, `lib/realtime.ts`, `types/database.ts`, `types/domain.ts`, `errors.ts`, `labels.ts`

**Schema:** `comments(id, trip_id → trips cascade, option_id not null → options cascade, participant_id → participants set null, body text check 1..1000, created_at)`, index `(trip_id, created_at)`. Drops the nullable `category_id` of doc 03: nothing uses it.

**RLS:** select: `app_is_participant(trip_id)`. insert: `participant_id = app_current_participant(trip_id)` **and** the option belongs to `trip_id`. delete: own, or organizer. No update. `revoke all from anon, authenticated; grant select, insert, delete to authenticated`. Add `app_touch_last_activity` trigger; add table to the publication. Comments stay open on closed categories.

```ts
export function listComments(tripId: string): Promise<Comment[]>
export function addComment(input: { tripId: string; optionId: string; participantId: string; body: string }): Promise<void>
export function deleteComment(id: string): Promise<void>
```
- One query per trip, grouped by option on the client (no query per card).
- `OptionCard` gets a `footer?: ReactNode` slot; `CategoryPage` passes the thread, collapsed as "💬 3 commentaires".
- Body rendered as plain text. Author null → "Ancien participant".

**Tests:** `02-rls.sql`: outsider reads 0; cannot post as someone else; cannot post on another trip's option; cannot delete another's comment; organizer can. Component: count, send, empty body disabled. e2e: A comments → B sees it live.

## 6.6 Participant admin: rename, remove, merge

**Files**
- Create: `supabase/migrations/20260101001100_participant_admin.sql`, `features/admin/api/participants.ts`, `features/admin/components/ParticipantAdmin.tsx` + test
- Modify: `TripSettingsPage.tsx`, `types/database.ts`, `errors.ts` (`name_taken`, `cannot_remove_organizer`, `invalid_merge`, `participant_not_found`), `labels.ts`

**RPCs** (security definer, organizer only, else `not_organizer`)

| Function | Rule |
|---|---|
| `app_rename_participant(p_participant uuid, p_name text)` | trimmed 1..40; case-insensitive clash → `name_taken` |
| `app_remove_participant(p_participant uuid)` | organizer cannot be removed. Votes, availabilities, budget cascade; options and comments stay, author null (RM-07) |
| `app_merge_participants(p_source uuid, p_target uuid)` | same trip, distinct, source not organizer, else `invalid_merge`. Moves data, then deletes source |

**Merge rules** (target always wins)
- votes, approval mode: move unless target voted on the same option.
- votes, single/multiple: move only if target has no vote in that category (respects the cap).
- availabilities: move unless target has that `(category, day)`.
- options, comments: reassign to target.
- **budget_answers: never moved**, deleted with the source. Moving it would let an organizer merge someone into themselves and read their amount.
- `auth_uid` is never transferred. The removed device sees the join screen again.

**Closed categories.** Today `app_guard_closed_category` blocks the cascade, so removing anyone who voted in a closed category fails. In this migration, `create or replace` the guard to return early when `current_setting('app.participant_admin', true) = 'on'`; only `app_remove_participant` and `app_merge_participants` set it, with `set_config(..., true)` (transaction-local; clients cannot call `set_config` through the API). Decisions are not recomputed.

**Close two direct paths** (same migration)
- `revoke delete on participants from authenticated` (all removal goes through the RPC).
- `revoke update on participants from authenticated; grant update (display_name, avatar_emoji, avatar_color)`. Today a participant can rewrite their own `trip_id` or `is_organizer`.

**UI:** list with avatar; rename inline; remove with confirmation; merge = "this one is a duplicate of…", with a confirmation that says the duplicate's budget answer is dropped and its device must rejoin. After success invalidate `['trip', tripId]` and `['category']`.

**Tests (`02-rls.sql`)**
- non-organizer gets `not_organizer` on all three RPCs;
- merge moves a non-conflicting vote, keeps target's on conflict, including in a closed category;
- after merging into the organizer, organizer's `budget_answers` count is unchanged;
- remove works with votes in a closed category; options survive with `created_by` null;
- a normal vote on a closed category still raises `category_closed`;
- direct `delete from participants` and `update ... set trip_id` are refused.

Component: organizer row has no remove/merge; merge needs confirmation.

---

## Human steps before the recipe

1. `npm run db:push` on `holidays-dev` (3 migrations), then regenerate `src/types/database.ts`. Until then Kevin edits the types by hand, and `test:security` and e2e for new features cannot pass.
2. Play the 5-step recipe of doc 08. Step 2: in the network tab, no websocket message mentions `budget_answers`.

## Risks

| Risk | Handling |
|---|---|
| In blind mode, someone who has not voted receives no vote events (RLS), so their "who answered" count is stale until refetch | accepted; refreshes on focus and on their own vote |
| Unfiltered DELETE events cause refetches across trips | negligible at this scale; coalesced |
| Merged-away device rejoins and recreates the duplicate | confirmation text says which record to keep; real fix is "C'est déjà moi" (not in sprint) |
| Realtime e2e is timing-sensitive | assert with `expect.poll`, 10 s timeout, no fixed sleeps |
| Category add/rename by the organizer is not live | not required by the recipe |

## Open questions (default applied if no answer)

1. Merge drops the duplicate's budget answer. **Default: drop** (confidentiality).
2. Should people pick their own avatar now? **Default: no**, assigned automatically.
3. In blind mode, comments are visible before voting and may reveal opinions. **Default: visible** (doc 03 policy).
4. Revoking direct `delete`/`update` on participants also removes self-leave via the API; no screen uses it. **Default: revoke.**
