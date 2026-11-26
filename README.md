# Redder Christmas 2026 

A private family Christmas list site. Everyone keeps a wish list; everyone else can browse it and
mark items "gotten", and **the list owner never finds out** what was gotten, by whom, or when.

Several families share one site: each family has its own password, and the password you enter
decides which family you join. Families never see each other's people, lists, ideas or claims.
Families are listed in `src/server/families.ts`.

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Neon Postgres + Drizzle · hosted on Vercel.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000, passwords: snowman (Redder), reindeer (Palmbos), gingerbread (Webb), candycane (Knappe)
```

No database setup is needed locally: without `DATABASE_URL` the app uses an on-disk PGlite
database in `.pglite/` that migrates itself on startup. Delete that folder to start fresh.

## Tests

```bash
npm test             # unit + integration tests (in-memory Postgres), including the secrecy suite
npm run build && npm run e2e   # Playwright: real production build, two browsers (owner + gift-giver)
```

The secrecy rule is checked in three places:
- `tests/secrecy.test.ts`: every owner-facing query/action result is searched for claim data,
  claimer names and secret ideas; claimed vs. unclaimed items must look identical to the owner.
- A static test that `src/server/owner.ts` (the only data the owner's pages read) never touches the claims table.
- `e2e/family-flow.spec.ts`: records every HTML page, RSC payload and action response the owner
  receives while browsing and editing, and checks none of it leaks the claim or the secret idea.

## How secrecy works

| Layer | Where |
| --- | --- |
| Owner pages use a separate, claim-free query module returning only `OwnerItem` fields | `src/server/owner.ts` |
| Givers can't open their own list (`/family/<me>` redirects to My List) | `src/server/giver.ts`, `src/app/(app)/family/[userId]/page.tsx` |
| Owner edits/deletes return the same response whether or not an item was claimed; deletes are soft | `src/server/owner.ts` |
| Identity always comes from a signed cookie; every server action re-checks it | `src/server/session.ts`, `src/server/actions.ts` |

## Signing in: names + PINs

Tapping a name only picks who you are; you then enter that person's 4-digit PIN. New people pick a
PIN when they join; people who joined before PINs existed pick one the first time they tap their name.
Five wrong PINs lock that name for 15 minutes. Sessions carry a fingerprint of the PIN, so a new or
reset PIN signs that person out on every device. PINs are stored only as salted scrypt hashes
(`src/server/pin.ts`, `src/server/auth.ts`).

**Forgotten PIN:** go to `/admin`, sign in with `ADMIN_PASSWORD`, and press "Reset PIN". The person
picks a new PIN next time they tap their name. The admin page shows names and PIN status only, never
anything about lists or gifts. Without `ADMIN_PASSWORD` set, the admin page is closed. (Local dev: `admin`.)

## Deploy to Vercel

1. `npm i -g vercel` then `vercel login`.
2. Push this repo to GitHub and **Import** it at vercel.com/new (framework: Next.js, auto-detected).
3. In the Vercel project: **Storage → Create / Marketplace → Neon** → create a free database and
   connect it to the project. This sets `DATABASE_URL` automatically.
4. **Settings → Environment Variables**, add for Production (and Preview):
   - `FAMILY_PASSCODE`: the Redder family password (case-insensitive)
   - `PALMBOS_PASSCODE`: the Palmbos family password (must differ from the others; if unset, that family can't get in)
   - `WEBB_PASSCODE`: the Webb family password (same rules)
   - `KNAPPE_PASSCODE`: the Knappe family password (same rules)
   - `ADMIN_PASSWORD`: password for the `/admin` PIN-reset page (case-sensitive)
   - `SESSION_SECRET`: a random string of 32+ characters, e.g. `openssl rand -base64 32`
5. Redeploy. `npm run build` runs `scripts/migrate.ts` first, which creates/updates the tables.
6. Send the family the URL and the password.

Changing a family's password signs only that family's devices out of the gate (people keep their lists).
To add another family: add an entry to `src/server/families.ts` and set its password env var.
For local dev against Neon: `vercel link` then `vercel env pull .env.local`.
