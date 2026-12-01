# Total size and item count of the Recycle Bin on all drives. Read-only (no emptying in V1).
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class CoRecycleBinInfo {
  [StructLayout(LayoutKind.Sequential)]
  public struct SHQUERYRBINFO { public int cbSize; public long i64Size; public long i64NumItems; }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
  public static extern int SHQueryRecycleBin(string pszRootPath, ref SHQUERYRBINFO pSHQueryRBInfo);
}
'@

$info = New-Object CoRecycleBinInfo+SHQUERYRBINFO
$info.cbSize = [Runtime.InteropServices.Marshal]::SizeOf($info)
$hr = [CoRecycleBinInfo]::SHQueryRecycleBin($null, [ref]$info)
if ($hr -ne 0) { throw ('SHQueryRecycleBin failed: 0x{0:X8}' -f $hr) }

ConvertTo-Json -InputObject ([pscustomobject]@{ bytes = [double]$info.i64Size; items = [double]$info.i64NumItems }) -Compress
