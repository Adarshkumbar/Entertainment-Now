---
description: Run Entertainment Now lint, build/typecheck, and Firestore rules tests when needed.
agent: build
---

Verify the current Entertainment Now change.

1. Run `npm run lint`.
2. Run `npm run build`; it includes the typecheck and Vite production build.
3. If the change touched `firestore.rules`, `firestore.indexes.json`,
   `rules-tests/`, Firestore services, votes, comments, or access control, run
   `npm run test:rules`.
4. If a rules test run leaves `firestore-debug.log`, remove it.
5. Report each command's pass/fail status and the exact failure output for
   anything that fails.
6. For UI changes, remind the user to check desktop and mobile, including
   loading, empty, error, and signed-out states.

Do not commit or deploy. Do not print secrets or `.env` values.
