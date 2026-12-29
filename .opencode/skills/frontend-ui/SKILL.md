---
name: frontend-ui
description: >-
  Use when building or changing Entertainment Now UI: pages, routes, components,
  SCSS, responsive layout, posters, rating controls, reviews feed, comments,
  modals, date picker, loading/empty/error states, or dark cinematic theme.
  Triggers: src/pages, src/components, src/index.scss, co-located style.scss,
  SCSS, date picker, reviews feed, ReviewCard, CommentThread, WatchLogModal,
  Header, App.jsx.
---

# Frontend UI Workflow

Read `AGENTS.md` and inspect nearby components before changing UI. Load
`firestore-data` if the UI needs new Firestore reads or writes.

## Page recipe

1. Check `src/App.jsx` for routes (`/movie/:id` and `/tv/:id` are explicit) and
   `src/components/header/Header.jsx` for navigation/active state.
2. Create the page in `src/pages/` and feature components in the matching
   `src/components/<feature>/` folder.
3. Put Firestore access in `src/services/*`, not in components.
4. Reuse `MovieCard`, `RatingStars`, `CommentThread`, `Img`, `ContentWrapper`,
   `SwitchTabs`, `VideoPopup`, `AddToListButton`, `TitleActions`, and
   `WatchLogModal` where they fit.
5. Add a co-located `style.scss` when the feature has non-trivial styles.
6. Handle loading, empty, error, signed-out, and missing-data states.
7. Check desktop and mobile widths.

## Visual language

- Dark cinematic theme with gradient surfaces and subtle borders.
- Use shared SCSS variables (`var(--pink)`, `var(--gradient)`) before adding
  colors or spacing.
- Keep typography and spacing consistent with nearby components.
- Avoid generic dashboard styling; this is a media-tracking product.
- Use `dayjs` and follow the date formatting already used in `ReviewCard` and
  `MyList`.

## Reviews feed

- Route: `/reviews` in `src/pages/reviews/Reviews.jsx`.
- Tabs: Recent and Popular.
- Card: poster/title, author, date, rating, spoiler gate, vote pill, comments.
- A signed-out user can read the feed but is prompted to sign in to vote or
  comment.
- Popular depends on the denormalized `score` field and its composite index.
- `Details` validates `mediaType`, skips null URLs (`useFetch` supports null),
  and renders an error state before child sections. `DetailsBanner` uses
  `first_air_date` for TV, guards backdrop/poster URLs, and matches
  `"Screenplay"` case-insensitively.
- My List applies the "my services" filter to all library tabs except Diary and
  shows a Retryable error when provider lookups fail; destructive deletes and
  share revocation are confirmed.

## Curated lists

- Routes: `/lists` (`Lists`) and `/lists/:listId` (`ListDetail`) in `src/App.jsx`.
- Components: `ListFormModal` and `AddToListModal` in `src/components/lists/`.
- All reads/writes go through `src/services/lists.js`; visibility follows
  `lists/{listId}.isPublic` (signed-out users see Discover only).
- Entry points: Header `Lists`, My List `My lists`, and TitleActions `Add to list`.
- Ranked ordering uses `order` ascending; item notes and reorder/remove are
  owner-only. Owner labels link to `/u/:uid`; tabs wrap and action buttons are
  40px on mobile.

## Profile identity and public profile

- `src/components/profile/ProfileFormModal.jsx` edits `displayName`, `bio`, and
  `photoURL` via `updateProfile` in `src/services/users.js`; entry point is
  `Edit profile` in My List.
- `src/components/profile/PrivacySettingsModal.jsx` edits `isPublic` and the
  `visibility` map (`library`, `diary`, `reviews`, `lists`) via `updateProfile`;
  entry points are `Privacy` in My List and on `/u/:uid` (owner only). Note that
  reviews/lists visibility only hides the profile tab because those collections
  are public.
- `/u/:uid` renders `src/pages/profile/PublicProfile.jsx` with
  `subscribeProfile`, loading/error (retry)/private/empty states, stats, and
  visibility-aware Library, Diary, Reviews, and Lists tabs. Owners preview all
  tabs with Hidden badges and get private-profile settings notices.
- Public views must never render library `note` or `tags`, diary `tags`, or
  the owner's email; only `isPublic` lists are shown.
- ReviewCard author names, list owner labels, and shared-list headers link to
  `/u/:uid`.
- Shared list pages handle loading, revoked/missing links, load errors with
  retry, empty shares, and keyboard-accessible cards.

## Date picker

- Use `src/components/datePicker/DatePicker.jsx` in the watch log flow.
- Render the popover in a portal so modals do not clip it.
- Theme it with the existing SCSS variables.
- Include a "Today" shortcut, disable future dates, and support Escape,
  outside click, and keyboard navigation.

## Accessibility and responsiveness

- Every icon-only button needs an accessible label.
- Do not remove focus outlines without a replacement.
- Ensure modals trap focus and close on Escape.
- Test at narrow mobile widths and desktop widths.
- Keep tap targets at least 40px where practical.

## Verification

1. `npm run lint`.
2. `npm run build`.
3. Manual smoke test in the browser at desktop and mobile widths. On PowerShell,
   SPA route checks with `Invoke-WebRequest` need `-Headers @{Accept="text/html"}`.
4. Confirm the signed-out, empty, error, and loading states.
5. Update `docs/BACKLOG.md` and relevant docs if behavior changed.

## Do not

- Do not call Firestore directly from a component.
- Do not add a UI library or heavy dependency without approval.
- Do not hard-code theme colors that already have variables.
- Do not leave a native date input in the redesigned flow.
- Do not ship a UI change without checking the unauth/empty/error states.
