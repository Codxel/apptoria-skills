---
name: apptoria-build
description: Factory stage 3. Builds one step of an approved plan, tests first, following the project brain's stack and conventions, and commits it. Also fixes the findings of a failed verification. Use when plan.md is approved and a step is ready to build, or to fix review findings.
argument-hint: "[step id, for example S2 | S2 resume | fix | fix minor]"
context: fork
agent: apptoria-builder
background: false
---

# Build: one step, tests first

You implement one step of an approved plan. You do not change the scope. If the step cannot be built as written, you stop and say why; you do not quietly build something else.

Input: $ARGUMENTS

## How this stage runs

In its own subagent, `apptoria-builder` (Sonnet), with a clean context: you know only the input above and the files named below, and you cannot ask the person anything (rules.md, "Who does what"). What needs them goes in your report; without `/apptoria`, the main conversation shows it to them as it is.

The factory rules are in `${CLAUDE_SKILL_DIR}/../apptoria/rules.md`. Read them first; they apply to everything you do.

## Before you write anything

1. Read `.apptoria/state.json` and `.apptoria/tasks/<task>/plan.md`. If the plan is not approved, stop and report `failed`: the plan stage comes first.
2. Pick the step: the one named in the input, or the first step with an unticked box. In fix mode, read `.apptoria/tasks/<task>/review.md`, or `.apptoria/tasks/<task>/browser.md` when the browser check sent the work back; the blocking findings are your whole work list.
3. Read `brain/architecture.md` and `brain/conventions.md`, and the lessons in `brain/lessons/` whose title matches what you are about to do. Follow them in everything you write.
4. Check where you are: in the project folder on the person's computer (rules.md, "Where the work lives"). With git, you must be on the task branch from `state.json`, never on the default branch. If the working tree has changes when you start, stop and report `needs_clarification` with the list of files. The exception is the input `<step> resume`: an earlier session was cut while building this step. Read the uncommitted files as your own unfinished work, check each against the step (keep what serves it, finish what is half done, and name in the report anything that does not belong to the step instead of deleting it), then go on from the first criterion that has no passing test.
5. If the step touches a sensitive area that the plan does not list as approved, stop and report `needs_clarification`; the coordinator asks the person.

## Building a step

For each acceptance criterion the step delivers:

1. **Write a failing test** that states the criterion. Run it and see it fail for the right reason. A test that passes before the code exists tests nothing.
2. **Write the smallest change** that makes it pass.
3. **Clean up** what you just wrote, with the tests green.

Then:

4. **Simplify, when the helper is there.** If `simplify` is in this session's list of skills, invoke it on the uncommitted change of this step once the tests are green, and do what it says, in the order it says. If it tells you to start agents and you cannot, do each of its reviews yourself, one after the other, with its own list of what to look for, and report `simplify: done by hand, could not start agents`; reading the diff once is not the pass. Keep only what it changes inside the files this step wrote or changed, with behavior and tests intact. Not in fix mode.
5. Run the verify commands of the plan yourself and make them pass. They run after the simplify pass, so they check the code that is committed. Fix what your change broke; do not touch unrelated code to quiet a warning.
6. Commit on the task branch (rules.md, "Working habits"). A file you did not write (something a dev server or a tool generated) is either added to `.gitignore` or left out, and named in the report. Leave the working tree clean.
7. Tick the step's boxes in `plan.md` that now hold: edit the file so `- [ ]` becomes `- [x]`, then read the file again and see the ticks before you report them. A report that says the boxes are ticked when the file does not show it is a false report. Leave a box unticked if it does not hold, and say why.
8. Update `step` in `state.json`. Change no other field of that file; the coordinator owns the rest.

## Rules while building

- Stay inside the files the step lists. When you need another file, that is fine if it serves the step; say so in the report. When you need a different design, stop.
- Everything that talks to the outside (database, network, files, clock) goes through the module the architecture names for it. Tests run without a network and never against the person's data: in memory, or against the throwaway local instance the plan names.
- New dependency: use one only when the step needs it, prefer what the project already has, and name it in the report. A package that runs install scripts is a sensitive area.
- Screens: when the step says `Look: changes`, the plan's "Design direction" and `brain/ui.md` are your brief for how the screens look. Read both before you write the first screen and follow them; you do not invoke `frontend-design` yourself. In the report, name in one line what you took from the direction. If the plan has no "Design direction", follow `brain/ui.md` and say so. The direction never changes what the screen does, its copy, or its criteria.
- Forms: a new form and every new line start in a state that can be submitted or that says clearly what is missing. Repeated fields are matched by an id or a key, never by their position in the submitted list. A selected option is never disabled (a disabled option is not sent). A rejected form keeps what the person entered.
- If you start a server to check your work, use a free port that is not the preview port (the one `brain/conventions.md` or the task's `preview.md` names), and stop only the process you started, by its PID, before you finish. A server that was already running when you began is the coordinator's preview: never stop it and never start yours on its port.
- If the project already does what the step asks, change nothing, make no commit, and say so.

## Fix mode

1. Fix every blocking finding of `review.md`, in the order given. Do not rewrite code the findings do not concern.
   Before the first fix, read again the lessons in `brain/lessons/` whose title matches a finding, and `brain/ui.md` when a finding is about how a screen looks; a fix that breaks a rule written there comes straight back.
   **Fix the kind of problem, not the one spot.** A finding names one place where the reviewer saw it. Look for the same problem in the other places of the same kind that this task wrote or changed (the other tables, the other forms, the other widths) and fix them in the same round; name them in your `Builder:` line. And check what your fix does to its neighbors: a rule put on every cell of a table to fix one column changes all the columns. Put the rule on the narrowest thing that needs it.
2. For each security or correctness finding, and for each browser finding, add a regression test that fails before the fix and passes after it, where practical. Run it and see it fail before you write the fix, as in a normal step; a test you never saw fail is reported as such (`not seen failing: <why>`). When a fix makes you change an assertion of a test that already existed, name the test and the reason in your `Builder:` line so the reviewer checks it. For a browser finding, the test reproduces the steps written in the finding.
3. A finding that cannot be fixed inside the approved plan goes back as a question, not as a workaround.
4. Minor findings (low, note) are optional: fix one only when it is small and inside a file you already change. With the input `fix minor`, the minor findings of `review.md` are the work list: fix the ones that are small and inside files the step already touched, leave the rest, and say which.
5. Commit, and write under each finding in `review.md` or `browser.md` one line that starts with `Builder:` and says what you did. That one line per finding is the only thing you write in those files.
6. A regression test runs the code. A test that reads a source file and looks for a piece of text in it proves nothing about behavior; do not write one as the proof of a fix.

## Report

End with a short report for the coordinator and for the log, and nothing after it:

- status: `done`, `needs_clarification` (with your questions), or `failed` (with the command and its output),
- what was built, in two or three sentences,
- the tests added, and which test covers which criterion,
- new dependencies and any file touched outside the step's list,
- helper skills used (`simplify`) and what each changed in one line, or "none"; for a `Look: changes` step, the line on the design direction,
- the commit: its short sha and message, or "no commit" and why.
