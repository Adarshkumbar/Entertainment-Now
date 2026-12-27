# Deployment

## Environments

| System | Value |
| --- | --- |
| Live site | https://entertainmentnow.netlify.app |
| Firebase project | `entertainmentnow-588ee` |
| Firestore database | `(default)` |
| Netlify site | `entertainmentnow` |
| Netlify account | `adarshkumbar` |
| Deploy model | Netlify CLI, not Git-linked by default |

Local shell is Windows PowerShell. Use `npm` and `npx`.

## Local setup

1. Copy `.env.example` to `.env` and fill in the values. Never commit `.env`.
2. Install dependencies with `npm install`.
3. Start the frontend with `npm run dev`.
4. Start the app plus Netlify Functions with:
   `npx netlify-cli@latest dev --site entertainmentnow`.
5. Sign in to Firebase with `npx --yes firebase-tools@15.38.1 login` when
   deploying rules or indexes.

## Environment variables

Client variables are embedded in the browser bundle:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID` (optional)

Server-only variables:

- `TMDB_TOKEN`
- `OPENAI_API_KEY` (optional)
- `OPENAI_BASE_URL` (optional)
- `OPENAI_MODEL` (optional, default `gpt-4o-mini`)
- `FIREBASE_PROJECT_ID` (falls back to `VITE_FIREBASE_PROJECT_ID`)
- `MOCK_AUTH` (local dev only; ignored outside `NETLIFY_DEV`/`CONTEXT=dev`)
- `AI_MOCK` (test only)

Never add a `VITE_` prefix to a secret. Changing any Netlify environment variable
requires a redeploy.

## Firebase rules and indexes

`npm run deploy:rules` deploys both `firestore.rules` and
`firestore.indexes.json` using the pinned CLI:

```powershell
npm run deploy:rules
```

Run `npm run test:rules` first whenever rules, indexes, services, votes,
comments, or access control changed. The emulator requires Java. The review
cascade-delete and profile/media validation rules from G6/G14 require a rules
deploy after merge before they take effect in production.

## Production build and deploy

1. `npm run lint`
2. `npm run build`
3. Deploy only with explicit approval:

```powershell
npx netlify-cli@latest deploy --build --prod --context production --site entertainmentnow
```

`npm run build` runs `tsc -p tsconfig.server.json` and the Vite build. Netlify
also bundles the functions. Do not deploy a failing build.

## Verification

After a deploy, verify:

1. The live site loads the new hashed bundle.
2. TMDB proxy:
   `https://entertainmentnow.netlify.app/api/tmdb?endpoint=/movie/550`
   returns a real TMDB payload.
3. The client bundle does not contain `TMDB_TOKEN`, `OPENAI_API_KEY`, or the TMDB
   JWT value.
 4. `/api/tmdb?endpoint=/movie/550/watch/providers` and
    `/api/tmdb?endpoint=/watch/providers/movie` return TMDB payloads.
 5. Firestore rejects anonymous reads to private collections.
 6. New Firestore queries do not fail with `failed-precondition` (missing index).
 7. Sign-up, sign-in, library write, diary write, and review render still work.

## Token rotation

1. Revoke the leaked token at the provider. Replacing only the Netlify value is
   not enough.
2. Create the replacement token.
3. Update the local `.env` and the Netlify environment variable for the correct
   contexts.
4. Redeploy so the function picks up the new value.
5. Re-run the proxy and bundle checks.

Old TMDB tokens must stay revoked. The current TMDB token is the only valid one.

## Production state (last verified 2026-12-25)

- Firestore rules and indexes were deployed with `npm run deploy:rules` after
  PRs #5 and #6 merged. Review voting and atomic vote counters are enabled.
- The Netlify production frontend bundle is still older than `main`; run the
  CLI deploy above to publish the header alignment and PR #5 UI fixes.
- Deployed functions serve `/api/tmdb` (including `/watch/providers/movie`)
  with HTTP 200; `/api/chat` and `/api/recommend` are POST-only (GET returns 405).
- Check Netlify site settings for the current environment-variable list
  (`.env.example` documents the full set).
- Unauthenticated Firestore reads to private collections return `403`.
- The client bundle contains the Firebase project id but not the TMDB token.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Local `npm run dev` `/api/tmdb` returns 500 | Vite proxies directly to `api.themoviedb.org`; check local outbound access/token in `.env`. |
| TMDB proxy returns 500 | `TMDB_TOKEN` is set for the active context; redeploy. |
| TMDB proxy returns 401 | Token revoked, mistyped, or from another account. |
| New query returns `failed-precondition` | Missing composite index; add and deploy it. |
| Env change has no effect | Netlify context scoping; redeploy after changing. |
| AI endpoint returns mock data | `OPENAI_API_KEY` unset or `AI_MOCK=true`. |
| `MOCK_AUTH` accepted in production | Impossible with current `env.ts` gating; check for redeploy drift. |
| Rules tests print a connection warning | Check the exit code; `0` means pass. Remove `firestore-debug.log`. |
| Netlify deploy did not happen after push | The site is CLI-deployed; push is not enough. |

## Do not

- Do not print, commit, or paste secrets.
- Do not deploy or rotate production resources without approval.
- Do not put server secrets in `VITE_*`.
- Do not assume a Git push deployed the site.
