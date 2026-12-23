# Installs the ApptorIA skills and their agents.
#   .\install.ps1                       -> %USERPROFILE%\.claude\skills and \agents (every project)
#   .\install.ps1 -Project C:\my\project -> C:\my\project\.claude\skills and \agents (that project only)
param([string]$Project = "")

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
if ($Project -ne "") {
  $root = Join-Path $Project ".claude"
} else {
  $root = Join-Path $env:USERPROFILE ".claude"
}
$target = Join-Path $root "skills"
$agents = Join-Path $root "agents"
New-Item -ItemType Directory -Force -Path $target | Out-Null
Get-ChildItem -Directory (Join-Path $here "skills") | ForEach-Object {
  $dest = Join-Path $target $_.Name
  if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
  Copy-Item -Recurse $_.FullName $dest
  Write-Host "Installed $($_.Name)"
}
# Agents: one file each. Only the factory's own files (apptoria-*.md) are replaced.
New-Item -ItemType Directory -Force -Path $agents | Out-Null
Get-ChildItem -File (Join-Path $here "agents") -Filter "apptoria-*.md" | ForEach-Object {
  Copy-Item -Force $_.FullName (Join-Path $agents $_.Name)
  Write-Host "Installed agent $($_.BaseName)"
}
Write-Host "Done: $target and $agents"
Write-Host "Open a new Claude Code session so the skills and agents are loaded."
