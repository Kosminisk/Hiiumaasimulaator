# Run on interactive Windows with WebView2 installed.
param([Parameter(Mandatory=$true)][string]$Exe)
$ErrorActionPreference = 'Stop'
$Exe = (Resolve-Path $Exe).Path
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class LauncherStateSmoke {
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct MonitorInfo { public int Size; public Rect Monitor, Work; public uint Flags; }
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtrW(IntPtr hwnd, int index);
  [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeoutW(IntPtr hwnd, uint msg, UIntPtr w, IntPtr l, uint flags, uint ms, out UIntPtr result);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect rect);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
  [DllImport("user32.dll", EntryPoint="GetMonitorInfoW")] public static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr window);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr window);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr window, int command);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
}
'@
function Await([string]$Condition, [scriptblock]$Ready) {
    $end = [DateTime]::UtcNow.AddSeconds(12)
    do {
        if (& $Ready) { return }
        Start-Sleep -Milliseconds 100
    } while ([DateTime]::UtcNow -lt $end)
    throw "Timeout: $Condition"
}
function Exit-Fullscreen([IntPtr]$Handle) {
    $screen = New-Object LauncherStateSmoke+MonitorInfo
    $screen.Size = 40
    if (![LauncherStateSmoke]::GetMonitorInfo([LauncherStateSmoke]::MonitorFromWindow($Handle,2),[ref]$screen)) { throw 'Missing monitor' }
    Await 'borderless game fills the monitor' {
        $r = Get-WindowRect $Handle
        $r.Left -eq $screen.Monitor.Left -and $r.Top -eq $screen.Monitor.Top -and
            $r.Right -eq $screen.Monitor.Right -and $r.Bottom -eq $screen.Monitor.Bottom
    }
    $result = [UIntPtr]::Zero
    if (![LauncherStateSmoke]::SendMessageTimeoutW($Handle,0x8002,[UIntPtr]::Zero,[IntPtr]::Zero,2,12000,[ref]$result)) { throw 'Cannot toggle fullscreen' }
    Await 'restored window frame' {
        $r = Get-WindowRect $Handle
        $r.Left -ne $screen.Monitor.Left -or $r.Top -ne $screen.Monitor.Top -or
            $r.Right -ne $screen.Monitor.Right -or $r.Bottom -ne $screen.Monitor.Bottom
    }
}
function Get-WindowRect([IntPtr]$Handle) {
    $rect = New-Object LauncherStateSmoke+Rect
    if (![LauncherStateSmoke]::GetWindowRect($Handle,[ref]$rect)) { throw "Cannot read game window rectangle" }
    return $rect
}
function Require-NativeWindow($Process) {
    Await 'native launcher window' { $Process.Refresh(); !$Process.HasExited -and $Process.MainWindowHandle -ne [IntPtr]::Zero }
    return $Process.MainWindowHandle
}
function Close-Game($Process) {
    if (!$Process.CloseMainWindow() -or !$Process.WaitForExit(12000)) { throw "Game window did not close" }
}
$root = Join-Path ([System.IO.Path]::GetTempPath()) ('Hiiumaa-state-smoke-' + [Guid]::NewGuid())
$old = $env:LOCALAPPDATA
$first = $second = $third = $fourth = $null
$dpi = [LauncherStateSmoke]::SetThreadDpiAwarenessContext([IntPtr](-4))
try {
    New-Item -ItemType Directory -Path $root | Out-Null
    $env:LOCALAPPDATA = $root
    $gameDir = Join-Path $root 'HiiumaaSimulator'
    $html = Join-Path $gameDir 'Hiiumaa.html'
    $settings = Join-Path $gameDir 'window.json'

    $first = Start-Process -FilePath $Exe -PassThru
    $hwnd = Require-NativeWindow $first
    Await 'unpacked HTML' { Test-Path -LiteralPath $html }
    Await 'WebView2 process for the isolated game profile' {
        @(Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" |
            Where-Object { $_.CommandLine -like "*$gameDir\WebView*" }).Count -gt 0
    }
    $contentHash = (Get-FileHash -LiteralPath $html).Hash
    [System.IO.File]::SetLastWriteTimeUtc($html,[DateTime]::UtcNow.AddDays(-2))
    $stamp = [System.IO.File]::GetLastWriteTimeUtc($html)

    [void][LauncherStateSmoke]::ShowWindowAsync($hwnd,6)
    Await 'window minimized' { [LauncherStateSmoke]::IsIconic($hwnd) }
    $second = Start-Process -FilePath $Exe -PassThru
    if (!$second.WaitForExit(12000) -or $second.ExitCode -ne 0) { throw 'Duplicate launcher did not hand off and exit' }
    Await 'original window restored' { ![LauncherStateSmoke]::IsIconic($hwnd) }
    $first.Refresh()
    if ($first.HasExited -or $first.MainWindowHandle -ne $hwnd) { throw 'Second launch replaced the original native window' }
    if ([System.IO.File]::GetLastWriteTimeUtc($html) -ne $stamp) { throw 'Second launch rewrote unchanged HTML' }
    if ([LauncherStateSmoke]::GetForegroundWindow() -ne $hwnd) { Write-Host 'Foreground not granted by Windows on this desktop; minimized-window restoration passed.' }

    Exit-Fullscreen $hwnd
    Await 'initial maximized placement restored' { [LauncherStateSmoke]::IsZoomed($hwnd) }
    [void][LauncherStateSmoke]::ShowWindowAsync($hwnd,9)
    Await 'normal game window' { ![LauncherStateSmoke]::IsZoomed($hwnd) -and ![LauncherStateSmoke]::IsIconic($hwnd) }
    $monitor = New-Object LauncherStateSmoke+MonitorInfo
    $monitor.Size = 40
    if (![LauncherStateSmoke]::GetMonitorInfo([LauncherStateSmoke]::MonitorFromWindow($hwnd,2),[ref]$monitor)) { throw 'Cannot read desktop work area' }
    $width = [Math]::Min(800,$monitor.Work.Right - $monitor.Work.Left - 80)
    $height = [Math]::Min(550,$monitor.Work.Bottom - $monitor.Work.Top - 80)
    if ($width -lt 320 -or $height -lt 240) { throw 'Desktop too small for the normal window bounds test' }
    if (![LauncherStateSmoke]::SetWindowPos($hwnd,[IntPtr]::Zero,($monitor.Work.Left+40),($monitor.Work.Top+40),$width,$height,0x14)) { throw 'Could not position game window' }
    Await 'game window moved' { (Get-WindowRect $hwnd).Left -eq $monitor.Work.Left+40 }
    $expected = Get-WindowRect $hwnd
    $style = [LauncherStateSmoke]::GetWindowLongPtrW($hwnd,-16).ToInt64().ToString("X")
    $coords = "$($expected.Left),$($expected.Top),$($expected.Right),$($expected.Bottom)"
    Close-Game $first
    if (!(Test-Path -LiteralPath $settings)) { throw "Closing did not save placement (style $style, rect $coords, exit $($first.ExitCode))" }

    $third = Start-Process -FilePath $Exe -PassThru
    $restored = Require-NativeWindow $third
    Exit-Fullscreen $restored
    Await 'saved bounds restored' {
        $actual = Get-WindowRect $restored
        ![LauncherStateSmoke]::IsZoomed($restored) -and
            $actual.Left -eq $expected.Left -and $actual.Top -eq $expected.Top -and
            $actual.Right -eq $expected.Right -and $actual.Bottom -eq $expected.Bottom
    }
    if ([System.IO.File]::GetLastWriteTimeUtc($html) -ne $stamp -or (Get-FileHash -LiteralPath $html).Hash -ne $contentHash) {
        throw 'A normal relaunch modified the unchanged HTML'
    }
    Close-Game $third

    [System.IO.File]::WriteAllText($settings,'{broken settings')
    [System.IO.File]::WriteAllText($html,'sentinel')
    $fourth = Start-Process -FilePath $Exe -PassThru
    $fallback = Require-NativeWindow $fourth
    Exit-Fullscreen $fallback
    Await 'safe maximized default after corrupt placement' { [LauncherStateSmoke]::IsZoomed($fallback) }
    if ((Get-FileHash -LiteralPath $html).Hash -ne $contentHash) { throw 'Changed HTML was not restored from the executable' }
    Close-Game $fourth
    Write-Host 'PASS: second native launch, unchanged HTML mtime, normal bounds restoration, corrupt placement recovery, changed HTML repair'
} finally {
    $env:LOCALAPPDATA = $old
    if ($dpi -ne [IntPtr]::Zero) { [void][LauncherStateSmoke]::SetThreadDpiAwarenessContext($dpi) }
    foreach ($process in @($first,$second,$third,$fourth)) {
        if ($process -and !$process.HasExited) { Stop-Process -Id $process.Id -ErrorAction SilentlyContinue }
    }
    Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
}
