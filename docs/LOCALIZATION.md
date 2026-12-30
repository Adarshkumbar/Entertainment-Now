# Localization

Entertainment Now supports English (`en`) and Hindi (`hi`) in a lightweight,
dependency-free i18n layer.

## Structure

- `src/i18n/locales/en.ts` is the source catalog and exports
  `TranslationKey = keyof typeof en`.
- `src/i18n/locales/hi.ts` is typed as `Record<TranslationKey, string>` so
  missing or extra keys fail typechecking.
- `src/i18n/index.ts` owns locale state (`en`/`hi`), persistence under
  `enow:locale`, translation helpers (`t`, `tp`, `useI18n`), dayjs/document
  updates, and the TMDB language map (`en-US`, `hi-IN`).
- The header language selector sets the locale; React views subscribe through
  `useI18n()` and re-render on change. Non-React code and services import `t`,
  `getLocale`, or `getTmdbLanguage` directly.

## Adding strings

- Add the English key to `en.ts` and the Hindi translation to `hi.ts`.
- Use namespaced flat keys such as `watchProviders.whereToWatch`.
- Use `{name}` placeholders and pass parameters through `t(key, { name })`.
- Countable phrases use plural keys (`name_one`, `name_other`) and `tp(base,
  count, params)`; for example `tp("plural.title", 2)`.
- Keep stable enum values, routes, storage keys, TMDB query values, Firebase
  fields, and CSS classes untranslated. Translate the labels displayed for them.
- Do not translate brand names, user data, TMDB genre/provider names, or
  technical sentinels such as the stats `"Unknown"` decade sort key; map
  sentinels to translated display labels at the UI boundary.

## Dates and TMDB data

- `setLocale` updates dayjs (`dayjs.locale(locale)`), `<html lang>`, and
  `document.documentElement.dir`.
- `fetchDataFromApi` sends the active TMDB language unless the caller overrides
  `language`. `useFetch` and page data effects depend on `locale` so requests
  refetch after a language change.
- Stats title-details caches (memory and localStorage) are scoped by locale
  (`enow:titleDetails:v2:<locale>`) and fetch with that locale so cached genre
  names do not leak across languages.
- Region names in `src/services/watchProviders.ts` are localized through
  `watchRegions.*` keys while region codes remain stable.

## Verification

Run `npm run lint`, `npm run build`, and `npm run typecheck`. Manually check the
language selector, persisted reload, signed-out and signed-in screens, loading,
empty, and error states at desktop and mobile widths. Rules tests are only
needed if Firestore access or validation changed.
