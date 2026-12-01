# Lists fixed (local) drives with their size and free space. Read-only.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

$systemDrive = $env:SystemDrive
$drives = @(
  Get-CimInstance -ClassName Win32_LogicalDisk -Filter 'DriveType = 3' |
    Where-Object { $null -ne $_.Size } |
    ForEach-Object {
      [pscustomobject]@{
        mount      = [string]$_.DeviceID
        label      = [string]$_.VolumeName
        fileSystem = [string]$_.FileSystem
        totalBytes = [double]$_.Size
        freeBytes  = [double]$_.FreeSpace
        isSystem   = ($_.DeviceID -eq $systemDrive)
      }
    }
)
ConvertTo-Json -InputObject $drives -Compress -Depth 3
