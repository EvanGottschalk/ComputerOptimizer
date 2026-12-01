# The power plans on this computer and which one is active. Read-only.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

$guidPattern = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
$plans = New-Object System.Collections.Generic.List[object]

try {
  foreach ($plan in Get-CimInstance -Namespace 'root\cimv2\power' -ClassName Win32_PowerPlan) {
    if ($plan.InstanceID -match $guidPattern) {
      $plans.Add([pscustomobject]@{ guid = $Matches[0].ToLower(); name = [string]$plan.ElementName; active = [bool]$plan.IsActive })
    }
  }
} catch {
  # Some computers don't expose the power WMI class: fall back to powercfg's list.
  $powercfg = Join-Path $env:SystemRoot 'System32\powercfg.exe'
  foreach ($line in & $powercfg /list) {
    if ($line -match "($guidPattern)\s+\((.+?)\)\s*(\*)?\s*$") {
      $plans.Add([pscustomobject]@{ guid = $Matches[1].ToLower(); name = $Matches[2]; active = [bool]$Matches[3] })
    }
  }
}

ConvertTo-Json -InputObject ([object[]]$plans.ToArray()) -Compress -Depth 2
