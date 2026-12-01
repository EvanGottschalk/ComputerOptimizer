# The user's real folder locations (they may be moved, e.g. Documents on another drive). Read-only.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Get-Special([string]$name) { [Environment]::GetFolderPath($name) }

# Downloads has no SpecialFolder value; read it from the user's shell folder settings.
$downloads = $null
try {
  $shellFolders = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders'
  $downloads = $shellFolders.'{374DE290-123F-4565-9164-39C4925E467B}'
} catch { }
if (-not $downloads) { $downloads = Join-Path (Get-Special 'UserProfile') 'Downloads' }

$folders = [pscustomobject]@{
  profile         = Get-Special 'UserProfile'
  desktop         = Get-Special 'DesktopDirectory'
  documents       = Get-Special 'MyDocuments'
  downloads       = [string]$downloads
  pictures        = Get-Special 'MyPictures'
  videos          = Get-Special 'MyVideos'
  music           = Get-Special 'MyMusic'
  localAppData    = Get-Special 'LocalApplicationData'
  roamingAppData  = Get-Special 'ApplicationData'
  temp            = [IO.Path]::GetTempPath().TrimEnd('\')
  startup         = Get-Special 'Startup'
  commonStartup   = Get-Special 'CommonStartup'
  windows         = Get-Special 'Windows'
  programFiles    = Get-Special 'ProgramFiles'
  programFilesX86 = Get-Special 'ProgramFilesX86'
  programData     = Get-Special 'CommonApplicationData'
}
ConvertTo-Json -InputObject $folders -Compress -Depth 2
