# apptoria-skills

**English** | [Español](README.es.md)

The ApptorIA software factory as Claude Code skills. Instead of an orchestrator that calls the API on its own, the same process runs inside your Claude Code conversation (the terminal, or the Code tab of Claude Desktop), on your subscription, with you approving the steps that matter.

## What is included

| Skill | Stage | What it does |
|---|---|---|
| `/apptoria` | Coordinator | Takes the request and goes through the stages in order. It is the only one you need to call. |
| `/apptoria-intake` | 1. Intake | Analyzes the request, checks the brain, and asks only what changes what gets built. Writes `request.md`. |
| `/apptoria-plan` | 2. Plan | Splits the work into small steps with done criteria. You approve. Writes `plan.md`. |
| `/apptoria-build` | 3. Build | Builds one step, tests first, following the stack and conventions of the brain. Commits. |
| `/apptoria-verify` | 4. Verify | Runs lint, types, tests, and build, and asks for an independent review. If something fails, it goes back to build. |
| `/apptoria-review` | Reviewer | Reviews the change in a subagent with a clean context: it does not see how the code was written. Checks every form line by line (default values, repeated lines, disabled options). |
| `/apptoria-browser` | 5. Browser check | Opens the app in a real tab on your computer and uses it like a person: clicks, forms, rejecting and correcting, several lines, screenshots at 360 px and desktop, console errors. If no browser is available, it stops and waits for you. |
| `/apptoria-preview` | 6. Preview | Starts the app on your computer, tells you what to try, and saves your comments. |
| `/apptoria-brain` | 7. Brain | Creates the project's `brain/` and records decisions and lessons when each task closes. |

## One specialized agent per stage

The stages that need judgment do not run in your main conversation: each runs in its own subagent, with a defined role, a fixed model, and a clean context. The agent starts knowing only what it has to do, reads its input file in `.apptoria/`, writes its output file, and returns a short report. `/apptoria` is the coordinator: it is the only one that talks to you, and it passes the work from one agent to the next through files, not through the memory of the conversation.

| Stage | Agent | Model | Receives | Delivers |
|---|---|---|---|---|
| 1. Intake | `apptoria-analyst` | Fable | the request, `brain/` | `request.md` and the questions for you |
| 2. Plan | `apptoria-planner` | Fable | `request.md`, `brain/` | a draft `plan.md` |
| 3. Build | `apptoria-builder` | Sonnet | `plan.md`, `brain/` | code, tests, and a commit |
| 4. Review | `apptoria-reviewer` | Opus | `plan.md`, `brain/`, the diff | findings with severity |
| 5. Browser | `apptoria-browser-tester` | Opus | `plan.md`, the running app | `browser.md` and screenshots |

What stays in the main conversation, on whatever model your session uses: the verification commands (lint, types, tests, build), the preview, and the brain, because they are simple commands or they talk to you.

Good to know:

- A subagent cannot ask you questions. The analyst returns the questions already written and the coordinator shows them as they are; your answer goes back to the analyst word for word. The same goes for the plan: the planner leaves a draft and only your answer approves it.
- Each agent's model is in its file, `agents/apptoria-*.md` (the `model` field). To change it, edit that field and install again.
- If the agents are not installed, `/apptoria` uses a generic agent with the same model and tells you.
- The browser agent uses the browser tools of your session. If it does not get them, the coordinator does the check in the main conversation before asking you for anything.

Also:

- `agents/`: the definition of the five agents (role and model).
- `skills/apptoria/rules.md`: the factory rules, each defined once (security, sensitive areas, standards, light path, fix rounds, external skills, spending limits). The stage skills point there instead of repeating them.
- `skills/apptoria/scripts/guard.mjs`: a small, optional safety hook that stops the usual form of a mistake (reading files with secrets, `git push --force`, pushing to `main`, skipping commit hooks, deleting the whole folder). It is a second net, not a wall.
- `skills/apptoria-browser/scripts/smoke.mjs`: a headless helper (Playwright) that takes screenshots at 360 and 1280 px and measures overflow, unlabeled fields, contrast, and console errors. It adds to the real tab and does not replace it.
- `skills/apptoria-brain/templates/brain/`: the template of a project's brain.
- `skills/apptoria-brain/stacks/`: stack profiles (`web` for web apps, `other` for an API, a command line tool, a script, or anything else).

The factory does not assume that everything is a web app. The plan says whether the product has screens and where its data lives. Without screens, the browser check does not apply and the preview is the exact commands or requests to try it. With login, several users, or a real database, the database is a sensitive area that you approve in the plan, and tests and previews never touch your real data.

## Optional external skills

If you have other skills installed in Claude Code, the factory calls them where they help. It does not copy their text and does not need them: when one is not installed, the stage runs the same as before, without asking you anything.

| External skill | Where | When |
|---|---|---|
| `frontend-design` | Plan | When a step creates a screen or changes how one looks, including a redesign of existing screens (the plan marks it `Look: changes`, and then using it is mandatory if it is installed; the result stays in the plan as the design direction, and the builder follows it without calling the skill again). `brain/ui.md` wins if it already exists. |
| `superdesign` | Plan stop | New screens with no style decided, or when you ask for a redesign. It offers you two or three variants before building, in the same plan stop. It runs only if you say yes, because it uses an outside service. |
| `simplify` | Build | At the end of each step, with the tests green and before the commit. The checks then run again. |
| `security-review` | Verify | A second opinion when the step touches login, access, personal data, payments, or secrets. |
| `code-review` | Verify | A second opinion on steps with sensitive areas and on the last step of a normal task. Medium effort, without applying changes or posting comments. |
| `vercel:deploy`, `vercel:verification` | Preview | Only if you ask in words for a real address. A preview deployment with made-up data, never production. |
| SEO and GEO audits | Closing | Only on public websites. Up to two audits, as advice in the closing message. They never block. |

What does not change: the factory's own reviewer and the browser check always run, the builder fixes the findings of a second opinion, no external skill adds a stop or changes the scope, and nothing leaves your computer without your approval. Each use is recorded in `log.md` as `helper <skill>: ...`. The details are in `skills/apptoria/rules.md`, section "Optional helper skills".

## Requirements

- Claude Code (terminal, or the Code tab of Claude Desktop).
- Git in the project, recommended: each task goes on its own branch.
- Node 18 or later, for the safety hook and the screenshot helper.
- For the browser check: the Claude in Chrome extension active, or the Claude Desktop app open (it uses its built-in browser). In the terminal, start with `claude --chrome`, or type `/chrome` inside the session to connect it without restarting (you can also turn it on by default there). For the automatic screenshots and measurements, the web profile adds `playwright-core` as a development dependency: it downloads no browser and uses the Chrome or Edge you already have.
- Access to the Fable, Sonnet, and Opus models in your plan, which are the ones the agents use.

## Installation

First get the repository:

```powershell
git clone https://github.com/codxel/apptoria-skills.git
cd apptoria-skills
```

Then choose one of two ways.

**For all your projects** (personal folder):

```powershell
.\install.ps1
```

Copies the skills to `%USERPROFILE%\.claude\skills` and the agents to `%USERPROFILE%\.claude\agents`.

**For a single project:**

```powershell
.\install.ps1 -Project C:\path\to\my-project
```

Copies the skills to `my-project\.claude\skills` and the agents to `my-project\.claude\agents`.

You can also copy the folders inside `skills\` by hand to either place. They should end up like this: `.claude\skills\apptoria\SKILL.md`, `.claude\skills\apptoria-intake\SKILL.md`, and so on. Copy all nine, because they call each other, and copy the files of `agents\` to `.claude\agents\` too.

On macOS or Linux use `./install.sh` (no arguments for the personal folder, or the path of the project).

If PowerShell does not let the script run, use: `powershell -ExecutionPolicy Bypass -File .\install.ps1`.

After installing, open a new Claude Code session. Type `/` and you should see `apptoria` in the list, and the five `apptoria-*` agents in `/agents`. The installer only replaces the `apptoria-*.md` agents; it does not touch other agents you have.

### Updating

```powershell
git pull
.\install.ps1
```

The installer replaces the nine skill folders and the five factory agents, so a change made by hand in the installed copy is lost: make it in this repository.

## Usage

Open Claude Code in the project folder (it can be empty) and type:

```
/apptoria an app to record the orders of a distributor, with an order list and delivery status
```

What happens next:

0. **Before starting:** it checks whether a browser is connected. If not, it tells you in one line (type `/chrome`, or start the next session with `claude --chrome`) and goes on; it does not wait until the end to tell you.
1. **First time in the project:** it creates `.apptoria/` (added to `.gitignore`), starts git, creates `brain/` with the profile that fits the request, and installs the safety hook. It does not stop for this: it shows it in one line next to the questions, and you change it with a word.
2. **Intake:** it asks only the questions that change what gets built, with options and a recommended one. What is cheap to change (currency, time zone, date format) becomes a default and appears in the plan.
3. **Plan:** it shows the steps, the defaults, and which forms will be walked in the browser. You answer approve, change something, or cancel.
4. **Build and verify:** step by step. If verification fails twice on the same step, it stops and asks you instead of spending more.
5. **Browser check:** after the last step it opens a real tab on your computer and uses the app. What it finds goes back to build. **If your computer is not connected or no browser is available, it stops and waits for you**; it does not skip the check.
6. **Closing, in a single stop:** it starts the preview and sends one message with what to try, the entries it proposes for the brain, and the merge question. You answer the three together, for example "yes to all". It never pushes unless you ask.

A normal task has three stops: questions, plan, and closing.

### When the browser is missing

If the browser check finds no tab it can drive, it tells you and waits. First it suggests connecting it without losing the session: type `/chrome` and choose to connect or reconnect the extension. Only if that does not work do you need to close, start with `claude --chrome`, and type `/apptoria continue`. You answer one of three things, in any language:

| Answer | What happens |
|---|---|
| `ready` | You connected it (Claude in Chrome or Claude Desktop). It looks for the browser again and does the check. |
| `no browser` | You accept going on without the real tab. It runs only the automatic screenshots and records that you decided it. |
| `I'll test it` | It leaves you the list of walkthroughs to do yourself in the preview. |

### Where the product lives

The skills always work on the files of the project folder on your computer (for example `C:\projects\my-app`). They do not build somewhere else to hand you a zip: what you see in the folder is the product, with its git, its `brain/`, and its `.apptoria/`. If the session runs in the cloud, it works through its access to your folder; if it cannot reach it, it stops and asks.

The data a business app saves (customers, orders) also stays in a local file inside the project (`data/`), so a restart does not lose it.

Other commands:

| Command | What for |
|---|---|
| `/apptoria continue` | Resumes the open task where it was (works in a new session). |
| `/apptoria status` | Says which stage the task is in and what it is waiting on you for. |
| `/apptoria-brain init web` | Only create a project's brain. |
| `/apptoria-brain decision we use SQLite until we have 100 customers` | Record a decision directly. |
| `/apptoria-review` | Ask for an independent review of the task branch. |
| `/apptoria-browser` | Walk the app in a real tab whenever you want. |
| `/apptoria-preview start` | Start the preview whenever you want. |

Each stage also works alone if you want to go by hand: `/apptoria-intake`, `/apptoria-plan`, `/apptoria-build S2`, `/apptoria-verify`.

## What stays in your project

```
my-project/
  brain/                      product memory, tracked by git
    product.md  architecture.md  conventions.md  security.md  ui.md  glossary.md
    decisions/0001-stack.md
    lessons/
  .apptoria/                   the factory's trail, outside git
    state.json                current task and stage
    tasks/001-order-list/
      request.md              request, points, questions, and answers
      plan.md                 steps, criteria, approval
      review.md               verification and findings
      browser.md              browser walkthroughs and findings
      browser/                screenshots at 360 px and desktop
      preview.md              what to try
      log.md                  stage log, with the time on each line
  .claude/hooks/apptoria-guard.mjs   only if you installed the hook
```

## The safety hook

It is optional and installed per project. `/apptoria` installs it the first time (it tells you, and you can say no), or you can do it by hand:

```powershell
node "$env:USERPROFILE\.claude\skills\apptoria\scripts\setup-guard.mjs" C:\path\to\my-project
```

The installer does two things in the project's `.claude\settings.json`, and they start working in the next session:

1. **Claude Code permission rules** (`permissions.deny` and `permissions.ask`). Claude Code checks them itself, also inside compound commands. Each command rule is there twice, for Bash and for PowerShell, because a `Bash(...)` rule says nothing about PowerShell. They block reading `.env` and keys, `git push --force`, and `git commit --no-verify`; they ask before `git push`, `git reset --hard`, `git clean`, and editing `brain/security.md`. The installer never removes a rule you wrote.
2. **The hook** (`.claude\hooks\apptoria-guard.mjs`, about 220 lines). It covers what the rules do not express well: any file with a secret-like name in any folder (it lets `.env.example` through), pushing to `main` or `master`, recursive deletes of the whole folder, of `.git`, of your home folder, or of paths with `..` (`rm -rf ./*`, `Remove-Item -Recurse -Force *`, `rd /s`), `git commit -n`, `git add -A` and `git add .` (the factory adds files by name), downloading something to run it directly, global installs, `npm dlx`, `npm publish`, and an `npx` that would download a package that is not in the project. An `npx` of a tool already installed in `node_modules\.bin` passes without asking, the same as `npx --no-install`.

Both also apply to what the subagents do. Each question and each block of the hook is recorded in `.apptoria/guard.log` with the time, the command, and the reason; if a run feels slow, that file says what stopped it. When you update the skills, `/apptoria` refreshes the project's copy the next time it runs.

To remove it, delete the `PreToolUse` entry and the rules in `.claude\settings.json`.

### What it does not do

It is a net for the usual mistake, not a security barrier. The hook reads the words of the command and does not interpret shell syntax: it does not see a command hidden inside `sh -c "..."`, text sent to a shell with `echo ... | bash`, a heredoc, or a script that opens the file on its own. That is on purpose: trying to parse every shell form makes the hook large and still leaves gaps.

It also does not stop a recursive delete of a normal project folder (`Remove-Item -Recurse -Force dist`), because that is part of daily work, or one of an absolute path elsewhere on the disk that is not your home folder and does not contain the project.

What really protects the project:

- Keeping real secrets out of the project folder. Previews and tests use made-up data and do not read `.env`.
- You deciding the push. The factory merges locally and publishes nothing.
- The permission mode of your Claude Code session.
- Real isolation, if you need it: the Claude Code sandbox works only on macOS, Linux, and WSL2, not on native Windows. On Windows that means running Claude Code inside WSL2, a container, or a virtual machine.

### If Claude Code asks about every file

That is not the hook: it is Claude Code's normal permission mode. A task writes dozens of files, so it helps to switch to "accept edits" with Shift+Tab at the start. The skills never change that mode for you.

## Changing something

The tests of the guard and its installer run with Node, with nothing to install:

```
node --test tests/*.test.mjs
```

GitHub Actions runs them on Windows and Linux on every push to `main` and every pull request, together with a trial installation.

Each skill is a `SKILL.md` text file and each agent a file in `agents/`. Edit the copy in this folder and run the installer again. The skills are written in English only, so there are never two copies of the rules, and Claude talks to you in the language you write in. If you change this README, change its Spanish version too; the English one is the main one.

## License

No license yet: all rights reserved. You can read the code here, but there is no permission to reuse or redistribute it.
