# Conventions

## Language
- Code, comments, file names, commit messages, and this brain are written in US English.
- Interface copy is written in the product's languages (see `product.md`).
- No em dashes in any writing.

## Code
- Tests first: a failing test, then the smallest change that passes, then a cleanup.
- Everything that talks to the outside (database, network, files, clock) goes through the module named in `architecture.md`.
- No secrets in code, tests, or logs.

## Commands
These always work. The first task creates them.

| Purpose | Command |
|---|---|
| lint | To be settled |
| types | To be settled |
| test | To be settled |
| build | To be settled |
| dev | To be settled |

## Commits
- Conventional Commits: `feat: add order list`. No task numbers and no tool names.
- One branch per task, merged into the default branch by the Operator's decision.

## Previews
For a product without screens, replace this section with the "Try it" commands of the first plan.
- The preview command starts the app for a person to try, only on `127.0.0.1`. It is one command with nothing typed in front of it, so it works on Windows, macOS, and Linux, and it turns preview mode on by itself.
- In preview mode every page shows a banner, and the app starts with fictional sample data and one test user per role. Never real data. Sample data does not load in a normal run.
- `PREVIEW.md` at the repository root lists the default port, the test users, and what the sample data contains.
- A preview does not read `.env` files. Settings come from the environment and from defaults in the code.

## Forms
- A new form and every new line start in a state that can be submitted, or that says clearly what is missing.
- Repeated fields are matched by an id or a key, never by their position.
- A selected option is never disabled.
- A rejected form keeps what the person entered, and the message names what to correct: the field, the item, the line, the limit.

## Learned conventions
