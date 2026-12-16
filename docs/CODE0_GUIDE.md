# Using Code0 during development

This guide lists 5 tasks you can do with the **Code0 (CodeZero)** VS Code extension on this
repository, plus a template for the notes that go into the README section
"AI development experience (Code0)".

Only write what really happened. If a Code0 answer was wrong or incomplete, say so and describe
how you checked or fixed it. That is stronger evidence than a perfect story.

## 1. Install and connect Code0

1. Install VS Code 1.90 or newer. Open this project folder (`stockmate`).
2. Install the extension: <https://marketplace.visualstudio.com/items?itemName=frigga.code0>
   (VS Code also suggests it from `.vscode/extensions.json`).
3. Code0 needs a coding agent CLI on your machine: Claude Code (`claude`), OpenAI Codex
   (`codex`), GitHub Copilot CLI (`copilot`) or Cursor (`cursor-agent`). Install one, sign in,
   and check that it runs in a VS Code terminal.
4. Open the Code0 panel, add this repository, and let it index.
5. Keep the terminal commands of this project open (`npm run dev`, `npm test`, `npm run lint`,
   `npm run build`) so you can check Code0's claims yourself.

## 2. Five tasks for Code0

### Task A - Understand the stock movement flow (understanding)

- **Where:** Code0 Chat, Feature Mapping or Code Graph.
- **Prompt:** "Trace how `POST /api/products/:id/movements` works in this repository. Start at
  the React `StockModal` component and end at the MongoDB write. List each file and function in
  order. Explain how the code stops stock from going below zero."
- **Check yourself:** open `client/src/components/StockModal.jsx`,
  `server/src/routes/product.routes.js`, `server/src/controllers/movement.controller.js`,
  `server/src/services/stock.service.js` and `server/src/models/Movement.js`. Confirm the order
  and the atomic `findOneAndUpdate` condition `quantity: { $gte: quantity }`.
- **Good note:** "Code0 found the route and service. It missed that opening stock also creates a
  movement in `product.service.js`, which I found myself."

### Task B - Plan an enhancement with Plan and Tasks (planning)

- **Where:** Code0 Chat in Planned mode.
- **Prompt:** "Plan adding pagination (page and limit) to `GET /api/products`, including
  validation, the API response shape, the React Products page and tests. Do not write code yet."
- **Check yourself:** compare the plan with the current code. The current API returns
  `{ products, total }` and does stock-status filtering after the database query. Check if the
  plan keeps that behaviour, handles invalid `page`/`limit` with 400, and keeps owner scoping.
- **Note:** what the plan got right, what it missed, and what you would change.

### Task C - Refactor or improve one component (development)

- **Where:** Code0 agent (Normal or Coffee mode) on one small, scoped change.
- **Suggested prompt:** "In `client/src/components/Modal.jsx`, keep focus inside the open dialog:
  move focus to the dialog on open, close on Escape, and restore focus to the previous element on
  close. Do not change the component's props or the visual layout."
- **Alternative prompt:** "Add a visible 'Clear filters' button to the Products toolbar in
  `client/src/pages/ProductsPage.jsx` when any filter is active. Reuse `clearFilters`."
- **Check yourself:** read the full diff, run `npm run lint` and `npm run build`, open the app in
  the browser, and use the dialog or filter with the keyboard and mouse. If the change works and
  you keep it, update the README features list.

### Task D - Debug or review the stock logic (debugging / refactoring)

- **Where:** Code0 Chat or Code Graph, then read the code yourself.
- **Prompt:** "Review `server/src/services/stock.service.js` for bugs. Focus on: two stock-out
  requests at the same time, rollback when the movement insert fails, and floating point values
  for `adjust`. List concrete problems and suggested tests. Do not edit files."
- **Check yourself:** read the code next to the answer. Write or run a test for each real issue
  you accept, with `npm test`. Known limitation in the README: `adjust` is last-write-wins under
  concurrent edits.
- **Note:** which findings were real, which were false alarms, and what you changed.

### Task E - Add edge-case tests (testing)

- **Where:** Code0 agent, then `npm test`.
- **Prompt:** "Look at `server/test/products.test.js` and the Zod schemas in
  `server/src/validators/product.schema.js`. Suggest 5 missing edge-case tests for creating and
  updating products (for example SKU with spaces, very long names, PATCH with unknown fields).
  Add them in the existing style and run `npm test`."
- **Check yourself:** make sure the new tests really test the API, run the full `npm test`
  (41 tests pass before your change), and check a new test fails if you break the rule on purpose.
- **Note:** how many tests were added, the result, and any test that had to be fixed.

## 3. Notes template for the README

Fill the same structure for 3 to 5 tasks. Delete this template block from the README when done.

```md
### 1. <short title, e.g. "Tracing the stock movement flow">

- **Code0 feature used:** <Chat / Feature Mapping / Plan + Tasks / Code Graph / Agent>
- **Prompt:** "<the prompt you used>"
- **How it helped:** <2-3 sentences: what it found, saved you time on, or suggested>
- **What I verified myself:** <files you read, test/lint/build commands you ran, app checks>
- **Outcome:** <what you kept, changed, rejected, or fixed>
```

## 4. Before you submit

- Replace the placeholder in the README section "AI development experience (Code0)".
- Keep 3 to 5 activities. Be specific with file names, commands and results.
- Do not add screenshots of Code0 unless they show your own real session.
