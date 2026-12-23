---
name: apptoria-preview
description: Factory stage 6. Starts the app locally from the task branch so the person can try what was built, tells them exactly what to try, and records their feedback for the plan. Use after a verified step marked for preview, at the end of a factory task, or when the person asks to see or try the app.
argument-hint: "[start | stop | feedback <text>]"
---

# Preview: let the person try it

A preview catches misunderstandings while they are cheap. It is optional: the person can always say "skip". It never runs with real data.

Input: $ARGUMENTS

This stage runs in the main conversation, by the coordinator, because it talks to the person and keeps a server running for them. At the end of a task the coordinator starts the app once, **before** the browser check, hands its address to the browser tester (`--url`), and keeps it running for this stage. On the light path it stops the app after the browser check, and the closing message gives the command to start it.

The factory rules are in `${CLAUDE_SKILL_DIR}/../apptoria/rules.md`; this file points to them by section name instead of repeating them.

## When there is no app to start

- The change has nothing a person would run (a refactor, an internal fix): say so in one line, write `Preview: not applicable` in `preview.md`, and pass.
- A product without screens (an API, a command line tool, a script): there is no address. Go to "Tell the person what to try" and write the exact commands or requests from the plan's "Try it" line, each with what it should answer, run against sample data. Start a server only when the product is one (an API), the same safe way as below.
- The light path: no preview stop in the middle, and the app does not stay on after the browser check unless the person asked. `preview.md` is still written for the closing message.
- A step that failed verification is never previewed.

## Start

1. Read `.apptoria/state.json`, the plan, `browser.md`, and the "Previews" section of `brain/conventions.md`. If the app is already running for the browser check, use it and go to "Tell the person what to try". Otherwise use the preview command of `brain/conventions.md` (in the web profile, `npm run preview`), or the project's dev command when there is none.
2. Make sure the app is ready to be tried safely:
   - it listens only on `127.0.0.1`, on a free port, passed the way the project's preview command takes it (in the web profile, `npm run preview -- --port 4100`). Never type variables in front of a command (`PORT=4100 npm run preview` fails on Windows); set them in the environment of the tool call. When the port is not the default one, say so in `preview.md`,
   - it uses fictional sample data and test users, never real data, and it does not read `.env` files. A product on a real database previews against a throwaway local instance filled by its seed command, never against the database the person uses; when no such instance can be started on this computer, say so and give the person the commands instead of pointing the preview at real data,
   - the preview command itself turns preview mode on (the banner, the sample data), as the project's preview convention says.

   If the project has no way to start with sample data yet, that is a gap in the plan, not something to improvise here: report it and suggest a step for it.
3. Install dependencies if needed and start the app in the background. Sample data loads when the app starts in preview mode; a project with a database and a separate seed command runs that first. Wait until it answers on its URL; if it does not within 2 minutes, stop it, show the last lines of its output, and report the preview as failed. A failed preview does not fail the task.
4. The app was already used in a real browser by the browser stage (`apptoria-browser`), which runs before this one whenever the change has screens. Do not invite the person to a preview whose `browser.md` says `back to build` or `waiting`. If the person asked for this preview directly and no browser check ran for this commit, run that stage first; if they do not want to wait for it, say plainly that nobody has tried the screens yet.

## When the person is not at the machine where the app runs

The address `127.0.0.1` only works on the computer that runs the app. Check before you send it:

- You run on the person's computer: nothing to do.
- You run somewhere else and can run commands on their computer: start the preview there, from the project folder, so the address works for them.
- You cannot start it on their computer: do not send an address that will not open. Send the screenshots of the browser check, and the two or three commands to start the preview themselves from the project folder (it is already on their disk; nothing to download or unpack). Do not open a tunnel or publish the preview on the internet unless the person asks for it in words; that is a sensitive area (infrastructure).

## A real address (optional helper: Vercel)

The preview is local by default. A real address is an option only when the person asked for one in words in this task ("give me a link", "I want to open it on my phone", "publish it so my partner can see it"), because publishing is a sensitive area (infrastructure). When they are away from the machine and no local preview can reach them, you may offer it in one line; you do not deploy on your own.

When they asked and `vercel:deploy` is in this session's list of skills:

1. Invoke it for a **preview** deployment of the task branch. Never production: do not pass `prod` or `production` unless the person asks for that in words.
2. The deployment runs in preview mode with the fictional sample data. No real data, no `.env` file, and no secret is uploaded; a project that cannot start without a secret is not deployed, and you say why.
3. When `vercel:verification` is listed, invoke it on the new address to check that the flow answers end to end. It does not replace the browser check, which already ran on the local app.
4. Write the address in `preview.md` under "Real address", with who can open it and that it stays online until someone removes it.

When Vercel is not listed, or the person is not signed in to it, say so in one line and give the local way. Never use another tunnel or host as a substitute without the person's yes.

## Tell the person what to try

Write in their language, for someone who is not a developer. Use only what the built steps and their acceptance criteria say; do not invent screens, buttons, or data.

- The address to open, or the commands to run.
- The test users, from `PREVIEW.md` when the project has it.
- Up to 8 steps, each with one thing to do and what should happen, tied to a criterion.
- What is not there yet, because a later step adds it.

- What the browser check already tried and found, in two lines, with its screenshots, so the person looks at what matters instead of repeating it.

Save the same text in `.apptoria/tasks/<task>/preview.md` with the commit it was started from.

At the end of a task this text is not sent alone: the coordinator puts it in the single closing message, with the brain proposals and the merge question (see `/apptoria`, Step 3). For a preview in the middle of a plan, or when you run on your own, ask for feedback and wait. The build does not continue behind the person's back while they try a preview of the last step; for a preview in the middle of a plan, ask whether to continue with the next step while they look.

## Feedback

Sort what the person says into three kinds, and tell them how you sorted it:

| Kind | Example | What happens |
|---|---|---|
| It does not do what the plan says | "The total is wrong" | A finding: back to build in fix mode |
| A change inside the scope | "Put the date first" | Added to `request.md` under "Feedback"; the plan stage adds a step |
| Something new | "Also add invoices" | Written down as a later task; not built now unless they insist, and then the plan needs approval again |

Copy their words exactly into `request.md` under "Feedback" with the date. "It looks good" is also recorded, as the approval of the preview.

## When the person reports a problem you cannot reproduce

1. Try their steps in a real browser tab, exactly as they wrote them, then with the variations of the browser stage's form list (several lines, all defaults, the action repeated, a rejection first).
2. If it still does not show, do not answer "it works for me". Ask for the exact steps **once**: what they typed and clicked, in order, and what they saw.
3. In the meantime, start a clean-context review (`apptoria-review`) and give it the symptom in the person's words. Reading the code with the symptom in mind finds causes that a general review passes over.
4. Fix every real cause found that fits the report, each with a test, and tell the person which ones you fixed and that you could not confirm which one they saw.
5. The brain stage records a lesson with the walkthrough that would have caught it.

## Stop

When the person is done, or before the next stage starts, stop the server you started, and only that one, by its process or task id. Confirm that the port is free.

On Windows, stopping the task often leaves the child process of the dev server alive and still listening. When the port is not free after the stop: find the process that listens on it (`Get-NetTCPConnection -LocalPort <port> -State Listen` and its `OwningProcess`, or `netstat -ano | findstr :<port>`), read its command line (`Get-CimInstance Win32_Process -Filter "ProcessId=<pid>"`), and stop that process only when the command line shows it runs from this project's folder. If it belongs to something else, leave it and tell the person. Then check the port again and log `preview stop: port <port> free`. Never leave a preview running after the task closes unless the person asks to keep it.
