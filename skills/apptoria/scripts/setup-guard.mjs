#!/usr/bin/env node
// Installs the factory safety guard into one project:
//   node setup-guard.mjs <project folder>
// It copies guard.mjs to <project>/.claude/hooks/apptoria-guard.mjs, adds a
// PreToolUse hook to <project>/.claude/settings.json, and adds the permission
// rules below to the same file. Claude Code checks those rules itself, also
// inside compound commands and command substitutions, which the hook does not
// parse. Running it again changes nothing that is already in place, and it
// never removes a rule the person wrote.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(process.argv[2] ?? process.cwd());

if (!existsSync(project)) {
  console.error(`Folder not found: ${project}`);
  process.exit(1);
}

const hooksDir = join(project, ".claude", "hooks");
const target = join(hooksDir, "apptoria-guard.mjs");
const settingsPath = join(project, ".claude", "settings.json");
const COMMAND = 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/apptoria-guard.mjs"';
const MATCHER = "Bash|PowerShell|Read|Edit|Write|MultiEdit|NotebookEdit|Grep|Glob";

mkdirSync(hooksDir, { recursive: true });
// Compare without line endings: a Windows checkout turns LF into CRLF, and a
// copy that differs only in that is the same guard. Copying it again would
// leave a change in the working tree for nothing.
const normalized = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const source = join(here, "guard.mjs");
const upToDate = existsSync(target) && normalized(target) === normalized(source);
if (!upToDate) copyFileSync(source, target);

let settings = {};
if (existsSync(settingsPath)) {
  try {
    settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  } catch {
    console.error(`${settingsPath} is not valid JSON. Fix it and run this again. The guard file was copied.`);
    process.exit(1);
  }
}

settings.hooks ??= {};
settings.hooks.PreToolUse ??= [];
const already = settings.hooks.PreToolUse.some((entry) =>
  (entry.hooks ?? []).some((h) => typeof h.command === "string" && h.command.includes("apptoria-guard.mjs")),
);
if (!already) {
  settings.hooks.PreToolUse.push({
    matcher: MATCHER,
    hooks: [{ type: "command", command: COMMAND }],
  });
}

// The same command rules for the two shells: a Bash(...) rule says nothing about
// the PowerShell tool, which is the usual one on Windows.
const inBothShells = (patterns) => patterns.flatMap((p) => [`Bash(${p})`, `PowerShell(${p})`]);

// Explicit names only, with no negation patterns, so the rules read the same on
// every Claude Code version. The hook covers the general secret-file patterns.
const RULES = {
  deny: [
    "Read(.env)",
    "Read(.env.local)",
    "Read(.env.development)",
    "Read(.env.production)",
    "Read(.env.test)",
    "Read(*.pem)",
    "Read(id_rsa)",
    "Read(id_ed25519)",
    ...inBothShells([
      "git push --force*",
      "git push -f*",
      "git push * --force*",
      "git push * -f",
      "git commit --no-verify*",
      "git commit * --no-verify*",
      "git commit -n *",
    ]),
  ],
  ask: [...inBothShells(["git push*", "git reset --hard*", "git clean *"]), "Edit(/brain/security.md)"],
};
settings.permissions ??= {};
let added = 0;
for (const [kind, rules] of Object.entries(RULES)) {
  const list = Array.isArray(settings.permissions[kind]) ? settings.permissions[kind] : [];
  for (const rule of rules) {
    if (!list.includes(rule)) {
      list.push(rule);
      added += 1;
    }
  }
  settings.permissions[kind] = list;
}
if (!already || added > 0) writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`);

console.log(upToDate ? `Guard already up to date at ${target}` : `Guard copied to ${target}`);
console.log(already ? "The hook was already registered." : `Hook registered in ${settingsPath}`);
console.log(added > 0 ? `${added} permission rules added to ${settingsPath}` : "The permission rules were already there.");
console.log("It takes effect in the next Claude Code session of this project.");
