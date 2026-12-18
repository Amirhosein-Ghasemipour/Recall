# Recall

Recall is a browser-based flashcard app built with React, TypeScript and Vite. It uses the [Leitner method](PRD.md#leitner-scheduling-and-test-mode) to schedule reviews.

Create a deck and open it to add cards. Choose **Basic** for a question and answer, or **Cloze** to turn each blank in a sentence like `The capital of [[France]] is [[Paris]].` into a separate card. Click a card to preview it. **All cards** combines text search with a due-status filter.

Select **Study** on a deck with due cards. **Normal** lets you review at your own pace. **Timed** gives you 15 seconds per card, including time spent viewing the answer. Press Space to reveal, 1 for **Missed it** or 2 for **Got it**. In normal sessions, use Ctrl+Z to undo and Ctrl+Y to redo. Use Esc to end a session early and see your results.

The library, settings and unfinished session are saved in this browser’s local storage for the current site. Back and Resume retain the timer deadline and Undo history. Reloading restores the current card, resets its timer and clears Undo and Redo history. If another tab changes the library, reload the older tab to pick up the new progress. If saved data is unreadable, download the original before confirming a replacement.

For quick verification, enable **Test Mode** in Settings. Future grades schedule reviews in minutes instead of days. The timed study limit stays at 15 seconds.

Choose **Written quiz** in a deck to practice every card, including cards due later. Answers are case-sensitive. Leading and trailing whitespace is ignored. The quiz shows the correct answer after each submission and lists missed questions at the end. It leaves grades, schedules and any unfinished study session unchanged.

## Back up or transfer your library

In **Settings**, choose **Export JSON** to download `recall-backup.json`. The file contains decks, cards with their schedules, and Cloze source text. Use **Import JSON** to select a Recall backup and review the deck and card counts. Confirming **Replace library** replaces all decks and cards and clears the unfinished session. Your theme and Test Mode preference stay unchanged. Canceling or selecting an invalid backup leaves your data intact.

## Run locally

Use Node.js 24 with Corepack. Run these commands from the repository root.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open the local URL printed by Vite. Corepack uses the pnpm version pinned in `package.json`. If that version is already on your path, you can run `pnpm` directly.

## Check the project

```sh
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm build
corepack pnpm preview
```

The last command serves the production build from `dist/`. Use the [verification checklist](PRD.md#5-final-verification) to check completed features in a browser.
