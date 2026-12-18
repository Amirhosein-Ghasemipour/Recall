# Recall

Recall is a browser-based flashcard app built with React, TypeScript and Vite. It uses the [Leitner method](PRD.md#leitner-scheduling-and-test-mode) to schedule reviews.

Create a deck and open it to add cards. Choose **Basic** for a question and answer, or **Cloze** to turn each blank in a sentence like `The capital of [[France]] is [[Paris]].` into a separate card. Click a card to preview it. **All cards** combines text search with a due-status filter.

The library and settings are saved in this browser’s local storage for the current site. If saved data is unreadable, download the original before confirming a replacement. Study sessions are still in development.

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
