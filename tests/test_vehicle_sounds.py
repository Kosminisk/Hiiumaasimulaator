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
        const lit=()=>({x:0,y:0,set(x,y){this.x=x;this.y=y;return this;},setScalar(v){return this.set(v,v);},copy(o){return this.set(o.x,o.y);}}), cops=[];
        const s={car:true,x:1,y:1}, myCar={userData:{shell:{},lamps:{red:lit(),white:lit(),amber:lit(),head:lit(),lens:lit()}}}, motor={car:myCar}, ride={air:0}, route=[];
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
          const steeringBlink=myCar.userData.lamps.amber.x > 0;
          emptyTank=true; lampTick(.01);
          const visualBlink=myCar.userData.lamps.amber.x > 0;
          let indicator=0; for(let i=0;i<4;i++){await after(12); indicator=Math.max(indicator,rms());}
          vehicleSounds.quiet();
          return {driving,muted,paused,totaled,roadsideHelp,impact,quiet,indicator,visualBlink,steeringBlink,state:audioCtx.state};
        }""")
        print(out)
        assert out["state"] == "running" and out["driving"] > 0.003 and out["impact"] > 0.005
        assert not out["steeringBlink"] and out["visualBlink"] and out["indicator"] > 0.001
        assert all(out[key] < 1e-5 for key in ("muted", "paused", "totaled", "roadsideHelp", "quiet"))
        print("PASS Chromium Web Audio signal, existing effects mute, map pause, crash, and silence")

        # The island's own sounds, rendered faster than real time with the player at a made-up place.
        page = browser.new_page()
        page.set_content("<html><body></body></html>")
        page.add_script_tag(content="""
        let audioCtx, audioGroups, renderer=true, openingActive=false, mapOpen=false, workPanel=false, bmwOpen=false, wardrobeOpen=false, craft=null, hop=0, hopSpeed=0, velocity=0, route=[], keys={}, traffic=[], hour=12, place={}, made=0;
        const book={open:false}, optionsPanel={open:false}, aid={open:false}, shop={open:false}, menuOpen=()=>false, startAudio=()=>true;
        const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
        const s={x:0,y:0,foot:true,car:false,scooter:false,ride:false}, myCar={userData:{}}, forest="wood", shoreGap="shore", SEA=-.55;
        const sample=(field,x)=>field==="wood"?place.wood||0:(place.shore??70)+x, ground=()=>0, rampHeight=()=>0, inShop=()=>false, inSalon=()=>false, getSurfaceAt=(x,z,out)=>Object.assign(out,{name:"gravel",loose:1});
        const islandHour=()=>hour, rainAmount={value:0}, wetness={value:0}, snowNow=[0], camera={matrixWorld:{elements:[1,0,0,0]}}, scene={userData:{}};
        const villages=[], places=Array.from({length:10},()=>[9e3,9e3]), fields=[{at:[9e3,9e3]}];
        const gait={active:false,speed:0,feet:[{held:true},{held:true}]}, heroControlsLocked=()=>false, onBicycle=()=>!s.foot&&!s.car, routeSpeed=()=>10;
        """)
        page.add_script_tag(path=str(root / "src/ambience.js"))
        hear = """
        async (o) => {
          const seconds=o.seconds||40, rate=24000, off=new OfflineAudioContext(2,seconds*rate,rate);
          made=0;
          audioCtx=new Proxy(off,{get:(t,k)=>k==="state"?"running":typeof t[k]==="function"?(...a)=>{made+=k.startsWith("create");return t[k](...a);}:t[k]});
          audioGroups={nature:off.createGain(),effects:off.createGain()};
          for(const g of Object.values(audioGroups)) g.connect(off.destination);
          place=o; hour=o.hour??12; rainAmount.value=wetness.value=o.rain||0; s.car=!!o.car; s.foot=!o.car&&!o.bike; velocity=o.speed||0; mapOpen=!!o.map; workPanel=!!o.work;
          places[0]=villages[0]=o.village?[30,10]:[9e3,9e3]; villages[0]=["",...places[0]]; gait.active=!!o.walk; gait.speed=4.5;
          traffic=o.traffic?[{speed:15,car:{visible:true,position:{x:8,z:0}}}]:[];
          let at, failed=null;
          const dt=o.walk?.05:.2;
          const frame=t=>{hour+=dt/120; mapOpen=!!o.map||t>=(o.pause??1e9); gait.feet.forEach((f,i)=>f.held=(t*1.9+i/2)%1<.4); ambience.tick();};
          frame(0); at=made;
          for(let t=dt;t<seconds-.05;t+=dt) off.suspend(t).then(()=>{try{frame(off.currentTime);}catch(e){failed??=String(e.stack);}off.resume();});
          const wave=(await off.startRendering()).getChannelData(0);
          let sum=0, peak=0, tail=0;
          for(let i=0;i<wave.length;i++){sum+=wave[i]**2;peak=Math.max(peak,Math.abs(wave[i]));if(i>wave.length-rate*2)tail=Math.max(tail,Math.abs(wave[i]));}
          return {rms:Math.sqrt(sum/wave.length),peak,tail,first:at,made,failed};
        }"""
        heard = {name: page.evaluate(hear, place) for name, place in {
            "forest": dict(wood=1), "dawn": dict(wood=1, hour=5), "shore": dict(shore=4), "rain": dict(rain=1), "night": dict(wood=1, hour=1),
            "village": dict(village=True, hour=8.95), "car": dict(rain=1, car=True, speed=20), "dry car": dict(wood=1, car=True, speed=20),
            "steps": dict(walk=True, seconds=10), "bicycle": dict(bike=True, speed=6, seconds=10), "traffic": dict(traffic=True, seconds=10),
            "paused": dict(shore=4, pause=5, seconds=10), "work window": dict(shore=4, work=True, seconds=10), "long": dict(wood=0.5, hour=7, seconds=240)}.items()}
        for name, one in heard.items():
            print("%-8s rms %.4f  peak %.3f  nodes %d" % (name, one["rms"], one["peak"], one["made"]))
            assert not one["failed"], one["failed"]
            assert 0.0005 < one["rms"] < 0.08 and one["peak"] < 0.5, (name, one)
            assert one["made"] == one["first"], "The graph is made once"
        assert heard["shore"]["rms"] > heard["forest"]["rms"] and heard["car"]["rms"] < heard["rain"]["rms"] * 0.6
        assert heard["paused"]["tail"] < 1e-5
        print("PASS island ambience: every place sounds, nothing clips, pause is silent and the graph never grows")
