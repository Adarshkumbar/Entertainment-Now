---
name: netlify-backend
description: >-
  Use when working on Entertainment Now Netlify Functions, TMDB proxying, AI
  proxying, server auth, environment variables, local function
  development, or production deploys. Triggers: netlify/functions, netlify.toml,
  TMDB_TOKEN, OPENAI_API_KEY, netlify dev, netlify deploy, env var, proxy,
  recommend endpoint.
---

# Netlify Backend Workflow

Read `AGENTS.md` and `docs/DEPLOYMENT.md` before changing server code.

## Endpoints

| Endpoint | File | Purpose |
| --- | --- | --- |
| `/api/tmdb` | `netlify/functions/tmdb.ts` | Public, allow-listed server-side TMDB proxy. |
| `/api/chat` | `netlify/functions/chat.ts` | Authenticated AI chat/streaming endpoint. |
| `/api/recommend` | `netlify/functions/recommend.ts` | Optional AI recommendations with deterministic mock mode. |

Server helpers live in `netlify/lib/`. Netlify bundles the functions during deploy.

## Environment variables

| Variable | Scope | Notes |
| --- | --- | --- |
| `TMDB_TOKEN` | server only | TMDB API Read Access Token. Never add `VITE_`. |
| `OPENAI_API_KEY` | server only | Optional. Enables live AI responses. |
| `OPENAI_BASE_URL` | server only | Optional OpenAI-compatible base URL. |
| `OPENAI_MODEL` | server only | Defaults to `gpt-4o-mini`. |
| `FIREBASE_PROJECT_ID` | server | Falls back to `VITE_FIREBASE_PROJECT_ID`. |
| `VITE_FIREBASE_*` | client | Firebase web config; public by design. |
| `MOCK_AUTH` | server | Local-dev auth bypass; ignored outside `NETLIFY_DEV`/`CONTEXT=dev`. |
| `AI_MOCK` | server | Test-only deterministic AI responses. |

Never print values from `.env` or the Netlify dashboard. Use names only.

## Local development

- Frontend only: `npm run dev`.
- App plus functions: `npx netlify-cli@latest dev --site entertainmentnow`.
- The Vite dev server can proxy `/api/tmdb`; confirm the current behavior in
  `vite.config.ts` before changing the client.
- The TMDB proxy can be slow. Test it live or through the browser network tab.

## Production deploy

1. Run `npm run lint`.
2. Run `npm run build`; this runs the typecheck and Vite build (Netlify bundles
   functions during deploy).
3. Deploy only with explicit user approval:
   `npx netlify-cli@latest deploy --build --prod --context production --site entertainmentnow`.
4. Verify the deployed bundle hash on the live site.
5. Verify `/api/tmdb?endpoint=/movie/550` returns a real payload.
6. Confirm the secret token is absent from the client bundle.

## Security invariants

- Secrets stay in Netlify environment variables and must never be committed.
- `VITE_*` values are embedded in the browser bundle; do not put secrets there.
- The client calls `/api/tmdb`; it must not call TMDB directly with a token.
- Function errors should return JSON with a useful status (`no-store`), never
  leak env values, and never be cached.
- `tmdb.ts` enforces exact endpoint path patterns and a bounded query-key
  allow-list; `chat.ts` ignores caller `system` roles/`body.system` and uses
  `CHAT_SYSTEM_PROMPT`.
- Changing environment variables requires a redeploy to take effect.
- Rotating a leaked token requires revoking it at the provider, not only
  replacing the Netlify value.

## Troubleshooting

- `TMDB_TOKEN missing`: set the variable for the active deploy context, then
  redeploy.
- `401` from TMDB: the token was revoked, mistyped, or belongs to another
  account.
- `400`/`403` from the proxy: check the endpoint path and query keys against
  the allow-lists in `netlify/functions/tmdb.ts`.
- `404` from the proxy: check the `endpoint` query string and TMDB path.
- Function works locally but not in production: verify context scoping and
  redeploy after env changes.
- AI returns mock data: `OPENAI_API_KEY` is unset or `AI_MOCK=true`.

## Do not

- Do not expose server tokens in client code, logs, errors, or docs.
- Do not commit `.env` or Netlify state files.
- Do not deploy or rotate production resources without approval.
