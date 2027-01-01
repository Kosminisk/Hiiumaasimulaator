const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const path = require("node:path"), root = path.resolve(__dirname, "..");
const read = f => fs.readFileSync(path.join(root,f), "utf8");
const drive = read("src/drive.js");
const classifier = [drive.match(/const surfaceTypes = \{[\s\S]*?\n\};/)[0], drive.match(/const surfaceHere = [^\n]+/)[0], drive.match(/function getSurfaceAt\([^\n]*\n[\s\S]*?\n\}/)[0]].join("\n");
const gains=[], filters=[], started=[];
const knob=()=>({value:0,target:0,ramps:0,cancelScheduledValues(){},cancelAndHoldAtTime(t){this.heldAt=t;},
  setTargetAtTime(v){assert(Number.isFinite(v));this.target=v;},
  setValueAtTime(v){assert(Number.isFinite(v));this.target=v;},
  linearRampToValueAtTime(v){assert(v>0&&v<=.3);this.ramps++;},
  exponentialRampToValueAtTime(v){assert(v>0);}});
const node=()=>({connect(to){this.to=to;return to;},start(){started.push(this);}});
const lit=()=>({x:0,y:0,set(x,y){this.x=x;this.y=y;return this;},setScalar(v){return this.set(v,v);},copy(o){return this.set(o.x,o.y);}});
const effects=node(), car={userData:{shell:{},lamps:{red:lit(),white:lit(),amber:lit(),head:lit(),lens:lit()}}};
const audioCtx={state:"running",currentTime:0,sampleRate:8000,
  createGain(){const n=Object.assign(node(),{gain:knob()});gains.push(n);return n;},
  createBiquadFilter(){const n=Object.assign(node(),{frequency:knob(),Q:knob()});filters.push(n);return n;},
  createOscillator(){return Object.assign(node(),{frequency:knob()});}, createBufferSource:node,
  createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)})};
const fixture={off:0,asphalt:0,track:40,shore:30};
const c={audioCtx,audioGroups:{effects},armed:false,
  document:{hidden:false,addEventListener(key,fn){this[key]=fn;}},
  s:{car:true,x:1,y:1},craft:null,myCar:car,route:[],motor:{car},ride:{air:0},velocity:15,
  telemetry:{speed:58,gear:2,brake:0,handbrake:false,slipAngle:.32},
  mapOpen:false,book:{open:false},optionsPanel:{open:false},workPanel:false,aid:{open:false},damage:0,carDamage:()=>c.damage,
  asphaltGap:"asphalt",shoreGap:"shore",wetness:{value:0},snowNow:[0],
  sample:(field)=>fixture[field],offRoad:()=>fixture.off,onTrack:()=>fixture.track,paved:()=>false,
  smooth:(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);},
  keys:{},steerNow:0,clock:0,traffic:[],cops:[],T:{Vector3:class {}},emptyTank:false,outOfFuel:()=>c.emptyTank,
  startAudio:()=>c.armed};
vm.createContext(c);
const { sounds, lampTick }=vm.runInContext(classifier+"\n"+read("src/sounds.js")+"\n"+read("src/lamps.js")+"\n({sounds:vehicleSounds,lampTick})",c);
const classify=()=>vm.runInContext("getSurfaceAt(1,1,{})",c);
sounds.tick();assert.equal(gains.length,0,"No audio graph pre-gesture");
c.armed=true;sounds.tick();
const [wind,gravel,skid,mechanical,impact,click,playerClick]=filters.map(f=>f.to.gain);
assert.equal(gains[0].to,effects);
assert.equal(classify().name,"asphalt");
assert(wind.target>0&&skid.target>0&&gravel.target===0);
const asphalt=skid.target;
Object.assign(fixture,{off:0,asphalt:22,track:40}); // Gravel road centre still has offRoad=0.
assert.equal(classify().name,"gravel");sounds.tick();
assert(gravel.target>0&&skid.target<asphalt);
const road=gravel.target;
Object.assign(fixture,{off:18,asphalt:18,track:0}); // Narrow forest trail outside road distance.
assert.equal(classify().name,"gravel");sounds.tick();assert.equal(gravel.target,road);
Object.assign(fixture,{off:18,asphalt:18,track:6});
assert.equal(classify().name,"grass");sounds.tick();assert.equal(filters[1].frequency.target,560);
const total=gains.length+filters.length+started.length;
for(let i=0;i<100;i++)sounds.tick();assert.equal(gains.length+filters.length+started.length,total);
c.telemetry.gear++;sounds.tick();assert.equal(mechanical.ramps,1);
audioCtx.currentTime=.02; // Handbrake while the gear click is still decaying.
c.telemetry.handbrake=true;sounds.tick();sounds.tick();assert.equal(mechanical.ramps,2);
assert.equal(mechanical.heldAt,.02,"Keep the current gain when another effect starts");
c.route=[1];c.velocity=0;c.telemetry.gear++;sounds.tick();assert.equal(mechanical.ramps,2);assert(wind.target===0&&skid.target===0);
c.route=[];c.damage=100;c.telemetry.speed=120;c.telemetry.gear++;c.velocity=0;
sounds.tick();assert(wind.target===0&&gravel.target===0&&skid.target===0,"Totaled car cannot use stale movement");
assert.equal(mechanical.ramps,2,"Totaled car cannot replay a stale shift");
c.damage=0;c.telemetry.speed=120;c.telemetry.handbrake=false;c.velocity=0;sounds.tick();
assert(wind.target===0&&skid.target===0,"Stationary car cannot use stale movement");
c.velocity=30;sounds.tick();assert(wind.target>0);
c.aid.open=true;sounds.tick();
assert(gains.slice(1).every(g=>g.gain.target===0),"Roadside help pauses all effects");
sounds.crash(30);assert.equal(impact.ramps,0,"Crash is muted with roadside help open");
c.aid.open=false;sounds.tick();c.s.car=false;sounds.tick();assert.equal(mechanical.ramps,3);
sounds.crash(15);assert.equal(impact.ramps,1);
sounds.indicator(false,8);sounds.indicator(true,8);sounds.indicator(true,8);sounds.indicator(false,80);assert.equal(click.ramps,1);
c.s.car=true;c.velocity=2;c.steerNow=-.65;c.clock=.3;lampTick(.2);
assert(!car.userData.lamps.amber.x&&!car.userData.lamps.amber.y&&playerClick.ramps===0,"Steering alone never signals");
c.emptyTank=true;lampTick(.01);
assert(car.userData.lamps.amber.x&&car.userData.lamps.amber.y);
assert.equal(playerClick.ramps,1,"Player hazard clicks on its visual rising edge");
lampTick(.01);assert.equal(playerClick.ramps,1,"Same frame phase does not repeat the click");
c.clock=.6;lampTick(.02);assert(!car.userData.lamps.amber.x);
assert.equal(playerClick.ramps,2,"Visual falling edge clicks without a new control");
c.clock=.86;lampTick(.01);
assert(car.userData.lamps.amber.x&&car.userData.lamps.amber.y);
assert.equal(playerClick.ramps,3,"Existing player hazard lights share the player channel");
assert.equal(click.ramps,1,"Player visual edges do not affect roadside hazards");
c.aid.open=true;c.clock=1.41;lampTick(.01);assert.equal(playerClick.ramps,3,"Roadside help mutes player indicator");
c.aid.open=false;
c.document.hidden=true;c.document.visibilitychange();assert(gains.slice(1).every(g=>g.gain.target===0));
sounds.crash(30);assert.equal(impact.ramps,1);
c.document.hidden=false;c.optionsPanel.open=true;sounds.crash(30);sounds.tick();assert.equal(impact.ramps,1);
console.log("PASS driving effects: #69 production asphalt, gravel roads, forest tracks and grass; gesture, noise graph reuse, motion, actual player/roadside signal edges and mute");
