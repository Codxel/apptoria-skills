# Stack profile: other

For anything that is not a web app with data: an API, a command line tool, an automation, a mobile app, data work. The stack is not chosen here; the first task proposes it in its plan and the person approves it.

## What the first plan must settle
- The language and runtime, with one reason tied to the product.
- The package manager and the test runner.
- The commands for lint, types (when the language has them), test, and build. Each must run with no network.
- The layout: entry points, reusable pieces, the one module that touches storage or the outside world, pure helpers.
- How a person tries it (the plan's "Try it" line): the exact commands or requests, with fictional sample data, and what each should answer. This is the preview of a product without screens.
- Whether it has screens (then the browser check runs) and where its data lives (rules.md, "Kinds of product").

## Rules that hold for any stack
- Prefer the most common, well documented choice for the job over a clever one.
- Everything that talks to the outside (database, network, files, clock) sits behind one small interface with an in-memory version for tests.
- A product that keeps business records saves them from the first task: in local files inside the project (ignored by git) for one user, in a real database when it has login or several users writing. The plan says which.
- The stack choice is recorded as `decisions/0001-stack.md` once the person approves the plan.
