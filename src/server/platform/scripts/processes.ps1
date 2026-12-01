# Running processes with CPU time and memory, plus this user's session id. Read-only.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

$session = (Get-Process -Id $PID).SessionId
$list = New-Object System.Collections.Generic.List[object]
foreach ($p in Get-Process) {
  $list.Add([pscustomobject]@{
    pid         = [int]$p.Id
    name        = [string]$p.ProcessName
    # Total processor time so far (empty when Windows won't say, e.g. system processes).
    cpuSeconds  = $(if ($null -ne $p.CPU) { [double]$p.CPU } else { $null })
    memoryBytes = [double]$p.WorkingSet64
    session     = [int]$p.SessionId
  })
}
ConvertTo-Json -InputObject ([pscustomobject]@{ session = [int]$session; processes = [object[]]$list.ToArray() }) -Compress -Depth 3
