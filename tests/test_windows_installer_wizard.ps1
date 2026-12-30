# Visible wizard. It clicks only enabled, labelled controls owned by setup or its child.
$ErrorActionPreference = 'Stop'
if (-not $IsWindows -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Only run on a disposable GitHub-hosted Windows runner.'
}
$root = Split-Path $PSScriptRoot
$report = Join-Path $env:RUNNER_TEMP 'hiiumaa-windows-qa-report'
$dest = Join-Path $env:RUNNER_TEMP ('Hiiumaa õ visible wizard ' + [guid]::NewGuid().ToString('N'))
$programLink = Join-Path ([Environment]::GetFolderPath('Programs')) 'Hiiumaa simulaator.lnk'
$desktopLink = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Hiiumaa simulaator.lnk'
$profile = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'HiiumaaSimulator\WebView'
$setup = Join-Path $root 'dist\Hiiumaa-Setup.exe'
$installed = Join-Path $dest 'Hiiumaa.exe'

# Run only after the isolated silent test made its unmistakable dummy profile.
$fixtures = @(Get-ChildItem -LiteralPath $profile -File -Filter 'QA only *.txt')
if ($fixtures.Count -ne 1 -or (Get-Content -LiteralPath $fixtures[0].FullName -Raw).Trim() -ne 'This is disposable test data.') {
    throw 'No isolated test profile.'
}
if ((Test-Path -LiteralPath $programLink) -or (Test-Path -LiteralPath $desktopLink)) {
    throw 'Refusing to overwrite an existing shortcut.'
}
$save = $fixtures[0].FullName
$before = (Get-FileHash -LiteralPath $save).Hash

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class HiiumaaWizardUi {
    private delegate bool EnumProc(IntPtr w, IntPtr param);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc fn, IntPtr param);
    [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr w, EnumProc fn, IntPtr param);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr w, out uint pid);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32.dll")] private static extern bool IsWindowEnabled(IntPtr w);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr w);
    [DllImport("user32.dll", EntryPoint="GetClassNameW", CharSet=CharSet.Unicode)]
    private static extern int ClassName(IntPtr w, StringBuilder text, int length);
    [DllImport("user32.dll", EntryPoint="SendMessageTimeoutW", CharSet=CharSet.Unicode)]
    private static extern IntPtr QueryText(IntPtr w, uint msg, UIntPtr size, StringBuilder buf,
        uint flags, uint ms, out UIntPtr result);
    [DllImport("user32.dll", EntryPoint="PostMessageW")]
    private static extern bool PostMessage(IntPtr w, uint msg, IntPtr wp, IntPtr lp);

    public class Element {
        public IntPtr Handle;
        public string Caption;
        public string Kind;
        public bool Enabled;
    }
    private static Element Read(IntPtr w) {
        var caption = new StringBuilder(800);
        var kind = new StringBuilder(128);
        UIntPtr result;
        QueryText(w, 0x000D, (UIntPtr)800, caption, 0x0002, 200, out result);
        ClassName(w, kind, kind.Capacity);
        return new Element {Handle=w, Caption=caption.ToString(), Kind=kind.ToString(), Enabled=IsWindowEnabled(w)};
    }
    public static Element[] Tops(int[] pids) {
        var wanted = new HashSet<int>(pids);
        var found = new List<Element>();
        EnumWindows((w, p) => {
            uint id;
            GetWindowThreadProcessId(w, out id);
            if (wanted.Contains((int)id) && IsWindowVisible(w) && IsWindowEnabled(w)) found.Add(Read(w));
            return true;
        }, IntPtr.Zero);
        return found.ToArray();
    }
    public static Element[] VisibleControls(IntPtr top) {
        var found = new List<Element>();
        EnumChildWindows(top, (w, p) => {
            if (IsWindowVisible(w)) found.Add(Read(w));
            return true;
        }, IntPtr.Zero);
        return found.ToArray();
    }
    public static bool Click(IntPtr top, IntPtr w) {
        if (!IsWindowVisible(w) || !IsWindowEnabled(w) || !IsWindowEnabled(top)) return false;
        uint a, b;
        GetWindowThreadProcessId(top, out a);
        GetWindowThreadProcessId(w, out b);
        if (a == 0 || a != b) return false;
        SetForegroundWindow(top);
        // BM_CLICK to this checked control, never a global keystroke.
        return PostMessage(w, 0x00F5, IntPtr.Zero, IntPtr.Zero);
    }
}
'@

function Capture-Wizard([string]$Name) {
    try {
        Add-Type -AssemblyName System.Windows.Forms, System.Drawing
        $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $image = [System.Drawing.Bitmap]::new($area.Width, $area.Height)
        try {
            $graphics = [System.Drawing.Graphics]::FromImage($image)
            try {
                $graphics.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
                $image.Save((Join-Path $report "$Name.png"))
            } finally { $graphics.Dispose() }
        } finally { $image.Dispose() }
    } catch { Write-Warning "Screenshot unavailable: $_" }
}

function Invoke-Wizard([string]$File, [string[]]$Flags, [bool]$Uninstall) {
    $proc = Start-Process -FilePath $File -ArgumentList $Flags -PassThru
    $pids = [System.Collections.Generic.HashSet[int]]::new()
    $null = $pids.Add($proc.Id)
    $clicked = [System.Collections.Generic.HashSet[string]]::new()
    $last = ''
    $observed = [System.Collections.Generic.HashSet[string]]::new()
    $timer = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        do {
            $proc.Refresh()
            if (-not $Uninstall -and $proc.HasExited) { break }
            $all = Get-CimInstance Win32_Process
            do {
                $found = $false
                foreach ($entry in $all) {
                    if ($pids.Contains([int]$entry.ParentProcessId) -and $pids.Add([int]$entry.ProcessId)) { $found = $true }
                }
            } while ($found)
            # The original Inno uninstaller can exit before its temporary clone.
            $living = @($all | Where-Object { $pids.Contains([int]$_.ProcessId) })
            if ($proc.HasExited -and $living.Count -eq 0) { break }
            foreach ($top in [HiiumaaWizardUi]::Tops([int[]]$pids)) {
                if (-not $Uninstall -and $top.Caption -notmatch 'Hiiumaa simulaator') { continue }
                $controls = [HiiumaaWizardUi]::VisibleControls($top.Handle)
                $caption = @($top.Caption; $controls.Caption) -join ' | '
                $last = $caption
                if ($caption.Trim() -and $observed.Add($caption)) {
                    Add-Content -LiteralPath (Join-Path $report 'wizard-controls.log') -Value $caption
                }
                $text = $null
                $check = $null
                if (-not $Uninstall) {
                    $text = '^(Next(?: >)?|Install|Finish)$'
                    $check = 'install'
                } elseif ($caption -match 'Kas kustutada jäädavalt ka salvestused ja seaded') {
                    $text = '^(No|Ei)$'
                    $check = 'keep-save'
                } elseif ($caption -match 'Do you want to completely remove|Are you sure you want to completely remove') {
                    $text = '^(Yes|Jah)$'
                    $check = 'confirm-removal'
                } elseif ($caption -match 'successfully removed|successfully uninstalled') {
                    $text = '^OK$'
                    $check = 'uninstall-finished'
                }
                if (-not $text) { continue }
                $button = $controls | Where-Object {
                    $_.Enabled -and $_.Kind -match 'button' -and $_.Caption.Replace('&', '').Trim() -match $text
                } | Select-Object -First 1
                if (-not $button) { continue }
                $label = $button.Caption.Replace('&', '').Trim()
                $key = "$check : $label : $caption"
                if (-not $clicked.Add($key)) { continue }
                if (($check -eq 'install' -and $label -eq 'Install') -or $check -eq 'keep-save') { Capture-Wizard "$check-wizard" }
                if (-not [HiiumaaWizardUi]::Click($top.Handle, $button.Handle)) { throw "Could not click checked control $label." }
                $result.actions.Add("$check : $label")
            }
            Start-Sleep -Milliseconds 400
        } while ($timer.Elapsed.TotalSeconds -lt 75)
        if ($timer.Elapsed.TotalSeconds -ge 75 -or -not $proc.HasExited -or $proc.ExitCode) {
            Capture-Wizard 'wizard-failure'
            throw "Visible wizard did not exit successfully. Last owned controls: $last"
        }
    } finally {
        if (-not $proc.HasExited) { $proc.Kill($true) }
        # If cleanup is needed after a timeout, stop only known Inno clones
        # descended from this launch and still carrying the uninstaller name.
        if ($Uninstall -and $timer.Elapsed.TotalSeconds -ge 75) {
            $cloneName = [IO.Path]::GetFileNameWithoutExtension($File) + '.tmp'
            Get-CimInstance Win32_Process | Where-Object {
                $pids.Contains([int]$_.ProcessId) -and $_.Name -eq $cloneName
            } | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
        }
        $proc.Dispose()
    }
}

$result = [ordered]@{
    mode = 'normal interactive wizard'
    actions = [System.Collections.Generic.List[string]]::new()
    installed = $false
    uninstalled = $false
    savePreserved = $false
}

try {
    Invoke-Wizard $setup @('/NORESTART', '/SP-', ('/DIR="{0}"' -f $dest),
        ('/LOG="{0}"' -f (Join-Path $report 'wizard-install.log'))) $false
    if (-not $result.actions.Contains('install : Install') -or -not $result.actions.Contains('install : Finish')) {
        throw 'Did not observe both Install and Finish in the normal wizard.'
    }
    if (-not (Test-Path -LiteralPath $installed) -or (Get-FileHash -LiteralPath $installed).Hash -ne
        (Get-FileHash -LiteralPath (Join-Path $root 'Hiiumaa.exe')).Hash) { throw 'Installed EXE did not match.' }
    $shell = New-Object -ComObject WScript.Shell
    if (-not (Test-Path -LiteralPath $programLink) -or $shell.CreateShortcut($programLink).TargetPath -ne $installed -or
        (Test-Path -LiteralPath $desktopLink)) { throw 'Wrong shortcuts after normal install.' }
    $result.installed = $true
    $uninstaller = Get-ChildItem -LiteralPath $dest -Filter 'unins*.exe' -File | Select-Object -First 1
    if (-not $uninstaller) { throw 'Installed uninstaller not found.' }
    Invoke-Wizard $uninstaller.FullName @('/NORESTART',
        ('/LOG="{0}"' -f (Join-Path $report 'wizard-uninstall.log'))) $true
    if (-not $result.actions.Contains('confirm-removal : Yes') -and -not $result.actions.Contains('confirm-removal : Jah')) {
        throw 'Did not observe normal uninstall confirmation.'
    }
    if (-not $result.actions.Contains('keep-save : No') -and -not $result.actions.Contains('keep-save : Ei')) {
        throw 'Did not observe the explicit choice to keep the mock save.'
    }
    if ((Test-Path -LiteralPath $installed) -or (Test-Path -LiteralPath $programLink)) { throw 'Uninstall left files or shortcut.' }
    $result.uninstalled = $true
    if (-not (Test-Path -LiteralPath $save) -or (Get-FileHash -LiteralPath $save).Hash -ne $before) { throw 'Mock save changed.' }
    $result.savePreserved = $true
} catch {
    $failure = $_.Exception.Message -replace '%', '%25' -replace "[\r\n]+", ' '
    $clicked = $result.actions -join ', '
    Write-Output "::error title=Visible wizard observation::installed=$($result.installed); uninstalled=$($result.uninstalled); save preserved=$($result.savePreserved); clicked=$clicked; error=$failure"
    throw
} finally {
    $result | ConvertTo-Json | Tee-Object -FilePath (Join-Path $report 'installer-wizard.json')
}
