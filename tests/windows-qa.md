# Windows release QA

The Windows release QA workflow runs on disposable GitHub-hosted Windows VMs. It neither publishes nor modifies a release.

- Native WebView2: starts under an isolated local data path containing õ
  and a space, checks extracted HTML, and records the actual window DPI.
  This is a path test, not a Windows account-name test.
- Forced fallback: a temporary, unpublished build embeds a deliberately
  unloadable WebView2 loader with the unchanged game and launcher source.
  Passing requires that exact fixture to be extracted, a browser process
  carrying the exact game path, and a clean launcher exit, without WebView2
  using the private profile. It does not change the runner's installed
  runtime or establish behavior on a machine without WebView2.
- Silent Inno lifecycle: both desktop shortcut settings, the Start menu,
  installed EXE and licenses, removal, and an unchanged mock save.
- Normal wizard probe: after the silent check, uses exact controls in
  the owned installer/uninstaller process tree, declines removal of the
  dummy save, and checks its contents are unchanged. The probe follows
  the uninstall clone after the starter exits and logs owned controls. If the hosted desktop
  cannot expose these controls, the probe fails rather than passing by
  using command-line silent mode.

Before release, on disposable Windows test profiles:

1. Set Windows display scaling to 150%, then 200%. Restart the launcher
   after each change and make sure the visible game fills the client
   area at normal, resized, maximized and full-screen sizes. Record
   actual window DPI (144 and 192 respectively) and screenshots.
2. Sign in with an actual Windows user whose name contains both õ and a
   space. Launch and reload, verifying the user and local app data path.
3. On a VM with no installed WebView2 Runtime, open the launcher and
   verify that the browser opens the game normally.
4. Use the normal install and uninstall wizards on a new profile.
   Check the Start shortcut, both desktop shortcut choices, and decline
   the uninstall prompt to delete shared game data; verify the dummy
   save still exists after uninstall.
