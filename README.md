# StockMate

**Live Demo:** [https://stockmate-mern.vercel.app/](https://stockmate-mern.vercel.app/)

**StockMate** is a small inventory tracker for shop owners, built with the **MERN stack**
(MongoDB, Express.js, React.js, Node.js). It answers three everyday questions for a small shop:
what is in stock, what is running low, and what changed recently.

Each account has its own private catalogue. A shop owner can add products, record stock coming in,
stock going out and stock count corrections, and see low-stock warnings, stock value and the full
history of every change.

![Dashboard](docs/screenshots/02-dashboard.png)

---

## Table of contents

- [Problem it solves](#problem-it-solves)
- [Features and workflows](#features-and-workflows)
- [Technologies used](#technologies-used)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Validation and error handling](#validation-and-error-handling)
- [Setup and installation](#setup-and-installation)
- [Run the application](#run-the-application)
- [Deploy](#deploy)
- [Tests](#tests)
- [Screenshots and demonstration](#screenshots-and-demonstration)
- [AI development experience (Code0)](#ai-development-experience-code0)
- [Known limitations](#known-limitations)

---

## Problem it solves

Small shops often track stock in a notebook or a spreadsheet. Stock counts go out of date, low
items are noticed only when a customer asks for them, and there is no record of who changed what.
StockMate gives a small shop one simple place to:

- keep a product list with prices, units and reorder levels,
- record every stock change as an auditable movement (stock in, stock out, stock count),
- see at a glance what needs restocking and how much money is sitting on the shelves.

## Features and workflows

### Accounts and access

- Register with name, email and password, then log in. Passwords are stored as bcrypt hashes.
- Login returns a JWT (valid for 7 days). The React app sends it as `Authorization: Bearer <token>`.
- Every product, movement and dashboard query is scoped to the logged-in owner. One account can
  never read or change another account's data (covered by tests).

### Products

- Add a product: name, SKU, category, unit (pcs, kg, g, l, ml, box, pack, dozen), cost price,
  selling price, opening stock, reorder level, supplier and note.
- The SKU is unique per account and stored in upper case. Two shops can use the same SKU.
- Edit product details. Quantity is **not** editable directly: stock only changes through movements,
  so every change has a history record.
- Delete a product. Its stock history is deleted with it.
- Stock status is derived, never stored: **In stock** (above reorder level), **Low stock** (at or
  below reorder level) or **Out of stock** (zero).
- Filter the list by search text (name, SKU or supplier), category and stock status, and sort by
  name, stock, stock value or last update. Search text is escaped, so `.` or `*` are plain text.

### Stock movements

- **Stock in** adds quantity (goods received).
- **Stock out** removes quantity. If there is not enough stock, the API returns `409` and nothing
  changes. The check and the decrease are one atomic database update, so stock can never go negative.
- **Adjust count** sets stock to a counted value and records the signed difference.
- Each movement stores the signed change (`delta`) and the stock balance after it (`balanceAfter`).
- Opening stock entered when a product is created is recorded as an "Opening stock" movement.
- The **Stock history** page lists the 50 most recent changes for the account, with a type filter.
- If saving a movement fails, the stock change is rolled back to keep stock and history in sync.

### Dashboard

- Totals: stock value at cost, retail value, number of products, total units, low-stock count and
  out-of-stock count.
- "Needs attention" list: products low or out of stock, with a one-click **Add stock** / **Restock**
  dialog.
- Stock value by category with simple bars.
- The last 6 stock changes.

### Main user workflows

1. **First use:** register -> empty dashboard -> add product with opening stock -> dashboard and
   history update.
2. **Restocking:** dashboard "Needs attention" -> Add stock -> stock in movement -> product returns
   to "In stock".
3. **Selling:** Products -> stock button on a row -> Stock out -> quantity decreases, history records it.
4. **Stock count:** Products -> stock button -> Adjust count -> enter the counted value -> the
   difference is logged.
5. **Finding things:** Products -> search / filter by category or stock status -> sort.

## Technologies used

| Layer | Technology |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 8, plain CSS (no UI kit) |
| Backend | Node.js (tested on v24), Express 5, Zod 4 validation, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, Morgan |
| Database | MongoDB (Atlas free tier or local), Mongoose 9 |
| Tests | Node.js built-in test runner (`node:test`), Supertest, `mongodb-memory-server` |
| Tooling | npm workspaces, ESLint 10 (flat config, React Hooks rules), concurrently |

## Architecture

The repository is an npm workspace with two packages, `server` and `client`.

```
stockmate/
├── package.json              # workspace scripts: dev, build, test, lint, seed
├── vercel.json               # Vercel project: two services (client, server) and routing
├── eslint.config.js          # one ESLint flat config for server and client
├── docs/
│   ├── CODE0_GUIDE.md        # how Code0 was used + notes template
│   └── screenshots/          # UI screenshots used in this README
├── server/
│   ├── .env.example
│   ├── src/
│   │   ├── server.js         # local server: loads env, connects MongoDB, listens on PORT
│   │   ├── index.js          # Vercel entry: exports the Express app, connects MongoDB lazily
│   │   ├── app.js            # Express app: helmet, cors, json, routes, 404, error handler
│   │   ├── config/           # env.js (validated env vars), db.js (Mongoose connect)
│   │   ├── routes/           # thin route tables -> middleware -> controllers
│   │   ├── controllers/      # read validated input, call a service, send JSON
│   │   ├── services/         # business logic and database access
│   │   ├── models/           # Mongoose schemas: User, Product, Movement
│   │   ├── middleware/       # requireAuth, validate(schema, source), error handler
│   │   ├── validators/       # Zod request schemas
│   │   ├── utils/            # AppError, JSON presenters (derived fields, rounding)
│   │   └── scripts/seed.js   # demo account + demo products and history
│   └── test/                 # API tests: auth, products, movements, dashboard
└── client/
    ├── vite.config.js        # dev server on 5173, proxies /api -> localhost:5000
    └── src/
        ├── main.jsx, App.jsx # entry, routes, protected/public route wrappers
        ├── api/client.js     # fetch wrapper: token header, JSON, ApiError with fields
        ├── context/          # AuthContext (session), ToastContext (notifications)
        ├── components/       # Layout, modals, StatusPill, icons, form components
        ├── pages/            # Login, Register, Dashboard, Products, Movements
        ├── lib/              # formatting helpers and unit constants
        └── styles.css        # design tokens, layout, responsive rules
```

### Request flow

```
React page/component
   └─ apiRequest() in client/src/api/client.js   (adds Bearer token)
        └─ Vite dev proxy /api -> Express :5000
             └─ routes/*.routes.js
                  ├─ requireAuth            (JWT -> req.user, loaded from DB)
                  ├─ validate(schema, ...)  (Zod -> req.valid[source], 400 on failure)
                  └─ controller -> service -> Mongoose model -> MongoDB
                                                     │
             error handler <── AppError / Zod / Mongoose / duplicate key (11000)
```

- **Layering:** routes declare paths and middleware only; controllers are thin; services hold the
  business rules and database calls; models define data. Validators, middleware and utilities are
  separate modules.
- **Consistent responses:** success responses are JSON objects such as `{ product }`,
  `{ products, total }` or `{ user, token }`. Every error has the shape
  `{ "error": { "message": "...", "fields": { "sku": "..." } } }`; `fields` appears only when
  specific fields are invalid, and the React forms show those messages under the inputs.
- **Derived data:** `stockStatus`, `stockValue` and `stockValueRetail` are computed by
  `server/src/utils/present.js` when a product is returned. They are never stored, so they cannot
  become stale. Owner ids, password hashes and internal fields such as `__v` are removed from output.

### Data model

**User**: `name`, `email` (unique, lower case), `passwordHash` (bcrypt, `select: false`),
timestamps.

**Product**: `owner` (User ref), `name`, `sku` (upper case), `category`, `unit`, `costPrice`,
`sellingPrice`, `quantity`, `reorderLevel`, `supplier`, `note`, timestamps.
Unique index `{ owner, sku }`; index `{ owner, category }`.

**Movement**: `owner` (User ref), `product` (Product ref), `type` (`in` | `out` | `adjust`),
`quantity`, `delta` (signed change), `balanceAfter`, `note`, timestamps.
Indexes `{ owner, createdAt }` and `{ owner, product }`.

`Product.quantity` is the current balance. Each movement is an append-only audit record.

## API reference

Base URL: `/api`. All routes except `/health`, `/auth/register` and `/auth/login` need
`Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Service check: `{ status: "ok" }` |
| POST | `/auth/register` | Create an account. Returns `{ user, token }` (201) |
| POST | `/auth/login` | Log in. Returns `{ user, token }` |
| GET | `/auth/me` | Current user for a valid token |
| GET | `/products` | List own products. Query: `search`, `category`, `stockStatus` (`all`\|`ok`\|`low`\|`out`), `sort` (`name`, `quantity`, `value`, `updatedAt`, `createdAt`, each with an optional `-` for descending) |
| GET | `/products/categories` | Sorted distinct categories of own products |
| POST | `/products` | Create a product (opening `quantity` becomes an "Opening stock" movement) (201) |
| GET | `/products/:id` | One own product |
| PATCH | `/products/:id` | Update product details (not `quantity`) |
| DELETE | `/products/:id` | Delete own product and its movements (204) |
| POST | `/products/:id/movements` | Record `{ type: "in"\|"out"\|"adjust", quantity, note? }`. Returns `{ movement, product }` (201). `out` with too little stock -> 409 |
| GET | `/movements` | Own movements, newest first. Query: `product`, `type`, `limit` (1-100, default 20) |
| GET | `/dashboard/summary` | Totals, low-stock list (max 8), category breakdown, last 6 movements |

Example:

```bash
# register (the response contains the token)
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Asha Rao","email":"asha@example.com","password":"secret123"}'

# add a product with opening stock
curl -X POST http://localhost:5000/api/products \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"name":"Basmati Rice","sku":"GRN-001","category":"Grains","unit":"kg","costPrice":82,"sellingPrice":110,"quantity":40,"reorderLevel":10}'

# sell 6 kg
curl -X POST http://localhost:5000/api/products/<productId>/movements \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"type":"out","quantity":6,"note":"Counter sales"}'
```

## Validation and error handling

Validation happens on the server with Zod (`server/src/validators/`), with schema rules (Mongoose)
as a second line of defence. The React forms also check input before sending, for quick feedback.

| Situation | Status | Response |
| --- | --- | --- |
| Missing or invalid field | 400 | `error.message` + `error.fields` map for the form |
| Invalid id in the path, bad query value | 400 | e.g. `Invalid id.`, `Unknown sort option.` |
| Body is not valid JSON | 400 | `Request body is not valid JSON.` |
| Missing, malformed or expired token | 401 | `You must be logged in...` / `Your session is invalid...` |
| Wrong email or password | 401 | `Invalid email or password.` (same message for both) |
| Product not found, or belongs to another owner | 404 | `Product not found.` |
| Duplicate email or duplicate SKU for the owner | 409 | with `fields.email` / `fields.sku` |
| Stock out with too little stock | 409 | `Not enough stock. Only 6 kg available.` |
| Unexpected server error | 500 | Generic message; details are logged on the server only |

Other measures: unknown routes return a JSON 404; JSON bodies are limited to 100 kB; passwords
longer than 72 characters are rejected (bcrypt limit); `helmet` sets safe HTTP headers; CORS allows
only the configured client origin; the seed script resets only the demo account.

## Setup and installation

### Prerequisites

- Node.js 20 or newer (developed on v24) and npm.
- A MongoDB database: **MongoDB Atlas free tier (M0)** or a local MongoDB server.
- Git.

### 1. Get the code

```bash
git clone https://github.com/KoustavaRamesha/stockmate-mern.git
cd stockmate-mern
npm install
```

`npm install` at the root installs both workspaces (`server` and `client`).

### 2. Create the database on MongoDB Atlas (free)

1. Sign in at <https://cloud.mongodb.com> and create a free **M0** cluster.
2. **Database Access:** add a database user with a username and password.
3. **Network Access:** add your current IP address (for a quick local demo, `0.0.0.0/0` works but
   is less strict).
4. **Connect -> Drivers -> Node.js:** copy the connection string and add the database name
   `stockmate` before the query string, for example:

   ```
   mongodb+srv://stockmate_user:PASSWORD@cluster0.xxxxx.mongodb.net/stockmate?retryWrites=true&w=majority
   ```

### 3. Configure the server

```bash
cp server/.env.example server/.env     # Windows Git Bash / macOS / Linux
```

Edit `server/.env`:

| Variable | Example | Notes |
| --- | --- | --- |
| `MONGO_URI` | `mongodb+srv://.../stockmate?...` | Your Atlas or local MongoDB connection string |
| `PORT` | `5000` | API port |
| `JWT_SECRET` | a long random string | Required. Changing it logs everyone out |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin (comma-separate several) |
| `NODE_ENV` | `development` | `production` hides error details and uses combined logs |

`server/.env` is ignored by git. Never commit real credentials.

### 4. Optional: add demo data

```bash
npm run seed
```

This creates (or resets) the demo account with 14 products and 30 movements (stock history spread
over the last few days, so the dashboard and history look realistic):

- Email: `demo@stockmate.test`
- Password: `demo1234`

The seed only deletes and recreates data for the demo email. Other accounts are not touched.

## Run the application

### Development (two servers, one command)

```bash
npm run dev
```

- React app: <http://localhost:5173>
- Express API: <http://localhost:5000> (the Vite dev server proxies `/api` to it)

Open <http://localhost:5173>, log in with the demo account or register a new one.

You can also start each part separately: `npm run dev:server` and `npm run dev:client`.

### Production build (frontend)

```bash
npm run build          # builds client/dist
npm start              # starts the API server on PORT (default 5000) and serves client/dist
```

When `client/dist` exists, `npm start` serves the React app from the same server as the API, with
`/api/...` going to the API and every other path going to `index.html`. Open
<http://localhost:5000> after `npm run build` to use the production build.

You can also host `client/dist` on a static host and set `VITE_API_BASE_URL` at build time if the
API is on a different origin. See [Known limitations](#known-limitations).

## Deploy

### Vercel (two services)

`vercel.json` at the repository root deploys the whole repo as one Vercel project with two
[services](https://vercel.com/docs/services):

| Service | Folder | Framework | Entry | Public path |
| --- | --- | --- | --- | --- |
| `client` | `client` | Vite | `client/index.html` | everything not under `/api` |
| `server` | `server` | Express | `server/src/index.js` | `/api/*` |

The top-level rewrites send `/api/...` to the `server` service (Express still sees the `/api`
prefix, as in local development) and every other path to the `client` service, where client-side
routes fall back to `index.html`. The React app already calls `/api` on its own domain, so no
build-time API URL and no service binding is needed.

`server/src/index.js` is the Vercel entry. It exports the Express app and opens the MongoDB
connection on the first request, then reuses it for later requests on the same function instance.
Local development (`npm run dev`) and `npm start` still use `server/src/server.js`.

### Steps

1. Push the repository to GitHub.
2. In Vercel, choose **Add New -> Project** and import the repository. Keep the **Root Directory**
as the repository root: that is where `vercel.json` is, and each service has its own `root`.
3. Add these environment variables for Production and Preview:

   | Variable | Value |
   | --- | --- |
   | `MONGO_URI` | Your Atlas connection string (same as in `server/.env`) |
   | `JWT_SECRET` | A long random string |
   | `JWT_EXPIRES_IN` | Optional, default `7d` |

   Do not set `PORT` (Vercel provides it). `CLIENT_ORIGIN` is not needed: the page calls `/api`
on the same domain, so the browser never makes a cross-origin request.
4. Deploy. Check `https://<your-project>.vercel.app/api/health`: it should return
   `{"status":"ok","service":"stockmate-api"}`. Then open the site, log in with the demo
   account (if you ran `npm run seed` against the same database) or register a new account.

Demo data is not created automatically. Run `npm run seed` locally with `MONGO_URI` pointing to
the same database before you deploy, or deploy first and then run it.

The Vercel CLI (`vercel dev`) also runs both services locally. It needs the same variables in a
`.env` file at the repository root.

### Other Node hosts (Render, Railway, and similar)

One web service can run the whole app, because `npm start` serves both the API and the built
React app:

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Environment variables:** `MONGO_URI`, `JWT_SECRET`, and optionally `JWT_EXPIRES_IN`. Do not set
  `PORT`; the host provides it. `CLIENT_ORIGIN` is not needed because the page and the API share
  one origin. Set `NODE_ENV=production`.
- **Health check path:** `/api/health`

In MongoDB Atlas, allow connections from the host (Network Access -> `0.0.0.0/0` is the simple
option for a demo). Create the demo data with `npm run seed` locally against the same database.

## Tests

```bash
npm test               # 41 API tests (node:test + supertest + in-memory MongoDB)
npm run lint           # ESLint for server and client
npm run build          # React production build
```

The tests start their own in-memory MongoDB (`mongodb-memory-server`, downloaded on first run), so
they need no Atlas account and never touch real data. They cover:

- **Auth:** register, duplicate email (case-insensitive), field validation, weak password, bcrypt
  hashing, login success and failure, `/auth/me`, bad tokens, invalid JSON, unknown route.
- **Products:** auth required, defaults, opening stock movement, derived stock status, per-owner
  SKU uniqueness, validation errors, search (including regex characters), category and stock
  filters, sorting, single product, update rules, delete + history cleanup, categories, and full
  isolation between two owners.
- **Movements:** stock in, stock out, insufficient stock (409, no change), exact stock out,
  adjust up/down/to zero, invalid input, missing product, owner isolation, list order, filters,
  limit and bad query values.
- **Dashboard:** empty state, exact totals (units, cost and retail value, low and out counts),
  low-stock ordering and limit, category aggregation, recent movements, owner isolation.

### Bugs found and fixed during development

These were found by running the checks and fixed before the final commit:

1. A dashboard test expected 4 recent movements, but 6 existed (4 opening-stock records plus 2 new
   ones). The page limit is 6, so all 6 are returned. The assertion was corrected.
2. Mongoose 9 deprecates `{ new: true }` on `findOneAndUpdate`; replaced with
   `{ returnDocument: 'after' }` to remove the warnings.
3. ESLint React Hooks v7 flagged data loading functions called from `useEffect`
   (`set-state-in-effect`) although those state updates run after an `await`. The rule is turned
   off in `eslint.config.js` with a comment explaining why.
4. On a 390 px mobile viewport the page scrolled sideways by about 50 px. Two causes were found
   in the browser: the single-column app grid grew to the sidebar's content width, and the
   visually hidden `.sr-only` table header (absolutely positioned) escaped the scrollable table
   wrapper. Fixed with `minmax(0, 1fr)` for the mobile grid, a scrollable nav bar, and
   `position: relative` on `.table-wrap`. After the fix the page width equals the viewport.
5. The seed script tried to backdate movements with `Movement.updateOne(...)`, but Mongoose
   treats `createdAt` as immutable, so every seeded movement kept the same timestamp. Fixed by
   updating through the native collection (`Movement.collection.updateOne`). Verified in the
   history page: timestamps now step back 3 hours per movement.

## Screenshots and demonstration

All screenshots are from the running app connected to MongoDB Atlas, with the demo data loaded by
`npm run seed` (desktop viewport, 1440 x 960).

| Login | Dashboard |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |

| Products | Add / edit product |
| --- | --- |
| ![Products](docs/screenshots/03-products.png) | ![Product form](docs/screenshots/04-product-form.png) |

| Stock in / out / count | Stock history |
| --- | --- |
| ![Stock modal](docs/screenshots/05-stock-modal.png) | ![Stock history](docs/screenshots/06-stock-history.png) |

**Short walkthrough (about 2 minutes):**

1. Log in with the demo account (or "Fill demo login"). The dashboard shows stock value, 14
   products, low-stock and out-of-stock counts.
2. On the dashboard, click **Add stock** on "Wheat Atta 5kg", enter `10` and save. The product
   leaves the "Needs attention" list and the activity list gets a new entry.
3. Go to **Products**, search for `snk`, open the stock dialog for "Potato Chips 52g" (out of
   stock), choose **Stock in**, enter `24`, save. Its status becomes "Low stock" (reorder level 24).
4. Try **Stock out** with a quantity larger than the stock: the API refuses with a clear message
   and the stock does not change.
5. On a product row choose **Adjust count**, enter the counted stock and save. The history page
   shows the signed difference.
6. Open **Add product**, submit an empty form to see field errors, then create a product with
   opening stock and check the dashboard totals and history.
7. Delete a product (trash icon) and confirm. It disappears and its history is removed too.

## AI development experience (Code0)

I used Code0 (CodeZero), the VS Code extension, to map the code and review risky parts. For each
task, I opened the files Code0 named and ran the API tests.

### 1. Understanding the stock movement workflow

I used Code0 Feature Mapping and Code Graph to trace the path from the stock form to the database.
Code0 followed `StockModal.jsx` → `apiRequest()` in `client/src/api/client.js`
→ the movements route → `createForProduct()` in `movement.controller.js` → `recordMovement()` in
`server/src/services/stock.service.js`. It noted that `Movement` records store `delta` and
`balanceAfter`. I opened those files and followed one stock-out request by hand, then ran the
movement tests. Outcome: I have a clear map of what each layer does.

### 2. Debugging stock quantity and concurrency risks

In Code0 Chat, I asked what happens when two stock-out requests arrive together. Code0 explained
that `recordMovement()` uses atomic `findOneAndUpdate()`: stock out has the condition
`quantity: { $gte: quantity }` and `$inc: { quantity: -quantity }`. When no document matches, it
returns HTTP 409. If `Movement.create()` fails, the code rolls the stock change back. Code0 also
pointed to consistency risks in the rollback and in the `adjust` path. I checked the service and
tests myself: `adjust` reads and then sets the value, so two count corrections keep the later one.
Outcome: I kept the design and recorded the `adjust` risk in Known limitations.

### 3. Database schema and data isolation

Using Code Graph and Chat, I asked Code0 about the product schema and owner separation. It showed
the `owner` field in `Product.js`, `uppercase: true` on `sku`, and the compound unique index on
`owner` and `sku`, so two shops can use the same SKU. It also found `owner` filters in stock
queries. I read `Product.js` and `stock.service.js`, then ran the tests for duplicate SKU per owner
and cross-owner access. Outcome: duplicate prevention and data isolation work as intended.

### 4. Testing and edge cases

Code0 Agent and Chat reviewed `server/test/movements.test.js` and listed the existing coverage: stock in and out, insufficient stock (409), exact depletion to zero, stock count
adjustments, invalid input (400), missing products (404), cross-account access and history
filtering. I checked the test names and ran `npm test`. Outcome: Code0 helped me spot two missing cases:
concurrent stock-out requests and rollback when a movement record fails. I did not add tests for
them.

### 5. Frontend validation and error handling

Feature Mapping and Chat helped me review `StockModal.jsx`. Code0 showed how `handleSubmit()`
checks quantity, how API field errors and messages are shown inside the modal, and how
`aria-invalid`, `aria-describedby` and error clearing on input support users. I read the component
and tried an invalid stock-out quantity in the app. Outcome: I understood the form states and kept
the structure.

## Known limitations

- **One shop per account.** There are no teams, staff roles or shared shops.
- **Currency is fixed to INR** in `client/src/lib/format.js`; there is no currency setting.
- **Small-catalogue design.** Product search, category and sorting run in MongoDB, but stock-status
  filtering and sorting by stock value run in memory after the query. This is fine for a shop with
  hundreds of products, not for very large catalogues. The product list is not paginated.
- **`adjust` is last-write-wins.** Stock in and stock out are atomic conditional updates. A stock
  count correction sets an absolute value, so two simultaneous corrections keep the later one.
- **Deleting is permanent.** Deleting a product removes its whole stock history; there is no soft
  delete, archive or restore.
- **Demo authentication model.** The JWT is stored in `localStorage` for 7 days. There is no
  refresh token, no server-side logout list, no email verification, no password reset and no rate
  limiting on login attempts.
- **History page shows the 50 most recent movements** for the account (API maximum is 100); there
  is no pagination or date-range filter in the UI.
- **Tests cover the API only.** The React UI was checked by hand in a browser; there are no
  component or end-to-end tests.
- **Mobile tables scroll sideways.** On narrow screens the product and history tables scroll
  horizontally inside their card; the page itself does not scroll sideways.
- **Two deployment shapes.** On Vercel, `vercel.json` deploys the client and the server as two
  services. On a plain Node host, `npm start` serves both the API and the built React app from one
  server; static files are then sent by Express, not by a CDN. Hosting `client/dist` on a
  different origin (with `VITE_API_BASE_URL` and `CLIENT_ORIGIN`) also works.
- **MongoDB transactions are not used.** The rollback in `stock.service.js` compensates a failed
  insert. A full transaction would need a replica set (Atlas provides one, a local standalone
  MongoDB does not).
