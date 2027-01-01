# Only for a clean hosted Windows runner. Exercise the exact public download.
$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Requires a clean GitHub runner' }
$dir = Join-Path $env:LOCALAPPDATA HiiumaaLauncher
if (Test-Path $dir) { throw 'Unexpected previous installation' }
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class UpdateUI {
    [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr parent, int id);
    [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr button);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr button, uint msg, IntPtr a, IntPtr b);
}
'@
function Wait-Button($process, $number) {
    for ($i=0; $i -lt 240; $i++) {
        $process.Refresh()
        if ($process.HasExited) { throw "Launcher exited unexpectedly ($($process.ExitCode))" }
        $button = [UpdateUI]::GetDlgItem($process.MainWindowHandle, $number)
        if ($button -ne [IntPtr]::Zero -and [UpdateUI]::IsWindowEnabled($button)) { return $button }
        Start-Sleep -Milliseconds 500
    }
    throw "Button $number not enabled"
}
$launcher = Join-Path $PWD HiiumaaLauncher.exe
$process = Start-Process $launcher -PassThru
try {
    $button = Wait-Button $process 102
    if (![UpdateUI]::PostMessage($button, 245, [IntPtr]::Zero, [IntPtr]::Zero)) { throw 'Cannot click download' }
    $null = Wait-Button $process 101
    $exe = Join-Path $dir Hiiumaa.exe
    $hash = (Get-FileHash $exe -Algorithm SHA256).Hash
    if (!(Select-String -Path SHA256SUMS.txt -Pattern "^$hash  Hiiumaa\.exe$" -Quiet)) { throw 'Wrong game hash' }
    Write-Host "Download verified: $hash"
} finally {
    if (!$process.HasExited) { $process.Kill(); $process.WaitForExit() }
}
