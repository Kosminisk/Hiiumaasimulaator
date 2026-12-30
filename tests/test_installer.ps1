# Compile only. Never run setup or touch a player's saved game.
param([string]$Compiler = 'ISCC.exe')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$game = (Get-Item "$root\Hiiumaa.exe").VersionInfo
& $Compiler /Q "$root\tools\installer.iss"
if ($LASTEXITCODE -ne 0) { throw "ISCC failed ($LASTEXITCODE)" }

$setup = (Get-Item "$root\dist\Hiiumaa-Setup.exe").VersionInfo
foreach ($part in 'FileMajorPart', 'FileMinorPart', 'FileBuildPart', 'FilePrivatePart') {
    if ($setup.$part -ne $game.$part) { throw "Setup version mismatch in $part" }
}
Write-Output "Installer compiled with version $($setup.FileVersion)"
