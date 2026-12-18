# Recall

Recall is a browser-based flashcard app built with React, TypeScript and Vite. It uses the [Leitner method](PRD.md#leitner-scheduling-and-test-mode) to schedule reviews.

The current preview shows one sample card. Select **Show answer** to reveal the answer, then **Back to question** to hide it. The preview follows your system theme and does not save data.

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
