# Sets (or removes) one startup app's enabled/disabled flag for THE CURRENT USER ONLY — the
# same flag Task Manager's Startup tab uses. The program and its Run entry are not touched.
#
# Arguments arrive base64-encoded so a name like "-Force" can never be read as a parameter.
#   -KeyB64    Run | Run32 | StartupFolder   (anything else is refused)
#   -NameB64   the value name (the startup item's name)
#   -ValueB64  the new flag bytes; empty = remove the flag (back to "no flag" = enabled)
param(
  [Parameter(Mandatory = $true)][string]$KeyB64,
  [Parameter(Mandatory = $true)][string]$NameB64,
  [string]$ValueB64 = ''
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

function From-B64([string]$s) { [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s)) }

$key = From-B64 $KeyB64
$name = From-B64 $NameB64
if (@('Run', 'Run32', 'StartupFolder') -notcontains $key) { throw "Refused: unknown key" }
if ($name -eq '') { throw "Refused: empty name" }

$path = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\$key"
if (-not (Test-Path -LiteralPath $path)) { New-Item -Path $path -Force | Out-Null }

if ($ValueB64 -eq '') {
  Remove-ItemProperty -LiteralPath $path -Name $name -ErrorAction SilentlyContinue
} else {
  $bytes = [Convert]::FromBase64String($ValueB64)
  if ($bytes.Length -ne 12) { throw "Refused: flag must be 12 bytes" }
  New-ItemProperty -LiteralPath $path -Name $name -PropertyType Binary -Value $bytes -Force | Out-Null
}

ConvertTo-Json -InputObject ([pscustomobject]@{ ok = $true }) -Compress
