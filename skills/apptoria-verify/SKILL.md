---
name: apptoria-verify
description: Factory stage 4. Verifies a built step in two parts, the project's own checks (lint, types, tests, build) and an independent clean-context review, then writes review.md and decides pass or back to build. Use after a step is built or fixed.
argument-hint: "[step id]"
---

# Verify: checks first, then a fresh pair of eyes

A step is not done because the builder says so. It is done when the commands pass and a reviewer who did not write the code finds nothing that blocks.

Input: $ARGUMENTS

This stage runs in the main conversation, by the coordinator: Part 1 is plain commands, and Part 2 hands the judgment to the reviewer agent. The coordinator did not write the code (the builder agent did), and it still never reviews it.

The factory rules are in `${CLAUDE_SKILL_DIR}/../apptoria/rules.md`; this file points to them by section name instead of repeating them.

**You change no product file in this stage** (rules.md, "Who does what"). Verify observes and decides; the builder fixes. If the working tree changed while you verify, something edited outside the build stage: stop, say which files, and send them to the builder.

## Part 1: the checks (plain commands, no judgment)

1. Read `.apptoria/state.json` and the "Verify commands" of `.apptoria/tasks/<task>/plan.md`.
2. Run each command as written, in the order the plan lists them. Run all of them even when one fails, so the builder gets the whole list at once.
3. Check the housekeeping:
   - the working tree is clean (everything is committed),
   - the work is on the task branch, not the default branch,
   - no file in the change is a secret file, and no added line looks like a key or a password,
   - no test was deleted or skipped in the change: `git diff <base>...HEAD --stat` for deleted test files, plus a search of the added lines of test files only for the skip markers of the project's test runner, as calls or decorators and not as words (JavaScript: `\.(skip|only|todo)\(` and `\b(xit|xdescribe|fit|fdescribe)\(`; Python: `@pytest.mark.skip`, `@unittest.skip`; Go: `t.Skip(`). A text key such as `app.skipToContent` is not a skipped test,
   - every acceptance criterion of the step names a test or a check that exists; a criterion checked by `browser` is listed as "pending browser check", not as covered. A criterion checked by `manual` on a product without screens is run here, as written, and its answer compared.
4. If any command or housekeeping check fails, **do not run the review**. A review of code that does not pass its own tests is wasted. Go to "Result" with the failures.

## Part 2: the independent review

Run the review with a clean context, so the reviewer cannot be talked into the builder's reasoning:

1. Invoke the `apptoria-review` skill. It runs in its own subagent (`apptoria-reviewer`, on Opus) and returns its findings. Pass the focus: `all` when the change has screens, otherwise `security code`. Also pass the results of Part 1 in one line ("lint, types, test, build: pass at <sha>"), so the reviewer does not report them as not run, and, when the work came back from the person or the browser check with a problem, the symptom in their words. A reviewer who knows the symptom finds what a general reading misses.
2. If that skill cannot run in a subagent here, start the agent yourself with the Agent tool: type `apptoria-reviewer` (or `general-purpose` with the model `opus` when that type is not installed), and as its prompt the path of the review skill's `SKILL.md` to read and follow, plus the focus and the check results.
3. If no subagent is available at all, do not review your own work in this conversation. Tell the person to open a new session in this project and run `/apptoria-review`, then paste the result here. Record in `review.md` that the review is pending.

### A second opinion (optional helpers)

The factory reviewer is always the review. On top of it, and only when the helper is in this session's list of skills, ask `security-review` and `code-review` for a second opinion in the cases the table of rules.md gives ("Optional helper skills").

How:

1. Only in round 1 of a step, after the factory reviewer returned, so the builder gets one list. Later rounds use the factory reviewer alone.
2. Invoke the helper yourself through the Skill tool, on the change of the task branch against `base`. For `code-review` use the effort `medium` (never `max`) and neither `--fix` nor `--comment`: you change no file in this stage and nothing is posted anywhere.
3. A finding about the factory's own files goes in `review.md` under "About the factory", with `Source:` (rules.md).
4. Put its other findings in `review.md` with the others, each marked `Source: code-review` or `Source: security-review`, with a severity from the review skill's table. Check that each file and line exists, as you do for the reviewer's findings, and leave out one that repeats a finding the reviewer already made. Do not add findings of your own.
5. They block by the same table as the reviewer's. A security finding of a helper is never waived by you; only the person waives.
6. Write in `review.md` which helpers ran: `Second opinion: security-review, code-review` or `Second opinion: none (not available)` or `none (not needed)`.

`security-review` needs a git remote: run `git remote` first, and when it prints nothing do not invoke the helper at all; record `Second opinion: security-review could not run: no git remote`. When a helper fails to start for another reason, do not retry it and do not work around it: write `Second opinion: <helper> could not run: <reason>` and say it to the person at the closing in one line, since a step with a sensitive area went without it.

**Minor findings (low, note) after an approval.** Either leave them listed under "Minor findings", or, when several are small and inside files the step already touched, start the builder once with `fix minor`: it fixes the ones it can, commits, and you run the commands again. That pass does not count as a fix round and gets no second review; the next step's review, or the browser check, is told to confirm them.

Do not add your own opinions to the reviewer's findings and do not remove any. You may add one thing: for each finding, check that the file and line exist. Drop a finding only when what it points to is not there, and say that you dropped it.

Tell the reviewer, in every round, that the commit `chore: refresh the safety guard` is the coordinator's and is not a change outside the plan.

One review per verification. After a fix round, the review runs again once, as a later round: pass `round <n>`, `since <the sha the previous review read>`, and the blocking findings of the earlier rounds copied word for word (id, where, what). The reviewer does not read `review.md`, so what you do not pass it cannot confirm. In a later round it confirms those findings, reviews what the fix changed, and reports unchanged code only for a critical or high problem; that is what lets the rounds end. Exception, to save a review: when the fix round changed a few lines for one medium finding and added its regression test, you may skip the second review and record `Review: fix confirmed by test; to be confirmed by the next review`. Then the next step's review (or the browser check, when the finding was about behavior on screen) is told to confirm that finding first. Never use the exception for a critical or high finding, a security finding, or the last step when no browser check follows.

## What this stage does not prove

Checks and a code review do not show what a screen does when a person uses it. For a change with screens, a pass here means "ready for the browser check", not "works". Write that in the result, and do not tell the person a screen works until the browser stage has walked it. A product without screens has no browser check: its `manual` criteria, run in Part 1, are that proof.

## Result: `.apptoria/tasks/<task>/review.md`

Write the file fresh each round, for every step, the last one included (keep earlier rounds and earlier steps under "Earlier rounds" at the bottom, one line each). A step whose result is only in the log was not verified:

```markdown
# Verification of S1, round 1

- Date: 2026-01-15T14:32:00+00:00
- Checks: lint pass, types pass, test FAIL, build not run
- Review: approve | changes needed | not run (checks failed) | pending
- Result: pass | pass, pending browser check | back to build | stopped

## Check failures
### test: `npm test`
<the last 30 lines of the output>

## Blocking findings
<critical, high, and medium findings, copied from the review, highest first>

## Minor findings
<low and note>

## About the factory
<findings of a helper about the factory's own files; they never block>

## Waived by the person
<finding id and their words, when they decided to accept one>

## Earlier rounds
- Round 1: test failed (orders.test.ts), no review.
```

Decide:

- **Pass**: every command passes, housekeeping holds, and no finding blocks. Tell the coordinator to go on.
- **Back to build**: anything failed or blocks. The build stage runs in fix mode with this file as its work list, and it counts as a fix round (rules.md, "Fix rounds").
- **Stopped**: `fixRounds` is already 2 for this step. Do not send it back again; stop for the person as rules.md says ("Fix rounds"), showing what still fails in their language. A medium finding can be waived by the person in words; critical and high cannot be waived by anyone but them, and you say plainly what the risk is.

## Honesty rules

- If a command does not exist in the project, say "not available" and name it as a gap; do not invent a substitute and call it a pass.
- A flaky test is a failing test. Say that it is flaky and send it back.
