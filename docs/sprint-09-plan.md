# Sprint 9 (finish & go-live) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans, task by task. Kevin implements, Pam tests.

**Goal:** v1 is fast, accessible, installable and monitored, then put online.

**Architecture:** unchanged layering. No new screen or domain concept. Monitoring sits behind one small module (`lib/monitoring.ts`) so nothing else knows about Sentry.

**Spec:** `docs/08-sprints.md` (Sprint 9, §8.2, §8.5), `docs/03` §3.11, `docs/04` §4.2/4.10, `docs/05` §5.5, `docs/02` RM-08/09/11/12.

> **Change, decided by the human on 2026-12-11:** no automatic purge. Task 7.5a is cancelled and migration `20260101001200_purge.sql` was removed; deletion stays manual (docs/07, ADR-010). Ignore every purge and `pg_cron` step below.

## Global Constraints

- Branch `sprint/09-mise-en-ligne` from `main` (`26c0c3d`). Never commit to `main`.
- No `supabase db push`: the human runs it.
- **No new dependency without the human's yes** (see Open questions). Tasks that need one say so.
- Initial JavaScript ≤ 200 KB gzip (`npm run check:size`).
- The trip slug is a secret (RM-11): it never leaves for a third party.
- Visible strings in `src/lib/labels.ts`. No `any`. Applied migrations are never edited.
- Done = `lint`, `typecheck`, `test`, `build`, `check:size`, `bash supabase/tests/local/run.sh`, `test:security`, `test:e2e` all green.

## Review Focus

1. Someone opens an invite link on slow 4G: no blank screen while the trip code loads.
2. Blind mode, dates category: after my first painted day, the others' days appear without a reload.
3. The purge must not touch a trip active in the last 180 days.
4. An error report from `/t/<slug>/…` must not contain the slug.
5. No Sentry address configured (local, CI, fork): the app behaves exactly as today.

---

# Part A: build now

Order: 7.3 → 7.1 → 7.5 → 7.4 → 7.2. Splitting first (1 KB of headroom left); accessibility last, so it audits the final screens. One commit per task.

## 7.3 Route splitting

Already in place: every page is lazy, and CI runs the size check. What is left in the initial load is the trip layout, which drags in Supabase and zod (the validation library).

Measured on `26c0c3d` with a temporary build: **today 199.0 KB; with `TripLayout` lazy 114.2 KB.**

**Files:** modify `src/app/router.tsx`, `src/app/router.test.tsx`.

- Load `TripLayout` with `lazy()`, like the pages.
- Start that import immediately when `window.location.pathname.startsWith('/t/')`, so an invite link does not wait for React before fetching it:

```ts
const loadTripLayout = () => import('@/app/layouts/TripLayout')
if (window.location.pathname.startsWith('/t/')) void loadTripLayout()
```

- Replace the file's comment that argues for eager loading.
- Limit: this speeds up `/`, `/new`, `/mine`. An invite link still downloads about the same total. Say so in the PR.

**Tests:** router tests use `findBy…` for trip routes; `npm run build && npm run check:size` reports under 130 KB.

## 7.1 Blind mode, end to end

The database rules exist and are tested (`security.test.ts` §3, `02-rls.sql`). Two gaps remain.

**Files:** modify `src/features/voting/hooks/useAvailability.ts` (+ new test), `supabase/tests/security.test.ts`; create `e2e/vote-aveugle.spec.ts`.

- **Bug (found by reading, not run):** after painting dates, `useAvailability` never refetches availabilities, so in blind mode the others' days stay hidden until a later refetch. Fix: in `onSuccess`, invalidate `qk.availabilities(categoryId)` **only if** `context.previous` held no entry for `participantId` (first paint). Later paints keep today's no-flicker behaviour.
- Add to `security.test.ts` §3: a dates category returns none of others' `availabilities` before painting, and returns them after.

**Tests:** hook: first paint invalidates, second does not. e2e: organizer turns blind mode on in settings; B sees no score and the blind notice; B votes; scores appear.

**PR recipe:** include the raw API request for doc 08 recipe step 1.

## 7.5 Purge, invalid link, error monitoring

### a. Purge (no dependency)

**Files:** create `supabase/migrations/20260101001200_purge.sql`; modify `supabase/tests/local/02-rls.sql`, `supabase/README.md`, `types/database.ts` if regenerated, `labels.ts`, `CreateTripPage.tsx`, `TripDetailsCard.tsx`.

- `app_purge_stale_trips() returns void`, `security definer`, `set search_path = public`, `revoke all ... from public, anon, authenticated`.
- Body, from doc 03 §3.11: `open`/`closed` with `last_activity_at` older than 180 days → `archived`; `archived` older than 365 days → deleted.
- Schedule daily at 04:00 as `archive-stale-trips`, only when `pg_cron` is listed in `pg_available_extensions` (the local test database does not have it).
- RM-12 requires telling users, and no screen does: add one quiet line at creation and in settings.

**Tests:** set `last_activity_at` to 179 days (untouched), 181 (archived), 366 on an archived trip (gone, with a closed category inside).

### b. Invalid link

The page already exists (`NotFoundPage`), and archived trips already land on it. Only check it against doc 05 É8 on a phone; no code expected.

### c. Sentry (**needs a yes, question 1**)

**Files:** create `src/lib/monitoring.ts` + test; modify `main.tsx`, `RouteErrorBoundary.tsx`, `.env.example`.

```ts
export function scrubSlug(text: string): string          // '/t/AbC123…/c/x' → '/t/[slug]/c/x'
export function initMonitoring(): void                   // no-op without VITE_SENTRY_DSN
export function reportError(error: unknown): void        // no-op until loaded
```

- `@sentry/react` loaded by dynamic `import()` only when the DSN (Sentry project address) is set: zero bytes in the initial load.
- No personal data, no session replay, sample rate set. Run `scrubSlug` on every URL, message and breadcrumb before sending, including Supabase request URLs carrying `p_slug` or `slug=eq.`.
- `RouteErrorBoundary.componentDidCatch` calls `reportError`.

**Tests:** `scrubSlug` on page URLs and API URLs; without a DSN, `reportError` does nothing.

## 7.4 Installable app (no dependency)

**Files:** create `public/manifest.webmanifest`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png` (180 px); modify `index.html`.

- Manifest: `name`/`short_name` "Vacances" (until question 3), `start_url: "/mine"`, `display: "standalone"`, `theme_color: "#0d7f8c"`, `lang: "fr"`.
- PNGs rendered once from `favicon.svg` with Playwright (already installed), then committed.
- No service worker and no `vite-plugin-pwa`: offline use is not required (doc 02 §2.7).
- iOS may give the installed app separate storage from Safari, so a person can appear as new there. Check on a real iPhone; note the result in the PR.

**Tests:** e2e: the manifest is served, parses, and every icon it lists returns 200.

## 7.2 Accessibility audit (**needs a yes, question 2**)

**Files:** create `e2e/accessibilite.spec.ts`; fix whatever it reports.

- `@axe-core/playwright` (development only). Scan `/`, `/new`, `/mine`, join screen, hub, each category type, recap, settings, invalid link; light and dark.
- Fail on `serious` and `critical`.
- Manual: full keyboard pass; Lighthouse mobile accessibility ≥ 95.
- If refused: Lighthouse and keyboard pass only, no automated guard.

## Oscar's Sprint 8 findings: include none

| Finding | Decision |
|---|---|
| Organizer merges someone into themselves and sees blind votes | skip: the organizer can already switch blind mode off |
| Unfiltered realtime DELETE causes refetches | skip: Supabase cannot filter DELETE; revisit with real traffic |
| `last_seen_at` update on each visit | skip: `app_join_trip` is only called from the join screen, so visits do not trigger it |
| Dead UPDATE branch in the comments trigger | skip: harmless, not worth a migration |

---

# Part B: go-live (waits on the human)

Nothing here starts before: a name (Q1), a domain (Q2), a `holidays-prod` Supabase project, a host account.

**Host default: Cloudflare Pages** (`public/_redirects` already fits it, Netlify too).

| # | Who | Step |
|---|---|---|
| 1 | human | Create `holidays-prod`; enable anonymous sign-ins; enable the `pg_cron` extension |
| 2 | human | `npx supabase link --project-ref <prod>`, then `npx supabase db push`. No seed |
| 3 | human | **Link back to `holidays-dev`**, so the next push does not hit production |
| 4 | human | In SQL editor, check `select * from cron.job` shows `archive-stale-trips` |
| 5 | human | Connect the repo to the host: build `npm run build`, output `dist`, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SENTRY_DSN` |
| 6 | human | Point the domain |
| 7 | agent | If the name changed: `index.html`, manifest, `labels.ts`, icons |
| 8 | human | Doc 08 recipe on production, on a real phone |

## Risks

| Risk | Handling |
|---|---|
| Purge deletes real data and cannot be undone | thresholds tested on both sides; first deletion is at least 365 days away |
| `db push` aimed at the wrong project | step 3; `supabase migration list --linked` before any push |
| Extra loading step on invite links after splitting | import started before React renders |
| axe finds many problems | fix `serious`/`critical` only; list the rest as debt in the PR |

## Open questions

1. **Add `@sentry/react`?** It is listed in doc 04 §4.2, but needs a Sentry account and DSN from you. Default: skip 7.5c, ship without monitoring.
2. **Add `@axe-core/playwright`?** Docs 04/05 ask for an axe audit, but this package is not in doc 04 §4.2. Default: do not add it; manual audit.
3. **Product name (Q1)?** Default: keep "Vacances".
4. **Domain and host (Q2)?** Default: Cloudflare Pages with its free address.
