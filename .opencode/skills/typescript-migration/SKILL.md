---
name: typescript-migration
description: >-
  Use when adding or changing typed Entertainment Now frontend code, shared
  types, component props, service contracts, tsconfig.json, or
  @typescript-eslint. Triggers: TypeScript, .tsx, strict typing, shared types,
  component props, service types, tsconfig.
---

# TypeScript Workflow

Read `AGENTS.md` first. Load `frontend-ui` for UI work, `firestore-data` when
services or data models change, and `netlify-backend` for server code.

## Current setup

- All frontend files under `src/` are `.ts`/`.tsx`; do not add `.js`/`.jsx`.
- `tsconfig.json` checks `src` with `strict: true`, `jsx: "react-jsx"`,
  `noEmit: true`, and no `allowJs`.
- `tsconfig.server.json` checks `netlify/**/*.ts` and `vite.config.ts`.
- `npm run typecheck` runs both configs; `npm run build` includes typecheck.
- ESLint 8.57 uses `@typescript-eslint` 8.79.
- TypeScript 6.x is pinned because `@typescript-eslint` 8.79 requires classic
  TypeScript's JS compiler API; TypeScript 7's native compiler is not supported.
- `src/vite-env.d.ts` types `import.meta.env`; narrow local declarations for
  untyped dependencies live in `src/types/`.

## Typing rules

1. Keep typing changes scoped. Do not mix feature work or unrelated refactors
   into them, and preserve runtime behavior and exported APIs.
2. Type exported functions, hooks, and components. Derive types from Firebase,
   TMDB, and existing domain shapes instead of inventing parallel models.
3. Avoid `any`. Use `unknown` and narrow at I/O boundaries, or add a precise
   generic such as `fetchDataFromApi<T>()`.
4. For React components, type props explicitly and use `ReactNode` for children.
   The automatic JSX runtime means `import React` is only needed for `React.*`
   APIs. Do not use PropTypes.
5. Put shared domain types in the owning module or `src/types/*` only when they
   are reused across features. Existing shared helpers include `ApiParams` in
   `src/utils/api.ts` and store types in `src/store/`.
6. Keep all Firestore access in `src/services/*`; type service inputs/outputs
   there and reuse shared models from `src/types/domain.ts`, snapshot helpers
   from `src/services/firestoreUtils.ts`, and `mediaKey`/`itemKey` helpers from
   `src/services/media.ts`.
7. For untyped dependencies, add only the narrow local declaration needed under
   `src/types/` (see `react-lazy-load-image-component.d.ts`); for a typed
   dependency missing a field, add a narrow module augmentation (see
   `typewriter-effect.d.ts`). Do not add a dependency for types without approval.
8. Do not change Firestore rules, indexes, or data shapes just for typing. If a
   real schema change is required, update rules, indexes, and emulator tests
   together.

## Common patterns

- API calls: `fetchDataFromApi<MyResponse>(endpoint, params)`; params use
  `ApiParams` values (`string | number | boolean | undefined`).
- Hooks: `useFetch<T>(url)` returns `{ data: T | null, loading, error }`.
- Auth errors: `getAuthErrorMessage(error: unknown): string`.
- Error messages: `getErrorMessage(error: unknown, fallback: string)` from
  `src/utils/errors.ts` when catching unknown errors in TS components.
- Redux: pass `RootState` from `src/store/store.ts` to
  `useSelector((state: RootState) => state.home)`.
- Store config: `url: ApiConfigurationUrls`, `genres: Record<string, Genre>`.
- TMDB list items: reuse `TmdbMedia` from `src/types/tmdb.ts` in shared
  cards/carousels; title pages use `TmdbMediaDetails`, `TmdbCredits`, and
  `TmdbVideoResults` from the same module.
- Firestore snapshots: `withId<Doc>(snapshot)` and `listWithIds<Doc>(snapshot.docs)`
  from `src/services/firestoreUtils.ts`.

## Verification

1. `npm run lint`
2. `npm run build` (runs both TypeScript configs and the Vite build)
3. `npm run test:rules` when rules, indexes, services, votes, comments, or
   access control changed
4. Manual UI check at desktop/mobile widths for component or page changes
5. Update `docs/BACKLOG.md` and affected docs/skills.

## Do not

- Do not add `.js`/`.jsx` files under `src/`.
- Do not add feature changes or unrelated refactors to a typing change.
- Do not add `any` or broad casts to silence errors; model or narrow the type.
- Do not add a new state library, UI library, or heavy dependency.
- Do not upgrade TypeScript to 7 native while `@typescript-eslint` still needs
  classic TypeScript.
- Do not commit or deploy unless the user explicitly asks.
