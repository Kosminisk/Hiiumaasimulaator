# Tests a path containing both õ and a space, not a different Windows account.
param(
    [Parameter(Mandatory)][ValidateSet('WebView', 'ForcedFallback')][string]$Mode,
    [string]$LauncherPath
)

$ErrorActionPreference = 'Stop'
if (-not $IsWindows -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Only run on a disposable GitHub-hosted Windows runner.'
}

$root = Split-Path $PSScriptRoot
$report = Join-Path $env:RUNNER_TEMP 'hiiumaa-windows-qa-report'
New-Item -ItemType Directory -Path $report | Out-Null
$qa = Join-Path $env:RUNNER_TEMP ('Hiiumaa õ QA ' + [guid]::NewGuid().ToString('N'))
$local = Join-Path $qa 'Local AppData'
New-Item -ItemType Directory -Path $local | Out-Null
$exe = Join-Path $qa 'Hiiumaa.exe'
if ($Mode -eq 'ForcedFallback' -and -not $LauncherPath) { throw 'A temporary fallback fixture is required.' }
if (-not $LauncherPath) { $LauncherPath = Join-Path $root 'Hiiumaa.exe' }
Copy-Item -LiteralPath $LauncherPath -Destination $exe
$game = Join-Path $local 'HiiumaaSimulator\Hiiumaa.html'
$profile = Join-Path $local 'HiiumaaSimulator\WebView'
$filter = "Name='msedge.exe' OR Name='chrome.exe' OR Name='firefox.exe' OR Name='brave.exe' OR Name='opera.exe' OR Name='vivaldi.exe' OR Name='msedgewebview2.exe'"

function Contains-Path([string]$Command, [string]$Path) {
    if (-not $Command) { return $false }
    $decoded = [uri]::UnescapeDataString($Command).Replace('/', '\')
    return $decoded.IndexOf($Path, [StringComparison]::OrdinalIgnoreCase) -ge 0
}

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class HiiumaaQaWin32 {
    [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hwnd);
}
'@

function Save-Screen {
    try {
        Add-Type -AssemblyName System.Windows.Forms, System.Drawing
        $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $image = [System.Drawing.Bitmap]::new($area.Width, $area.Height)
        try {
            $graphics = [System.Drawing.Graphics]::FromImage($image)
            try {
                $graphics.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
                $image.Save((Join-Path $report 'window.png'))
            } finally { $graphics.Dispose() }
        } finally { $image.Dispose() }
    } catch { Write-Warning "Screenshot unavailable: $_" }
}

$start = [System.Diagnostics.ProcessStartInfo]::new($exe)
$start.UseShellExecute = $false
$start.WorkingDirectory = $qa
# Zig 0.13 uses LOCALAPPDATA, which we scope only to this child process.
$start.Environment['LOCALAPPDATA'] = $local
$start.Environment.Remove('WEBVIEW2_USER_DATA_FOLDER') | Out-Null
$start.Environment.Remove('WEBVIEW2_BROWSER_EXECUTABLE_FOLDER') | Out-Null

$checkout = git -C $root rev-parse --verify HEAD
if ($LASTEXITCODE -ne 0 -or $checkout -notmatch '^[0-9a-f]{40}
    mode = $Mode
    case = 'Unicode and space in EXE and local data paths; not an account-name test'
    browser = $null
    defaultHtmlHandler = $null
    mainWindow = $null
    exitedBeforeClose = $false
    webview = $false
    launcherDpi = $null
    expectedVersion = $null
    fileVersion = $null
    productVersion = $null
    executableSha256 = $null
    expectedHtmlSha256 = $null
    observedHtmlSha256 = $null
    extractedHtmlMatches = $false
    fixtureLoaderObserved = $false
    exitCode = $null
    passed = $false
    outcome = 'not completed'
}

$choice = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.html\UserChoice' -ErrorAction SilentlyContinue
if ($choice.ProgId) { $result.defaultHtmlHandler = $choice.ProgId }
else {
    $assoc = Get-Item -LiteralPath 'Registry::HKEY_CLASSES_ROOT\.html' -ErrorAction SilentlyContinue
    if ($assoc) { $result.defaultHtmlHandler = $assoc.GetValue('') }
}
$proc = [System.Diagnostics.Process]::Start($start)
try {
    $timer = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        $proc.Refresh()
        $candidates = Get-CimInstance Win32_Process -Filter $filter
        foreach ($candidate in $candidates) {
            if ($candidate.Name -eq 'msedgewebview2.exe' -and (Contains-Path $candidate.CommandLine $profile)) {
                $result.webview = $true
            } elseif ($candidate.Name -ne 'msedgewebview2.exe' -and (Contains-Path $candidate.CommandLine $game)) {
                $result.browser = $candidate.Name
            }
        }
        if ($Mode -eq 'WebView' -and $result.webview -and $proc.MainWindowTitle -eq 'Hiiumaa simulaator') { break }
        if ($Mode -eq 'ForcedFallback' -and $proc.HasExited -and $result.browser) { break }
        Start-Sleep -Milliseconds 250
    } while ($timer.Elapsed.TotalSeconds -lt 55)

    $result.exitedBeforeClose = $proc.HasExited
    $result.mainWindow = $proc.MainWindowTitle
    if ($proc.HasExited) { $result.exitCode = $proc.ExitCode }
    $result.expectedHtmlSha256 = (Get-FileHash -LiteralPath (Join-Path $root 'Hiiumaa.html') -Algorithm SHA256).Hash
    $extracted = Test-Path -LiteralPath $game
    if ($extracted) {
        $result.observedHtmlSha256 = (Get-FileHash -LiteralPath $game -Algorithm SHA256).Hash
    }
    $result.extractedHtmlMatches = $extracted -and ($result.observedHtmlSha256 -eq $result.expectedHtmlSha256)
    if (-not $result.extractedHtmlMatches) { throw 'Launcher did not write the exact game to the private Unicode path.' }

    if ($Mode -eq 'WebView') {
        if ($proc.HasExited -or -not $result.webview -or $proc.MainWindowTitle -ne 'Hiiumaa simulaator') {
            throw 'Did not observe the native game window and a WebView2 process using the private profile.'
        }
        $resource = Get-Content -Raw -LiteralPath (Join-Path $root 'launcher-version.rc')
        $expected = [regex]::Match($resource, '(?m)^#define[ \t]+HIU_VERSION_TEXT[ \t]+"(\d+\.\d+\.\d+)"')
        if (-not $expected.Success) { throw 'Launcher source does not declare HIU_VERSION_TEXT.' }
        $version = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
        $result.expectedVersion = $expected.Groups[1].Value
        $result.fileVersion = $version.FileVersion
        $result.productVersion = $version.ProductVersion
        $result.executableSha256 = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
        if ($result.fileVersion -cne $result.expectedVersion -or $result.productVersion -cne $result.expectedVersion) {
            throw "Launcher file/product version did not match $($result.expectedVersion): $($result.fileVersion) / $($result.productVersion)."
        }
        $result.launcherDpi = [HiiumaaQaWin32]::GetDpiForWindow($proc.MainWindowHandle)
        if (-not $result.launcherDpi) { throw 'Could not read the actual DPI of the launcher window.' }
        Save-Screen
        if (-not $proc.CloseMainWindow() -or -not $proc.WaitForExit(15000)) { throw 'Game window did not close cleanly.' }
    } else {
        Save-Screen
        $loader = Join-Path $local 'HiiumaaSimulator/WebView2Loader.dll'
        $result.fixtureLoaderObserved = (Test-Path -LiteralPath $loader) -and (
            [IO.File]::ReadAllText($loader) -ceq 'Hiiumaa QA: deliberately unloadable WebView2 loader'
        )
        if (-not $result.fixtureLoaderObserved) { throw 'Launcher did not extract the deliberately unloadable loader.' }
        if ($result.webview) {
            $result.outcome = 'untested: forced loader-failure precondition was not met'
            throw 'WebView2 still started. This run cannot evaluate the browser fallback.'
        }
        if (-not $proc.HasExited -or -not $result.browser) {
            $result.outcome = 'browser handoff unconfirmed after forced loader failure'
            throw 'Need clean launcher exit and a browser command containing the exact game path.'
        }
    }

    $result.exitCode = $proc.ExitCode
    if ($result.exitCode) { throw "Nonzero launcher exit code: $($result.exitCode)" }
    $result.passed = $true
    $result.outcome = 'passed'
} catch {
    Write-Output "::error title=Launcher smoke observation::Mode=$Mode; outcome=$($result.outcome); exited=$($result.exitedBeforeClose); exit=$($result.exitCode); WebView=$($result.webview); matching browser=$($result.browser); default HTML handler=$($result.defaultHtmlHandler); window=$($result.mainWindow); checkout=$($result.checkoutSha); expected HTML SHA-256=$($result.expectedHtmlSha256); observed HTML SHA-256=$($result.observedHtmlSha256); exact HTML=$($result.extractedHtmlMatches); fixture loader=$($result.fixtureLoaderObserved)"
    throw
} finally {
    $result | ConvertTo-Json | Tee-Object -FilePath (Join-Path $report 'launcher.json')
    if ($env:GITHUB_STEP_SUMMARY) {
        Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY -Value "Launcher ${Mode}: outcome=$($result.outcome), checkout=$($result.checkoutSha), expected HTML SHA-256=$($result.expectedHtmlSha256), observed HTML SHA-256=$($result.observedHtmlSha256), window DPI=$($result.launcherDpi), matching browser=$($result.browser), WebView=$($result.webview)."
    }
    if (-not $proc.HasExited) { $proc.Kill() }
    $proc.Dispose()
}
) { throw 'Could not verify the actual Git checkout SHA.' }

$result = [ordered]@{
    checkoutSha = $checkout
    mode = $Mode
    case = 'Unicode and space in EXE and local data paths; not an account-name test'
    browser = $null
    defaultHtmlHandler = $null
    mainWindow = $null
    exitedBeforeClose = $false
    webview = $false
    launcherDpi = $null
    expectedVersion = $null
    fileVersion = $null
    productVersion = $null
    executableSha256 = $null
    extractedHtmlMatches = $false
    fixtureLoaderObserved = $false
    exitCode = $null
    passed = $false
    outcome = 'not completed'
}

$choice = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.html\UserChoice' -ErrorAction SilentlyContinue
if ($choice.ProgId) { $result.defaultHtmlHandler = $choice.ProgId }
else {
    $assoc = Get-Item -LiteralPath 'Registry::HKEY_CLASSES_ROOT\.html' -ErrorAction SilentlyContinue
    if ($assoc) { $result.defaultHtmlHandler = $assoc.GetValue('') }
}
$proc = [System.Diagnostics.Process]::Start($start)
try {
    $timer = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        $proc.Refresh()
        $candidates = Get-CimInstance Win32_Process -Filter $filter
        foreach ($candidate in $candidates) {
            if ($candidate.Name -eq 'msedgewebview2.exe' -and (Contains-Path $candidate.CommandLine $profile)) {
                $result.webview = $true
            } elseif ($candidate.Name -ne 'msedgewebview2.exe' -and (Contains-Path $candidate.CommandLine $game)) {
                $result.browser = $candidate.Name
            }
        }
        if ($Mode -eq 'WebView' -and $result.webview -and $proc.MainWindowTitle -eq 'Hiiumaa simulaator') { break }
        if ($Mode -eq 'ForcedFallback' -and $proc.HasExited -and $result.browser) { break }
        Start-Sleep -Milliseconds 250
    } while ($timer.Elapsed.TotalSeconds -lt 55)

    $result.exitedBeforeClose = $proc.HasExited
    $result.mainWindow = $proc.MainWindowTitle
    if ($proc.HasExited) { $result.exitCode = $proc.ExitCode }
    $result.expectedHtmlSha256 = (Get-FileHash -LiteralPath (Join-Path $root 'Hiiumaa.html') -Algorithm SHA256).Hash
    $extracted = Test-Path -LiteralPath $game
    if ($extracted) {
        $result.observedHtmlSha256 = (Get-FileHash -LiteralPath $game -Algorithm SHA256).Hash
    }
    $result.extractedHtmlMatches = $extracted -and ($result.observedHtmlSha256 -eq $result.expectedHtmlSha256)
    if (-not $result.extractedHtmlMatches) { throw 'Launcher did not write the exact game to the private Unicode path.' }

    if ($Mode -eq 'WebView') {
        if ($proc.HasExited -or -not $result.webview -or $proc.MainWindowTitle -ne 'Hiiumaa simulaator') {
            throw 'Did not observe the native game window and a WebView2 process using the private profile.'
        }
        $resource = Get-Content -Raw -LiteralPath (Join-Path $root 'launcher-version.rc')
        $expected = [regex]::Match($resource, '(?m)^#define[ \t]+HIU_VERSION_TEXT[ \t]+"(\d+\.\d+\.\d+)"')
        if (-not $expected.Success) { throw 'Launcher source does not declare HIU_VERSION_TEXT.' }
        $version = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
        $result.expectedVersion = $expected.Groups[1].Value
        $result.fileVersion = $version.FileVersion
        $result.productVersion = $version.ProductVersion
        $result.executableSha256 = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
        if ($result.fileVersion -cne $result.expectedVersion -or $result.productVersion -cne $result.expectedVersion) {
            throw "Launcher file/product version did not match $($result.expectedVersion): $($result.fileVersion) / $($result.productVersion)."
        }
        $result.launcherDpi = [HiiumaaQaWin32]::GetDpiForWindow($proc.MainWindowHandle)
        if (-not $result.launcherDpi) { throw 'Could not read the actual DPI of the launcher window.' }
        Save-Screen
        if (-not $proc.CloseMainWindow() -or -not $proc.WaitForExit(15000)) { throw 'Game window did not close cleanly.' }
    } else {
        Save-Screen
        $loader = Join-Path $local 'HiiumaaSimulator/WebView2Loader.dll'
        $result.fixtureLoaderObserved = (Test-Path -LiteralPath $loader) -and (
            [IO.File]::ReadAllText($loader) -ceq 'Hiiumaa QA: deliberately unloadable WebView2 loader'
        )
        if (-not $result.fixtureLoaderObserved) { throw 'Launcher did not extract the deliberately unloadable loader.' }
        if ($result.webview) {
            $result.outcome = 'untested: forced loader-failure precondition was not met'
            throw 'WebView2 still started. This run cannot evaluate the browser fallback.'
        }
        if (-not $proc.HasExited -or -not $result.browser) {
            $result.outcome = 'browser handoff unconfirmed after forced loader failure'
            throw 'Need clean launcher exit and a browser command containing the exact game path.'
        }
    }

    $result.exitCode = $proc.ExitCode
    if ($result.exitCode) { throw "Nonzero launcher exit code: $($result.exitCode)" }
    $result.passed = $true
    $result.outcome = 'passed'
} catch {
    Write-Output "::error title=Launcher smoke observation::Mode=$Mode; outcome=$($result.outcome); exited=$($result.exitedBeforeClose); exit=$($result.exitCode); WebView=$($result.webview); matching browser=$($result.browser); default HTML handler=$($result.defaultHtmlHandler); window=$($result.mainWindow); exact HTML=$($result.extractedHtmlMatches); fixture loader=$($result.fixtureLoaderObserved)"
    throw
} finally {
    $result | ConvertTo-Json | Tee-Object -FilePath (Join-Path $report 'launcher.json')
    if ($env:GITHUB_STEP_SUMMARY) {
        Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY -Value "Launcher ${Mode}: outcome=$($result.outcome), window DPI=$($result.launcherDpi), matching browser=$($result.browser), WebView=$($result.webview)."
    }
    if (-not $proc.HasExited) { $proc.Kill() }
    $proc.Dispose()
}
