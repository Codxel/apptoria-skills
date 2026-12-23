# Stack profile: web

The default for a web app with data. A default, not a limit: pick another stack when the product needs one, and record it as a decision.

## Stack
- Next.js with the App Router, TypeScript in strict mode, Tailwind for styles.
- Data, by what the product keeps:
  - Business records (customers, orders, payments, anything the person would be upset to lose): saved from the first task in a local file inside the project (`data/<name>.json`, ignored by git), behind the data interface. Writes are atomic (write a temporary file, then rename). The product must show the same data after a restart.
  - Nothing worth keeping (a calculator, a landing page, a demo): in memory.
  - A real database (Postgres by default) from the first task when the product has login, several users writing at once, or hosting. Same interface. It is a sensitive area: the plan names it and the person approves it. Tests use the in-memory implementation; the preview uses a throwaway local instance filled by `npm run seed:preview`.
- npm as the package manager.

## Layout (goes into `architecture.md`)
- `src/app/`: routes and pages. Server components by default; client components only where a page needs state in the browser.
- `src/components/`: reusable interface pieces, styled with Tailwind.
- `src/data/`: the only module that reads or writes data. It exports one interface with an in-memory implementation that the tests and the preview use, a local-file implementation for normal runs when the product keeps business records, and, once needed, a Postgres implementation behind the same interface.
- `data/`: the local data files of a normal run. Ignored by git, never read by tests or previews.
- `scripts/`: small Node scripts for commands that need settings (the preview), so they work the same on Windows, macOS, and Linux.
- `src/lib/`: pure helpers with no access to data or the network.
- Tests sit next to the code they test.

## Commands (go into `conventions.md`)
| Purpose | Command |
|---|---|
| lint | `npm run lint` |
| types | `npm run typecheck` |
| test | `npm test` |
| build | `npm run build` |
| dev | `npm run dev` (port 3000) |
| preview | `npm run preview`, which runs `node scripts/preview.mjs`: it sets `APP_PREVIEW=1`, the banner label, host `127.0.0.1`, and the port from the option `--port <n>` (or from `PORT`, or its default), then starts the app. No variables typed in front of the command, because that fails on Windows. The script starts the app as a child process and, when it is told to stop (SIGINT, SIGTERM, or its own exit), stops that child too, so no server is left listening on the port. |

In preview mode the app uses the in-memory data and loads the fictional sample data when it starts; there is no separate seed command while data is in memory or in a local file. Sample data loads only in preview mode and in tests, never in a normal run. A product on Postgres adds `npm run seed:preview`.

## Naming (goes into `conventions.md`)
- `camelCase` for values and functions, `PascalCase` for components and types, `kebab-case` for file names except components.

## How to build it
- The first task writes `package.json` and the files itself, then runs `npm install`. It picks the test runner; `npm test` must run with no network and no database.
- Pages and components are accessible from the first step: labels on inputs, keyboard use, enough contrast.
- `.gitignore` starts with: `node_modules`, `.next`, `dist`, `coverage`, `.env*`, `.apptoria/`, `/data/`, and files that tools generate into the folder and that are not part of the product (for example an `AGENTS.md` written by a dev server).
- Write the data folder in `.gitignore` as `/data/`, with the leading slash. A bare `data/` also ignores `src/data/`, and the data module then never reaches a commit.
- The first task adds `playwright-core` as a dev dependency. It has no install script and downloads no browser: the headless helper of the browser check uses it to drive the Chrome or Edge already on the computer.
- Forms follow the rules of the build stage: defaults that can be submitted, repeated lines matched by key, no selected option disabled, a rejected form keeps what was entered.
- Money is kept in the smallest unit (cents) as integers. Currency, time zone, and formats come from one module that reads the "Locale" section of `brain/product.md`.

## Not decided here
- Hosting.
- Authentication, payments, and other services: decided per product, each as its own decision.

## First task
A home page that lists the main things a user keeps, with tests.
