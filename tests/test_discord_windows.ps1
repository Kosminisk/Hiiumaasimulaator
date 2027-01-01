# Exercise the real WebView -> native bridge against a disposable pipe, not Discord.
$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Requires a clean GitHub runner' }
$dir = Join-Path $env:RUNNER_TEMP 'Hiiumaa RPC õ'
New-Item -ItemType Directory -Path "$dir/vendor" -Force | Out-Null
Copy-Item launcher.zig,discord.zig $dir
Copy-Item vendor/WebView2Loader.dll "$dir/vendor"
$source = Get-Content src/discord.js -Raw -Encoding utf8
# Only replace the scene surrounding the real control. A successful READY
# must make a round trip to the visible status before it will turn off.
@"
<!doctype html><meta charset="utf-8"><dialog open><button class="resume">Jätka</button></dialog>
<script>
const optionsPanel=document.querySelector("dialog"), openingActive=false, menuOpen=()=>false,
  mapOpen=false, race=false, workPanel=null, craft=null, s={car:true};
$source
setupDiscord();
const box=document.querySelector(".discord input");
box.click();
setInterval(()=>{if (box.checked && document.querySelector(".discord span").textContent==="Ühendatud") box.click()},100);
</script>
"@ | Set-Content "$dir/Hiiumaa.html" -Encoding utf8
Push-Location $dir
try {
    python -m ziglang build-exe launcher.zig -target x86_64-windows -O ReleaseSmall --subsystem windows -lshell32 -luser32 -lgdi32 -lole32 '-femit-bin=Game.exe'
    if ($LASTEXITCODE) { throw 'Could not build RPC test game' }
    $env:LOCALAPPDATA = $dir
    # Give non-blocking writes room even before the server starts reading.
    $pipe = [IO.Pipes.NamedPipeServerStream]::new('discord-ipc-0',[IO.Pipes.PipeDirection]::InOut,1,
        [IO.Pipes.PipeTransmissionMode]::Byte,[IO.Pipes.PipeOptions]::Asynchronous,65536,65536)
    function Receive-Rpc($opcode,$stage) {
        $header = [byte[]]::new(8)
        try { $pipe.ReadExactly($header,0,8) } catch {
            $process.Refresh()
            throw "Could not read $stage (game exited $($process.HasExited)): $($_.Exception.Message)"
        }
        if ([BitConverter]::ToUInt32($header,0) -ne $opcode) { throw 'Unexpected RPC opcode' }
        $length = [BitConverter]::ToUInt32($header,4)
        if ($length -gt 1024) { throw 'Oversize RPC packet' }
        $payload = [byte[]]::new($length)
        $pipe.ReadExactly($payload,0,$length)
        [Text.Encoding]::UTF8.GetString($payload) | ConvertFrom-Json
    }
    $wait = $pipe.WaitForConnectionAsync()
    $process = Start-Process "$dir/Game.exe" -PassThru
    if (!$wait.Wait(30000)) { throw 'No handshake from the game window' }
    if ((Receive-Rpc 0 'handshake').client_id -ne '1587951001481117758') { throw 'Wrong application' }
    $body = [Text.Encoding]::UTF8.GetBytes('{"cmd":"DISPATCH","evt":"READY"}')
    $reply = [byte[]]([BitConverter]::GetBytes([int]1) + [BitConverter]::GetBytes([int]$body.Length) + $body)
    $pipe.Write($reply,0,$reply.Length)
    $msg = Receive-Rpc 1 'activity'
    if ($msg.cmd -ne 'SET_ACTIVITY' -or $msg.args.pid -ne $process.Id -or $msg.args.activity.state -ne 'Sõidab autoga') { throw 'Unexpected activity' }
    $clear = Receive-Rpc 1 'clear'
    if ($clear.cmd -ne 'SET_ACTIVITY' -or $null -ne $clear.args.activity) { throw 'Did not clear presence' }
    Write-Output 'PASS Discord handshake, WebView2 activity, READY feedback and disabling'
} catch {
    Write-Host "::error::$($_.Exception.Message) at $($_.InvocationInfo.ScriptLineNumber)"
    throw
} finally {
    if ($process -and !$process.HasExited) { $process.Kill(); $process.WaitForExit() }
    if ($pipe) { $pipe.Dispose() }
    Pop-Location
}
