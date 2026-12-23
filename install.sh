#!/usr/bin/env sh
# Installs the ApptorIA skills and their agents.
#   ./install.sh                 -> ~/.claude/skills and ~/.claude/agents (every project)
#   ./install.sh /path/to/project -> /path/to/project/.claude/skills and /agents (that project only)
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
if [ "$#" -ge 1 ]; then
  root="$1/.claude"
else
  root="$HOME/.claude"
fi
target="$root/skills"
agents="$root/agents"
mkdir -p "$target"
for skill in "$here"/skills/*/; do
  name="$(basename "$skill")"
  rm -rf "${target:?}/$name"
  cp -R "$skill" "$target/$name"
  echo "Installed $name"
done
# Agents: one file each. Only the factory's own files (apptoria-*.md) are replaced.
mkdir -p "$agents"
for agent in "$here"/agents/apptoria-*.md; do
  cp "$agent" "$agents/$(basename "$agent")"
  echo "Installed agent $(basename "$agent" .md)"
done
echo "Done: $target and $agents"
echo "Open a new Claude Code session so the skills and agents are loaded."
