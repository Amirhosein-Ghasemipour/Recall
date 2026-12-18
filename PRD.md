# Recall — Product Requirements Document

## 1. Overview

Recall is a client-side web app for studying with the Leitner box method. It helps people spend more time on material they struggle with. Cards they know well come back less often. If they forget a familiar card, it returns to frequent review.

Users should be able to start studying from the first screen without a tutorial, required setup or manual saving.

## 2. Design and experience

- Use a clean, Linear-inspired layout with indigo (`#6366F1`) as the primary accent, Geist typography, Lucide icons and a custom stacked-card logo.
- Offer Light, Dark and System themes. Follow the system preference by default. Use white surfaces on off-white in light mode and charcoal surfaces on near-black in dark mode.
- Keep text and controls legible at mobile and desktop widths. Use a consistent spacing and type scale, clear contrast and visible keyboard focus.
- Reserve green and red mainly for correct and incorrect answers. Pair colors with text. Keep animations subtle, respect `prefers-reduced-motion` and never block input during a transition.
- Avoid decorative gradients, nested card layouts and confetti. Show clear loading, empty and error states.
- Use a persistent sidebar on desktop and bottom navigation on mobile. Hide both during study sessions and keep **Exit** visible.

## 3. Features and acceptance criteria

### Deck library

The homepage shows total decks, total cards and cards currently due. Each deck shows its name, icon, color, card count, due count and a **Study** action. Keep **Create Deck** easy to find, including when the library is empty.

Users can create, view, edit, delete and search decks by name. Each deck has a unique `id` and a `name`. The user can accept the default `color` and `icon` or choose their own. Reject blank and duplicate names. Ask for confirmation before deleting a deck. Deletion also removes its cards and any unfinished session for that deck.

### Basic and Cloze cards

Users can create, view, edit and delete cards within a deck. Each card has a unique `id`, a `deckId`, a `question`, an `answer`, a `box` from 1 to 5 and a `nextReviewAt` time. New cards start in Box 1 and are due immediately. Reject blank questions and answers.

Use one creation dialog with **Basic** and **Cloze** tabs. Both support **Save** and **Save & Add Another**.

In the Cloze editor, users can mark blanks with `[[...]]` or select text and press a button to wrap it. Show a live preview. For example, `The capital of [[France]] is [[Paris]].` produces two cards.

| Question | Answer |
| --- | --- |
| The capital of [...] is Paris. | France |
| The capital of France is [...]. | Paris |

Each card hides only its own blank until the user reveals the answer. Each has an independent box and schedule. Editing the source text preserves progress for unchanged blanks, creates cards for new blanks and removes cards for deleted blanks. Reject empty blanks, unclosed brackets and text without blanks.

### Leitner scheduling and Test Mode

Each box has a fixed interval. After grading a card, first determine its destination box, then add **that box's interval** to the grading time.

| Box | Normal interval | Test Mode interval | Got it | Missed it |
| --- | --- | --- | --- | --- |
| 1 | 1 day | 1 minute | Box 2 | Box 1 |
| 2 | 2 days | 2 minutes | Box 3 | Box 1 |
| 3 | 4 days | 4 minutes | Box 4 | Box 1 |
| 4 | 8 days | 8 minutes | Box 5 | Box 1 |
| 5 | 16 days | 16 minutes | Box 5 | Box 1 |

**Test Mode** in Settings changes the scheduling unit from days to minutes for quick verification. It is independent of the 15-second timer in timed study.

### Study sessions

Start with the selected deck's due cards (`nextReviewAt <= now`), oldest due first. If the deck is empty, offer to add a card. If cards exist but none are due, show the nearest upcoming review time without starting a session.

Show the deck name, progress, current card and box, running correct and incorrect counts, and **Exit**. Show the question first. After **Show Answer**, let the user self-grade with **Missed it** or **Got it**. Save the grade, updated schedule and session progress immediately, then advance.

Preview the outcome on each grading button. For a Box 3 card in normal scheduling, **Missed it** shows “Box 1 · Review in 1 day” and **Got it** shows “Box 4 · Review in 8 days”. Adapt both previews to Test Mode.

| Shortcut | Action |
| --- | --- |
| `Space` | Show Answer |
| `1` | Missed it |
| `2` | Got it |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo in normal study |
| `Esc` | Exit |

### Interruptions and results

Only one unfinished session may exist. Before starting another, let the user resume or end the existing session. Reloading restores the current card and recorded progress. Ending early keeps grades for answered cards and leaves unanswered cards untouched.

After completion or an early end, show correct and incorrect counts, accuracy with a circular indicator, duration, the number of cards that changed boxes and, in timed mode, the timeout count. Provide a clear way back to the library.

### Timed study

Each card has a fixed **15-second limit** from question display through grading. Revealing the answer keeps the timer running. Warn visually during the final five seconds. At expiration, record one incorrect answer and advance.

Keep time accurately across tab switches. A page reload restarts the current card's timer. A rapid double-click or a click at the deadline must never grade a card twice.

### Bonus — Undo and Redo

In normal study, **Undo** restores the previous card, its box and review time, session progress and statistics. **Redo** reapplies the undone answer. Any new grade after Undo clears Redo. Clear history on reload or session end. Disable both actions in timed study.

### Bonus — Written quiz

Users can practice a deck by typing answers. Show only the question at first. Compare answers automatically after trimming leading and trailing whitespace, then show the result and correct answer. At the end, show correct and incorrect totals and list each missed question with the submitted and correct answers.

Written quizzes never change Leitner boxes or review times.

### All Cards

Search questions and answers as the user types. English searches ignore case. Combine search with a due or not-due filter. Show an empty state when nothing matches. Clearing search and filters restores the full list without changing stored data.

### Storage, backups and settings

Save decks, cards, schedules, the unfinished session and preferences automatically in `localStorage`. Restore them after reloads and browser restarts. Handle missing or corrupted data without crashing.

Export decks and cards as JSON. Validate an entire import before replacing data. Explain validation failures clearly. A valid import requires confirmation. Rejected or canceled imports leave current data intact.

Settings groups the theme selector, Test Mode toggle and JSON import and export controls.

## 4. Out of scope

- Servers, databases, accounts, authentication, cloud sync and production hosting
- Online sharing or collaboration
- AI-generated content and image, audio or video cards
- Gamification, streaks and achievements
- Custom Leitner intervals or timer durations
- Interface languages other than English

## 5. Final verification

Run checks 1–7 in the browser and check 8 in the terminal.

1. Create a deck and several cards, edit one card, delete another and reload. Verify both changes persist.
2. Complete a session in Test Mode. Check each resulting box and next review time against the table.
3. Let one timed card expire and double-click a grade on another. Verify each card receives exactly one grade.
4. Reload midway through a session. Verify the current card and earlier grades are restored.
5. In a test browser profile, corrupt the stored data through DevTools and reload. Verify the app remains usable.
6. Import valid and invalid JSON. Verify confirmation, cancellation, error handling and preservation of existing data on failure.
7. Combine search and filtering on All Cards at mobile width. Clear both and verify the full list returns.
8. Run `pnpm typecheck` and `pnpm build`. Both must pass without errors. Check the source for `any` separately.
