"""Real Chromium signal and mute check for the procedural driving effects."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
                            args=["--autoplay-policy=no-user-gesture-required"]) as browser:
        page = browser.new_page()
        page.set_content("<html><body></body></html>")
        page.add_script_tag(content="""
        const audioCtx = new AudioContext(), effects = audioCtx.createGain(), probe = audioCtx.createAnalyser();
        effects.connect(probe).connect(audioCtx.destination);
        const audioGroups={effects}, startAudio=()=>true;
        const s={car:true,x:1,y:1}, myCar={userData:{shell:{},lamps:{brake:[],back:[],left:[{}],right:[{}]}}}, motor={car:myCar}, ride={air:0}, route=[];
        const keys={}, traffic=[], T={Vector3:class {}}, outOfFuel=()=>emptyTank;
        let emptyTank=false, clock=0, steerNow=0;
        const telemetry={speed:120,gear:3,brake:0,handbrake:true,slipAngle:.32};
        const getSurfaceAt=(_x,_y,out)=>Object.assign(out,{name:"asphalt",loose:0});
        const book={open:false}, optionsPanel={open:false}, aid={open:false};
        let damage=0; const carDamage=()=>damage;
        let craft=null, velocity=32, mapOpen=false, workPanel=false;
        """)
        page.add_script_tag(path=str(root / "src/sounds.js"))
        page.add_script_tag(path=str(root / "src/lamps.js"))
        out = page.evaluate("""
        async () => {
          await audioCtx.resume();
          probe.fftSize=1024;
          const rms=()=>{const v=new Float32Array(probe.fftSize);probe.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((a,b)=>a+b*b,0)/v.length);};
          const after=ms=>new Promise(r=>setTimeout(r,ms));
          vehicleSounds.tick(); await after(260);
          const driving=rms();
          effects.gain.value=0; await after(120);
          const muted=rms();
          effects.gain.value=1; mapOpen=true; vehicleSounds.tick(); await after(120);
          const paused=rms();
          mapOpen=false; damage=100; velocity=0; vehicleSounds.tick(); await after(120);
          const totaled=rms();
          damage=0; velocity=32; vehicleSounds.tick(); await after(120);
          aid.open=true; vehicleSounds.tick(); await after(120);
          const roadsideHelp=rms();
          aid.open=false; s.car=false; vehicleSounds.crash(22);
          let impact=0; for(let i=0;i<7;i++){await after(15); impact=Math.max(impact,rms());}
          vehicleSounds.quiet(); await after(120);
          const quiet=rms();
          s.car=true; velocity=2; steerNow=-.65; clock=.3; lampTick(.2);
          const steeringBlink=myCar.userData.lamps.left[0].visible;
          emptyTank=true; lampTick(.01);
          const visualBlink=myCar.userData.lamps.left[0].visible;
          let indicator=0; for(let i=0;i<4;i++){await after(12); indicator=Math.max(indicator,rms());}
          vehicleSounds.quiet();
          return {driving,muted,paused,totaled,roadsideHelp,impact,quiet,indicator,visualBlink,steeringBlink,state:audioCtx.state};
        }""")
        print(out)
        assert out["state"] == "running" and out["driving"] > 0.003 and out["impact"] > 0.005
        assert not out["steeringBlink"] and out["visualBlink"] and out["indicator"] > 0.001
        assert all(out[key] < 1e-5 for key in ("muted", "paused", "totaled", "roadsideHelp", "quiet"))
        print("PASS Chromium Web Audio signal, existing effects mute, map pause, crash, and silence")
