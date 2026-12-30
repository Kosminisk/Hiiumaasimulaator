# Silent lifecycle smoke on a disposable account, not the normal interactive wizard.
$ErrorActionPreference = 'Stop'
if (-not $IsWindows -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Only run on a disposable GitHub-hosted Windows runner.'
}

$root = Split-Path $PSScriptRoot
$report = Join-Path $env:RUNNER_TEMP 'hiiumaa-windows-qa-report'
New-Item -ItemType Directory -Path $report | Out-Null
$qa = Join-Path $env:RUNNER_TEMP ('Hiiumaa õ setup QA ' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $qa | Out-Null
$profile = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'HiiumaaSimulator\WebView'
$programLink = Join-Path ([Environment]::GetFolderPath('Programs')) 'Hiiumaa simulaator.lnk'
$desktopLink = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Hiiumaa simulaator.lnk'
foreach ($existing in @($profile, $programLink, $desktopLink)) {
    if (Test-Path -LiteralPath $existing) { throw "Refusing to use existing game data or shortcut: $existing" }
}
New-Item -ItemType Directory -Path $profile | Out-Null
$save = Join-Path $profile ('QA only ' + [guid]::NewGuid().ToString('N') + '.txt')
Set-Content -LiteralPath $save -Value 'This is disposable test data.'
$saveHash = (Get-FileHash -LiteralPath $save).Hash

function Invoke-Checked([string]$File, [string[]]$Flags) {
    $child = Start-Process -FilePath $File -ArgumentList $Flags -Wait -PassThru
    if ($child.ExitCode) { throw "$File exit code $($child.ExitCode)" }
}

$runs = [System.Collections.Generic.List[object]]::new()
try {
    # The official pinned release asset. Check its WinGet-published digest
    # before executing it, then use a temporary compiler installation.
    $inno = Join-Path $qa 'inno-setup.exe'
    $isDir = Join-Path $qa 'Inno compiler'
    Invoke-WebRequest -Uri 'https://github.com/jrsoftware/issrc/releases/download/is-6_5_3/innosetup-6.5.3.exe' -OutFile $inno
    $digest = '9345ee029faa0b7aed0818c3d5b227699ef9a496cce79e20c19eb9d6ef2e2c2d'
    if ((Get-FileHash -LiteralPath $inno).Hash -ne $digest) { throw 'Inno Setup hash mismatch.' }
    Invoke-Checked $inno @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/SP-', '/TASKS=""',
        ('/DIR="{0}"' -f $isDir), ('/LOG="{0}"' -f (Join-Path $report 'compiler.log')))
    $iscc = Join-Path $isDir 'ISCC.exe'
    if (-not (Test-Path -LiteralPath $iscc)) { throw 'Did not find the isolated Inno compiler.' }
    & (Join-Path $PSScriptRoot 'test_installer.ps1') -Compiler $iscc
    $setup = Join-Path $root 'dist\Hiiumaa-Setup.exe'
    $exeHash = (Get-FileHash -LiteralPath (Join-Path $root 'Hiiumaa.exe')).Hash
    $shell = New-Object -ComObject WScript.Shell

    foreach ($wantDesktop in @($false, $true)) {
        $case = if ($wantDesktop) { 'desktop-on' } else { 'desktop-off' }
        $dest = Join-Path $qa $case
        $exe = Join-Path $dest 'Hiiumaa.exe'
        $run = [ordered]@{ test = $case; installed = $false; shortcuts = $false; uninstalled = $false; savePreserved = $false }
        $runs.Add($run)
        $tasks = if ($wantDesktop) { '/TASKS=desktopicon' } else { '/TASKS=""' }
        Invoke-Checked $setup @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/SP-', $tasks,
            ('/DIR="{0}"' -f $dest), ('/LOG="{0}"' -f (Join-Path $report "install-$case.log")))
        if (-not (Test-Path -LiteralPath $exe) -or (Get-FileHash -LiteralPath $exe).Hash -ne $exeHash) {
            throw "$case failed to install the exact EXE."
        }
        foreach ($license in 'WEBVIEW2-LICENSE', 'THREE-LICENSE') {
            if (-not (Test-Path -LiteralPath (Join-Path $dest $license))) { throw "$case missing $license" }
        }
        $run.installed = $true
        if (-not (Test-Path -LiteralPath $programLink) -or $shell.CreateShortcut($programLink).TargetPath -ne $exe) {
            throw "$case missing Start menu shortcut to the installed EXE."
        }
        if ((Test-Path -LiteralPath $desktopLink) -ne $wantDesktop) { throw "$case wrong desktop shortcut choice." }
        if ($wantDesktop -and $shell.CreateShortcut($desktopLink).TargetPath -ne $exe) {
            throw "$case desktop shortcut points at the wrong EXE."
        }
        $run.shortcuts = $true
        $uninstaller = Get-ChildItem -LiteralPath $dest -Filter 'unins*.exe' -File | Select-Object -First 1
        if (-not $uninstaller) { throw "$case missing installed uninstaller." }
        Invoke-Checked $uninstaller.FullName @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART',
            ('/LOG="{0}"' -f (Join-Path $report "uninstall-$case.log")))
        if ((Test-Path -LiteralPath $exe) -or (Test-Path -LiteralPath $programLink) -or (Test-Path -LiteralPath $desktopLink)) {
            throw "$case silently uninstalled but left the EXE or shortcuts."
        }
        $run.uninstalled = $true
        if (-not (Test-Path -LiteralPath $save) -or (Get-FileHash -LiteralPath $save).Hash -ne $saveHash) {
            throw "$case silently uninstalled but changed the mock save."
        }
        $run.savePreserved = $true
    }
} finally {
    $runs.ToArray() | ConvertTo-Json | Tee-Object -FilePath (Join-Path $report 'installer.json')
}
