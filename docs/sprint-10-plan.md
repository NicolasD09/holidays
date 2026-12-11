# Sprint 10 (go-live on Cloudflare) Implementation Plan

> **For agentic workers:** Part A is for Kevin (implement) and Pam (test). Part B is for the human only.

**Goal:** the app is online on Cloudflare, against its own production database.

**Architecture:** static files served by **Cloudflare Workers static assets** (Cloudflare's recommended choice for new sites, over Pages). No server code, no change under `src/`. Cloudflare builds from GitHub on every push to `main`.

**Replaces:** Part B of `docs/sprint-09-plan.md`.

## Global Constraints

- Branch `sprint/10-mise-en-ligne`, from `sprint/09-mise-en-ligne` (from `main` once Sprint 9 is merged).
- No new dependency in `package.json`: Cloudflare runs `npx wrangler deploy` itself (`wrangler` is its deployment tool).
- No agent creates accounts, deploys, or runs `supabase db push`.
- Pages are never indexed (RM-11). No automatic purge (ADR-010). No Sentry.

## Review Focus

1. Opening or reloading `/t/<slug>/results` directly returns the app, not a 404.
2. The trip address is not sent to other sites (`Referrer-Policy`).
3. Production is never built with the development database keys.
4. A later `db push` does not hit production by mistake.

---

# Part A: prepare the repository (agents, no account needed)

## 10.1 Cloudflare configuration

**Files**
- Create `wrangler.jsonc`:

```jsonc
{
  "name": "holidays",
  "compatibility_date": "2026-12-11",
  "assets": {
    "directory": "./dist/",
    "not_found_handling": "single-page-application"
  }
}
```

- Delete `public/_redirects`: the setting above does its job, and a catch-all rule can be rejected as a loop.
- Create `public/_headers`:

```
/*
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

- Create `.nvmrc` containing `22` (same Node version as CI).
- Add `.wrangler` to `.gitignore`.

**Test (Pam):** `npm run build`, then `npx wrangler@4 dev`. `/t/abc/results` returns 200 with the app; `curl -I /` shows the four headers; an `/assets/*.js` file shows the long cache. `npx wrangler@4 deploy --dry-run` succeeds. All existing checks stay green.

## 10.2 Deployment guide and docs

**Files**
- Create `docs/deploiement.md` (in French, like the other docs): Part B below as a checklist, plus how to roll back (Cloudflare dashboard → Deployments → previous version → Rollback).
- Modify `docs/04-architecture-technique.md` §4.1, §4.8, §4.9: Cloudflare Workers; no preview builds.
- Modify `docs/08-sprints.md`: move the production line of Sprint 9 into a new "Sprint 10 — Mise en ligne" section.
- Modify `.env.example`: use `VITE_SUPABASE_PUBLISHABLE_KEY`.

---

# Part B: go live (human, postponed)

## B1. Production database

1. On supabase.com, create the project `holidays-prod`.
2. Authentication → enable **Anonymous sign-ins**.
3. In the repo:
   ```bash
   npx supabase link --project-ref <prod-ref>
   npx supabase migration list --linked
   npx supabase db push
   ```
4. **Link back to development:** `npx supabase link --project-ref ghjcfetegsdmyesxdrhb`.

Do not load `seed.sql` in production.

## B2. Cloudflare

1. Create a Cloudflare account.
2. Workers & Pages → **Create application** → GitHub → pick the repository. Name it `holidays` (must match `wrangler.jsonc`).
3. Production branch `main`. Build command `npm run build`. Deploy command `npx wrangler deploy`.
4. Settings → Build → **Build variables**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, both from `holidays-prod`. Never the `service_role` key.
5. Turn **off** builds for other branches: they would use the production keys.
6. Deploy. The address is `holidays.<your-account>.workers.dev`.

## B3. Domain (optional)

The domain's DNS must be managed by Cloudflare. Then: the Worker → Settings → **Domains & Routes** → add a custom domain.

## B4. Check, on a real phone

1. Open the address, create a trip, share the link to a second phone.
2. Join and vote; the score moves on the first phone without reloading.
3. Reload on the recap page: no error.
4. Blind mode: before voting, no one else's vote is visible.
5. Add to home screen: correct icon and name.
6. Lighthouse mobile: accessibility ≥ 95.

## Risks

| Risk | Handling |
|---|---|
| Cloudflare deploys `main` even if the GitHub checks fail | merge only when checks are green |
| `db push` aimed at the wrong project | B1 step 4; `migration list --linked` before any push |
| Cloudflare dashboard labels differ from this guide | not verified in a real account; adjust the guide at first deployment |

## Open questions (needed at go-live only)

1. **Product name?** Default: "Vacances".
2. **Own domain?** Default: the free `workers.dev` address.
