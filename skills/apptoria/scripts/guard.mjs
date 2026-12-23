#!/usr/bin/env node
// Safety guard for Claude Code (PreToolUse hook). A second net, not a wall.
//
// It reads the hook input as JSON on stdin and answers "deny" or "ask" for the
// usual form of a call that breaks the factory rules. It does not try to parse
// shell syntax: a command hidden inside sh -c, a pipe into a shell, a here-document
// or a script is not seen here. What protects the project is the factory rules,
// the permission rules in .claude/settings.json, the person's permission mode, and
// keeping real secrets out of the project folder. No output means no opinion. On
// any internal error it stays silent, so a bug here never blocks ordinary work.

import { appendFileSync, existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SECRET_NAMES = [
  /^\.env$/i,
  /^\.env\..+$/i,
  /^\.npmrc$/i,
  /^\.netrc$/i,
  /^\.pgpass$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)$/i,
  /\.(pem|key|p12|pfx|jks|keystore)$/i,
  /^credentials(\.(json|ya?ml|toml|txt|csv|ini|env|properties))?$/i,
  /^secrets?(\.(json|ya?ml|toml|txt|csv|ini|env|properties))?$/i,
  /service[-_]?account.*\.json$/i,
];
const SECRET_EXCEPTIONS = [/^\.env\.(example|sample|template)$/i];

/** True when the last part of the path names a file that usually holds secrets. */
export function isSecretPath(path) {
  if (typeof path !== "string" || path === "") return false;
  const name = basename(path.replace(/\\/g, "/"));
  if (SECRET_EXCEPTIONS.some((re) => re.test(name))) return false;
  return SECRET_NAMES.some((re) => re.test(name));
}

const deny = (reason) => ({ decision: "deny", reason });
const ask = (reason) => ({ decision: "ask", reason });

// Programs whose arguments are files they read, copy, or load.
const READERS =
  /^(cat|type|more|less|head|tail|bat|cp|copy|mv|move|scp|source|\.|gc|Get-Content|Copy-Item|Move-Item|Select-String|grep|rg|findstr|sed|awk|base64|xxd|strings)$/i;

/** True when `npx <rest>` names a tool that is already in node_modules/.bin. */
function npxIsLocal(rest, cwd) {
  const target = rest.find((w) => !w.startsWith("-"));
  if (!target || typeof cwd !== "string" || /[@\\/:]/.test(target)) return false;
  for (let dir = cwd, depth = 0; depth < 8; depth += 1, dir = dirname(dir)) {
    const bin = join(dir, "node_modules", ".bin", target);
    if (existsSync(bin) || existsSync(`${bin}.cmd`)) return true;
    if (dirname(dir) === dir) break;
  }
  return false;
}

// Programs that delete files, in Bash, PowerShell (with its aliases) and cmd.
const DELETERS = ["rm", "remove-item", "ri", "rmdir", "rd", "del", "erase"];
const isRecursive = (a) => /^-[a-z]*r/i.test(a) || /^\/s$/i.test(a);

/** Forward slashes, lower case, C:/x instead of /c/x, no "./" in front and no "/", "/." or "/*" at the end. */
function plainPath(path) {
  let p = path.replace(/\\/g, "/").toLowerCase().replace(/^\/([a-z])(?=\/|$)/, "$1:");
  p = p.replace(/\/{2,}/g, "/").replace(/^(\.\/+)+(?=.)/, "");
  return p.replace(/(\/(\.|\*|\*\.\*)?)+$/, "");
}

/** Why a recursive delete of this path is refused, or null when it stays on something inside the project. */
function wideDelete(arg, roots) {
  const p = plainPath(arg);
  if (["", ".", "*", "*.*", "$pwd", "${pwd}", "$(pwd)"].includes(p)) return "the whole folder";
  if (p === ".git") return "the history of the project";
  if (/^(~|\$home|\$\{home\}|\$env:(userprofile|home))(\/|$)/.test(p) || /^[a-z]:$/.test(p) || /(^|\/)\.\.(\/|$)/.test(p)) {
    return "files outside the project";
  }
  if (roots.some((root) => root === p || root.startsWith(`${p}/`))) return "the whole project";
  return null;
}

/** True when `git commit` gets -n, alone or grouped (-nm, -anm). The text after -m is not an option. */
function skipsHooks(args) {
  return args.some((a, i) => a === "--no-verify" || (/^-[aeopqsvz]*n/.test(a) && !/^(-[a-z]*[mFCct]|--message|--file)$/.test(args[i - 1] ?? "")));
}

/** Checks one shell command line by its plain words. Returns { decision, reason } or null. */
export function checkCommand(command, cwd) {
  if (typeof command !== "string" || command.trim() === "") return null;
  if (/\b(curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^;&]*\|\s*(sudo\s+)?((ba|z|k)?sh|iex|Invoke-Expression)\b/i.test(command)) {
    return deny("Piping a download into a shell is against the factory rules.");
  }
  const roots = [cwd, process.env.CLAUDE_PROJECT_DIR].filter((d) => typeof d === "string" && d !== "").map(plainPath);
  let question = null;
  for (const part of command.split(/&&|\|\||[;|\n]/)) {
    const w = (part.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((x) => x.replace(/^["']|["']$/g, ""));
    while (w.length > 0 && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]) || w[0] === "sudo" || w[0] === "&")) w.shift();
    if (w.length === 0) continue;
    const program = basename(w[0].replace(/\\/g, "/")).replace(/\.exe$/i, "").toLowerCase();
    const args = w.slice(1);
    let result = null;

    if (READERS.test(program) || args.some((a) => /^[<>]/.test(a))) {
      const hit = args.find((a) => isSecretPath(a.replace(/^[<>@]+/, "")));
      if (hit) return deny(`${hit} names a file that usually holds secrets.`);
    }
    if (program === "git") {
      // The subcommand is the first word that is not an option (or the value of -C / -c).
      const sub = args.find((a, i) => !a.startsWith("-") && !/^-[Cc]$/.test(args[i - 1] ?? ""));
      if (sub === "push") {
        if (args.some((a) => a === "-f" || a.startsWith("--force") || /^\+\S/.test(a))) {
          return deny("A forced push is against the factory rules.");
        }
        if (args.some((a) => /^(.*:)?(refs\/heads\/)?(main|master)$/.test(a))) {
          return deny("Pushing to the default branch is against the factory rules. The person does that.");
        }
        result = ask("A push publishes the work. The person decides when.");
      } else if (sub === "commit" && skipsHooks(args)) {
        return deny("Skipping commit hooks is against the factory rules.");
      } else if (sub === "reset" && args.includes("--hard")) {
        result = ask("git reset --hard discards work that is not committed.");
      } else if (sub === "clean" && args.some((a) => /^-[a-zA-Z]*f/.test(a) || a === "--force")) {
        result = ask("git clean -f deletes files that git does not track.");
      } else if (sub === "add" && args.some((a) => /^-[a-zA-Z]*A/.test(a) || a === "--all" || [".", "*", ":/"].includes(plainPath(a) || "."))) {
        return deny("Stage only the files you changed, by name: git add <file> <file>.");
      }
    } else if (DELETERS.includes(program)) {
      // PowerShell takes lists (a,b), and deletes the content of "*" without -Recurse too.
      const targets = args.filter((a) => !a.startsWith("-") && !/^\/[a-z]$/i.test(a)).flatMap((a) => a.split(","));
      const recursive = args.some(isRecursive);
      for (const target of targets) {
        const what = recursive || /(^|[\\/])\*(\.\*)?$/.test(target) ? wideDelete(target, roots) : null;
        if (what) return deny(`${program} ${target} would delete ${what}.`);
      }
      if (recursive && targets.length === 0) result = ask("This deletes, with everything inside, whatever the pipeline sends.");
    } else if (["npm", "pnpm", "yarn", "bun"].includes(program)) {
      if (args.some((a) => a === "-g" || a === "--global") || args[0] === "global") {
        result = ask("This changes the global installation, not the project.");
      } else if (args[0] === "dlx" || args[0] === "publish") {
        result = ask(`${program} ${args[0]} reaches outside the project.`);
      }
    } else if (program === "npx" && !args.includes("--no-install") && !args.includes("--no") && !npxIsLocal(args, cwd)) {
      result = ask("This npx call can download and run a package that is not in the project. Use npx --no-install for project tools.");
    }
    if (result && question === null) question = result;
  }
  return question;
}

/** Decides on one tool call. Returns { decision, reason } or null. */
export function evaluate(input) {
  const tool = input?.tool_name;
  const ti = input?.tool_input ?? {};
  if (tool === "Bash" || tool === "PowerShell") return checkCommand(ti.command, input?.cwd);
  const path = ti.file_path ?? ti.notebook_path ?? ti.path;
  if (["Read", "Edit", "Write", "MultiEdit", "NotebookEdit"].includes(tool)) {
    if (isSecretPath(path)) {
      return deny(`${basename(String(path))} usually holds secrets. Factory rules forbid reading or writing it.`);
    }
    if (tool !== "Read" && /(^|[\\/])brain[\\/]security\.md$/i.test(String(path ?? ""))) {
      return ask("brain/security.md changes only with the person's approval.");
    }
    return null;
  }
  if ((tool === "Grep" || tool === "Glob") && (isSecretPath(path) || isSecretPath(ti.glob) || (tool === "Glob" && isSecretPath(ti.pattern)))) {
    return deny("The search names a file that usually holds secrets.");
  }
  return null;
}

/** Appends one line per "ask" or "deny" to .apptoria/guard.log of the project. Never throws. */
function record(input, result) {
  try {
    const project = process.env.CLAUDE_PROJECT_DIR || input?.cwd;
    if (typeof project !== "string" || !existsSync(join(project, ".apptoria"))) return;
    const ti = input?.tool_input ?? {};
    const what = String(ti.command ?? ti.file_path ?? ti.notebook_path ?? ti.path ?? ti.pattern ?? "")
      .replace(/\s+/g, " ")
      .slice(0, 160);
    const d = new Date();
    const pad = (n) => String(Math.trunc(Math.abs(n))).padStart(2, "0");
    const off = -d.getTimezoneOffset();
    const stamp =
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
      `${off >= 0 ? "+" : "-"}${pad(off / 60)}:${pad(off % 60)}`;
    appendFileSync(join(project, ".apptoria", "guard.log"), `${stamp} ${result.decision} ${input?.tool_name ?? "?"}: ${what} | ${result.reason}\n`);
  } catch {
    /* a log that cannot be written never blocks the work */
  }
}

function main() {
  let result = null;
  let input;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
    result = evaluate(input);
  } catch {
    return;
  }
  if (!result) return;
  record(input, result);
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: result.decision,
        permissionDecisionReason: `Factory guard: ${result.reason}`,
      },
    }),
  );
}

// Run only when node started this file, not when a test imports it. Real paths,
// without letter case on Windows, so a link or a lower-case drive letter never
// leaves the guard silently switched off.
try {
  const fold = (p) => (process.platform === "win32" ? p.toLowerCase() : p);
  if (process.argv[1] && fold(realpathSync(process.argv[1])) === fold(realpathSync(fileURLToPath(import.meta.url)))) main();
} catch {
  /* stay silent */
}
