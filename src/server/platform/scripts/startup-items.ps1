# Programs that start with Windows: the Run registry keys and the Startup folders, with the
# enabled/disabled flag Task Manager uses (StartupApproved) and each program's publisher.
# Read-only.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

$approvedBase = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved'
$items = New-Object System.Collections.Generic.List[object]
$shell = $null

function Get-Approved([string]$hive, [string]$sub, [string]$name) {
  $path = "${hive}:\$approvedBase\$sub"
  if (-not (Test-Path -LiteralPath $path)) { return $null }
  $value = (Get-Item -LiteralPath $path).GetValue($name)
  if ($value -is [byte[]] -and $value.Length -gt 0) { return $value }
  return $null
}

# The program a command line starts: "C:\x\app.exe" --flag  or  C:\x\app.exe /flag
function Get-ProgramPath([string]$command) {
  $c = [Environment]::ExpandEnvironmentVariables($command.Trim())
  if ($c.StartsWith('"')) {
    $end = $c.IndexOf('"', 1)
    if ($end -gt 1) { return $c.Substring(1, $end - 1) }
  }
  $m = [regex]::Match($c, '^(.+?\.(exe|cmd|bat|lnk))(\s|$)', 'IgnoreCase')
  if ($m.Success) { return $m.Groups[1].Value }
  return $c.Split(' ')[0]
}

function Get-Publisher([string]$program) {
  try {
    if ($program -like '*.lnk') {
      if (-not $script:shell) { $script:shell = New-Object -ComObject WScript.Shell }
      $program = $script:shell.CreateShortcut($program).TargetPath
    }
    if ($program -and (Test-Path -LiteralPath $program -PathType Leaf)) {
      return [string](Get-Item -LiteralPath $program).VersionInfo.CompanyName
    }
  } catch { }
  return ''
}

function Add-Item([string]$name, [string]$command, [string]$source, [string]$location, [string]$scope, [string]$hive, [string]$sub) {
  $approved = Get-Approved $hive $sub $name
  $items.Add([pscustomobject]@{
    name           = $name
    command        = $command
    source         = $source
    location       = $location
    scope          = $scope
    approvedKey    = $sub
    approvedByte   = $(if ($approved) { [int]$approved[0] } else { $null })
    approvedBase64 = $(if ($approved) { [Convert]::ToBase64String($approved) } else { $null })
    publisher      = Get-Publisher (Get-ProgramPath $command)
  })
}

$runKeys = @(
  @{ hive = 'HKCU'; key = 'Software\Microsoft\Windows\CurrentVersion\Run'; approved = 'Run'; scope = 'user' },
  @{ hive = 'HKLM'; key = 'SOFTWARE\Microsoft\Windows\CurrentVersion\Run'; approved = 'Run'; scope = 'machine' },
  @{ hive = 'HKLM'; key = 'SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'; approved = 'Run32'; scope = 'machine' }
)

foreach ($run in $runKeys) {
  $path = "$($run.hive):\$($run.key)"
  if (-not (Test-Path -LiteralPath $path)) { continue }
  $key = Get-Item -LiteralPath $path
  foreach ($name in $key.GetValueNames()) {
    if ($name -eq '') { continue }
    Add-Item $name ([string]$key.GetValue($name)) 'registry' "$($run.hive)\$($run.key)" $run.scope $run.hive $run.approved
  }
}

$folders = @(
  @{ path = [Environment]::GetFolderPath('Startup'); hive = 'HKCU'; scope = 'user' },
  @{ path = [Environment]::GetFolderPath('CommonStartup'); hive = 'HKLM'; scope = 'machine' }
)

foreach ($folder in $folders) {
  if (-not $folder.path -or -not (Test-Path -LiteralPath $folder.path)) { continue }
  foreach ($file in Get-ChildItem -LiteralPath $folder.path -File -Force) {
    if ($file.Name -ieq 'desktop.ini') { continue }
    Add-Item $file.Name $file.FullName 'folder' $folder.path $folder.scope $folder.hive 'StartupFolder'
  }
}

ConvertTo-Json -InputObject ([object[]]$items.ToArray()) -Compress -Depth 3
