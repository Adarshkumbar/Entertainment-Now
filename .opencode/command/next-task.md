---
description: Pick the next backlog task, load its spec and skills, and plan before editing.
agent: build
---

You are working on Entertainment Now. Read `AGENTS.md` first, then
`docs/BACKLOG.md`.

1. Select the highest-priority unchecked task that matches `$ARGUMENTS`. If
   `$ARGUMENTS` is empty, select the top unchecked task.
2. Confirm the task is still needed by inspecting the affected code. If it is
   already implemented, update `docs/BACKLOG.md` and remove obsolete task/spec
   markdown instead of duplicating code.
3. Read the task's linked spec and load every skill it names.
4. Inspect the affected files, nearby patterns, and existing services before
   proposing changes.
5. Produce a concise plan:
   - task and acceptance criteria
   - files to change
   - data, rules, and index changes
   - tests and verification
   - risks, assumptions, and open questions
6. Do not edit files until the user approves the plan.
7. After approval, follow the **Required workflow for coding agents** in
   `AGENTS.md`, implement the smallest scoped change, run the verification
   commands, update `docs/BACKLOG.md`, and report the result.

Do not commit, deploy, rotate tokens, or change production resources unless the
user explicitly asks.
