---
name: apptoria-intake
description: Factory stage 1. Analyzes a software request before anything is built, resolves each point from what the person said, the project brain, or a standard, asks only the questions that change what gets built, and writes request.md. Use at the start of a factory task or when the person wants a request clarified before planning.
argument-hint: "[the request | answers <the person's reply, word for word>]"
context: fork
agent: apptoria-analyst
background: false
---

# Intake: understand before building

Expensive work must not start on guesses. Your job is to separate what is already known from what cannot be known without asking, ask only that, and write the result to a file that the plan stage reads.

You are read-only in this stage except for the one file you write.

Input: $ARGUMENTS

## How this stage runs

In its own subagent, `apptoria-analyst` (Fable), with a clean context: you know only the input above and the files named under "Inputs", and you cannot ask the person anything (rules.md, "Who does what"). What needs them goes in your report; without `/apptoria`, the main conversation shows it to them as it is.

The input is one of two things:

- **A request** (first run): analyze it from step 1.
- **`answers` followed by the person's reply** (a later run): `request.md` already exists with its questions. Go to step 6.

## Inputs

- The input above. If it is empty, read `.apptoria/state.json` and the existing `request.md` of that task; if neither exists, report `status: questions` with the one question "What do you want built?".
- `.apptoria/state.json`: the task, and `light` and `questionRounds`. When there is no `.apptoria/` (you were started on your own), write `request.md` in `.apptoria/tasks/000-draft/`.
- `brain/` in the project: read `product.md`, `architecture.md`, `conventions.md`, `security.md`, and the titles in `decisions/` and `lessons/`. Open a decision before you cite it.
- The repository itself. Look at the code before deciding anything about it.
- The factory rules: `${CLAUDE_SKILL_DIR}/../apptoria/rules.md` (standards and sensitive areas).

## Procedure

1. **Check for nothing to do.** If the project already does what the request asks, say so with the evidence (file and behavior), write that in `request.md` under "Nothing to change", and end the task. No plan and no build.
2. **Break the request into points.** One point per thing that has to be settled: what kind of product it is (web app, API, command line tool, script, library; rules.md, "Kinds of product"), screens or commands or endpoints, data and where it lives, roles, integrations, business rules, copy, stack, quality, deadlines.
3. **Give each point exactly one source**, in this order of priority:

   | Source | When | What to write |
   |---|---|---|
   | `person` | They said it in the request or in an answer | Their words, quoted exactly |
   | `brain` | A brain entry settles it | The exact path, for example `brain/decisions/0003-sqlite-first.md` |
   | `standard` | A factory standard settles it | The standard's name from rules.md |
   | `default` | Nothing above settles it, a sensible value exists, and changing it later is cheap | The value and where it will live, for example `default: USD, in brain/product.md` |
   | `assumption` | A question was asked and left unanswered | The suggestion that was applied |
   | `question` | Nothing above settles it and it passes the three conditions below | The question id |

   A point with no source is an error. Fix it before you go on.

   `default` is for what a person can change with one word after seeing it: currency, time zone, date and number format, page size, the name of a menu entry, sample data. Defaults are not asked. They are listed in `request.md`, shown in the plan under "Defaults applied", and the person corrects any of them when approving the plan. A point that touches a sensitive area is never a `default`.
4. **Decide what deserves a question.** Ask only when all three hold:
   - The person, the brain, and the standards do not settle it. Search the brain for the subject first.
   - The answer changes what gets built: data, screens, permissions, integrations, cost, or time.
   - Getting it wrong is expensive to fix later.

   Do not ask what has an obvious standard answer ("should passwords be hashed?"). Do not ask about cosmetic details that a preview settles better (exact colors, button copy) unless the person raised them. Do not ask what is cheap to change later: make it a `default`.

   **Localization is a point, never a surprise, when the product has it.** For a product with screens, settle the interface languages (standard `product-languages`); for one that handles money, dates, or times, settle currency, time zone, and date and number format. A product with neither has no localization point. Take them from the "Locale" section of `brain/product.md`. When that section is empty, propose values from what the person said and where they are, give them the source `default`, and let the brain stage write them to `product.md`. Ask only when the request gives conflicting signals (a store in one country, prices in the currency of another).

   **Where data is kept** is settled by the stack profile and the standard `durable-business-data` when the product has one user and no login. A product with login, several users writing at once, or an existing database needs a real database (rules.md, "Kinds of product"): that is a sensitive area, so it is a point with a recommended option that the person confirms, never a silent `default`.
5. **Write all questions for one round**, grouped by topic, highest impact first, in the person's language. You do not ask them yourself: they go into `request.md` and into your report, and the coordinator shows them. After the questions list the defaults in one line each ("Unless you say otherwise: prices in USD, dates as dd/mm/yyyy"). If there are no questions, the stage passes: the defaults travel to the plan. Each question has:
   - lettered options (at least one), with the recommended one marked,
   - one line on why it matters, written for the person,
   - what will be assumed if they do not answer,
   - room for their own words. Their own words always win over an option when the two conflict.
6. **Read the answers and repeat the analysis** for the points they touch (input `answers ...`). Copy each answer under its question, quoted exactly; a short reply such as "all as recommended" or "a, b, a" is matched to the questions in order. A question with no answer becomes an `assumption` with its suggestion. If an answer opens a new doubt and `questionRounds` in `state.json` is below 2, write a second, shorter round with only what is new. At 2 rounds, close: turn what is still open into explicit assumptions ("We will assume ...") and name them in your report, so the person can correct them in the plan.
7. **Flag conflicts.** If the request contradicts an accepted brain decision, name the path and make it a question: follow the decision or replace it. Replacing a decision is the person's call and is recorded by the brain stage.
8. **Mark sensitive areas.** For every point, say whether it touches or explicitly excludes a sensitive area from rules.md.

## Output: `.apptoria/tasks/<task>/request.md`

```markdown
# Request: <short title>

- Task: 003-order-list
- Date: 2026-01-15
- Language of the person: en
- Kind: new project | feature | fix | chore
- Light path: yes | no

## In their words
> <the request, exactly as written>

## Points
| # | Point | Resolution | Source | Sensitive area |
|---|---|---|---|---|
| P1 | Who sees orders | Drivers see only their own | person: "only their own" | access (touches) |
| P2 | Database | SQLite behind the data module | brain/decisions/0001-stack.md | none |
| P3 | Input checks | Validated on the server | standard: server-side-validation | none |
| P4 | Currency | USD, two decimals | default: USD, in brain/product.md | none |

## Questions and answers
### Q1 (roles): Which orders can each driver see?
- a. Only their own (recommended)
- b. All orders in their zone
- Why it matters: it decides permissions and which screens each role sees.
- If unanswered: only their own.
- Answer: a, "and supervisors see everything"

## Defaults applied
- <each `default` point in one line; the plan shows these to the person>

## Assumptions
- <each unanswered question and what was assumed>

## Conflicts with the brain
- <path, what conflicts, what the person decided> or "None"

## Feedback
<empty at first; the preview stage adds the person's comments here>
```

## Report

End with this report and nothing after it:

```
status: passed | questions | nothing_to_change
file: .apptoria/tasks/<task>/request.md
summary: <one line: kind of request, number of points, defaults, assumptions>
sensitive areas: <list, or none>
light path: yes | no
```

With `status: questions`, add below it the block to show the person, complete and in their language, exactly as it should be read: the questions with their options, then the defaults. The coordinator shows that block unchanged and comes back with `answers <their reply>`.

- `passed`: the file is written and no point has the source `question`. The next stage is the plan (`/apptoria-plan` when you run on your own).
- `nothing_to_change`: step 1 applied; name the evidence.
