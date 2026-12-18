# Recall — Development guidelines

Follow the assignment first. Use [PRD.md](PRD.md) for product behavior and acceptance criteria. Flag conflicts before changing behavior.

## 1. Commands

Use pnpm from the repository root. If pnpm is only available through Corepack, use `corepack pnpm` in place of `pnpm`.

| Command | Purpose |
| --- | --- |
| `pnpm install` | Install dependencies |
| `pnpm dev` | Start the development server |
| `pnpm typecheck` | Check TypeScript |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run Vitest |
| `pnpm build` | Build for production |
| `pnpm preview` | Preview the production build |

Configure these scripts during project setup. Before recommending an implementation commit, run type checking, linting, relevant tests and the production build. Check visual changes in a browser at desktop and mobile widths. Report failures and skipped checks.

## 2. Core boundaries

- Keep Leitner scheduling, Cloze parsing and edit handling, and data validation independent of React and the UI. Each must be testable in isolation.
- Keep persistence logic out of UI components. Recall runs entirely in the browser.
- Maintain a single source of truth for core data. Keep temporary UI state such as dialog visibility and input values local. Avoid circular dependencies.

## 3. Coding principles

### Simplicity and maintainability

Choose the simplest complete solution. Favor a few cohesive modules with small public interfaces. Consolidate repeated logic when it improves clarity. Avoid speculative abstractions and unnecessary dependencies.

Consider how the next change will affect the design. A passing feature still needs revision if it tangles state or forces callers to enforce rules that belong inside the module.

### TypeScript

- Enable strict mode and `noUncheckedIndexedAccess`.
- Do not use `any` or `as any`. Fix the underlying type error and avoid unjustified `@ts-ignore`.
- Treat parsed JSON and stored data as `unknown` until validated at runtime.
- Use discriminated unions where they prevent invalid states.
- Infer obvious local types and declare return types for public domain functions.
- Avoid unnecessary assertions and overly complex generics.

### Comments

Use clear names and straightforward code. Reserve comments for non-obvious constraints or the reason behind a decision. Simplify confusing code before explaining it.

## 4. Debugging and testing

Reproduce the bug and identify its root cause. Check whether removing or simplifying faulty code solves it. Apply the smallest complete fix, verify the original failure is gone and check for regressions.

Write concise Vitest tests for observable behavior. Prioritize cases that could lose progress or produce incorrect grades.

- New cards are due immediately. Box 5 stays at 5 on success and returns to 1 on failure. Intervals use the destination box.
- Cloze edits preserve unchanged blanks, add new cards and remove deleted blanks.
- Deleting a deck removes its cards and associated session.
- Corrupt storage and invalid imports cannot crash the app or overwrite valid data.
- Rapid clicks and timer expiration cannot double-grade a card. Check tab switches and reloads.
- Undo restores both the card and session. A new answer clears Redo.
- Written quizzes leave boxes and schedules unchanged.

Complete the final verification checklist in [PRD.md](PRD.md#5-final-verification) before submission.

## 5. Git and collaboration

- The user runs all Git commands personally. Never commit or push on their behalf. When ready, provide exact commands, a specific commit message, a short change summary and verification results. Avoid generic messages such as `update` or `final`.
- Explain disagreements when a suggestion conflicts with the requirements or harms the design. Acknowledge and correct mistakes.
- Stay within the agreed scope. Discuss changes to existing behavior or unrelated files before making them.
- Track meaningful decisions, actual mistakes and their fixes for the final report.

## 6. Recurring pitfalls

- Splitting simple features across many shallow files or adding packages for existing functionality.
- Fixing a symptom with layers of defensive code while leaving its cause in place.
- Testing implementation details while missing reloads, timing races and corrupt data.
- Repeating the same information in comments, documentation and long status updates.
- Claiming a check passed without running it.
