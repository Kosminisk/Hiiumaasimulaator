#define GameExe SourcePath + "..\Hiiumaa.exe"
#define GameVersion GetVersionNumbersString(GameExe)
#if GameVersion == ""
  #error Build the versioned Hiiumaa.exe before compiling the installer.
#endif

[Setup]
AppId=HiiumaaSimulator
AppName=Hiiumaa simulaator
AppVersion={#GameVersion}
VersionInfoVersion={#GameVersion}
PrivilegesRequired=lowest
ArchitecturesAllowed=x64
DefaultDirName={localappdata}\Programs\HiiumaaSimulator
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\Hiiumaa.exe
SetupIconFile=..\hiiumaa.ico
OutputDir=..\dist
OutputBaseFilename=Hiiumaa-Setup
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "Loo töölauale otsetee"; Flags: unchecked

[Files]
Source: "{#GameExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\vendor\WEBVIEW2-LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\vendor\THREE-LICENSE"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\Hiiumaa simulaator"; Filename: "{app}\Hiiumaa.exe"
Name: "{userdesktop}\Hiiumaa simulaator"; Filename: "{app}\Hiiumaa.exe"; Tasks: desktopicon

[Code]
procedure CurUninstallStepChanged(Step: TUninstallStep);
var
  Profile: String;
begin
  if (Step <> usPostUninstall) or UninstallSilent then Exit;
  Profile := ExpandConstant('{localappdata}\HiiumaaSimulator\WebView');
  if not DirExists(Profile) then Exit;
  if MsgBox('Kas kustutada jäädavalt ka salvestused ja seaded?' + #13#10 +
            'Sama profiili kasutab ka eraldi käivitatav Hiiumaa.exe.',
            mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
    if not DelTree(Profile, True, True, True) then
      MsgBox('Kõiki andmeid ei saanud kustutada. Sulge mäng ja kontrolli kausta ' +
             Profile, mbError, MB_OK);
end;
