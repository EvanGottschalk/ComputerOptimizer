# Programs that start with Windows: the Run registry keys and the Startup folders, with the
# enabled/disabled flag Task Manager uses (StartupApproved). Read-only.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

$approvedBase = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved'
$items = New-Object System.Collections.Generic.List[object]

function Get-ApprovedByte([string]$hive, [string]$sub, [string]$name) {
  $path = "${hive}:\$approvedBase\$sub"
  if (-not (Test-Path -LiteralPath $path)) { return $null }
  $value = (Get-Item -LiteralPath $path).GetValue($name)
  if ($value -is [byte[]] -and $value.Length -gt 0) { return [int]$value[0] }
  return $null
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
    $items.Add([pscustomobject]@{
      name         = $name
      command      = [string]$key.GetValue($name)
      source       = 'registry'
      location     = "$($run.hive)\$($run.key)"
      scope        = $run.scope
      approvedByte = Get-ApprovedByte $run.hive $run.approved $name
    })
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
    $items.Add([pscustomobject]@{
      name         = $file.Name
      command      = $file.FullName
      source       = 'folder'
      location     = $folder.path
      scope        = $folder.scope
      approvedByte = Get-ApprovedByte $folder.hive 'StartupFolder' $file.Name
    })
  }
}

ConvertTo-Json -InputObject ([object[]]$items.ToArray()) -Compress -Depth 3
