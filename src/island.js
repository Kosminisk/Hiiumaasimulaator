// Album games remain opt-in for old saves. Normal 3D play never opens a puzzle.
let classicMode = location.hash === "#classic";
function storyRange() { return s.story === 0 ? 13 : 5; }

// The garage building moves off the road when town() lays out the village.
// Both the phone and J use the same painted service bays at its actual doors.
const garageStop = [];
const garageRoom = { x: 0, z: 0, box: null, door: null, swing: 0, lit: [] };
function inGarage(x = s.x, z = s.y) {
  return Math.abs(x - garageRoom.x) < 7.7 && Math.abs(z - garageRoom.z) < 3.7;
}
// Towing, repairs and the map pin also work on the yellow lines in front.
function inGarageBay() {
  const [x,z] = garageStop;
  return (Math.abs(s.x-x) <= 3.8 && Math.abs(s.y-z) <= 2.7) || inGarage();
}
// Runs after all scenery is placed, so the GPS and the planting still treat the house as one block.
// The walls reach out to the old block (8.5 by 4.7): thin ones could be skipped in one frame at speed.
function garageWalls() {
  const { x, z } = garageRoom;
  obstacles.splice(obstacles.indexOf(garageRoom.box), 1,
    [x, z - 4.25, 8.5, 0.45], [x - 8.15, z, 0.35, 4.7], [x + 8.15, z, 0.35, 4.7], [x - 7.5, z + 4.25, 1, 0.45], [x + 4.4, z + 4.25, 4.1, 0.45]);
  // Swept like trunks, so not even a long frame carries a car past them.
  for (const [u, v, a, b] of [[0, -3.9, 8, 0], [-7.9, 0, 0, 4], [7.9, 0, 0, 4], [-7.25, 3.9, 0.75, 0], [4.15, 3.9, 3.85, 0]]) solidFence(x + u, z + v, a, b);
}
// The door rolls up for anyone coming close and stays open while the player or their car is there.
function animateGarage(dt) {
  const near = (x, z) => Math.abs(x - garageRoom.x + 3.1) < 6 && z - garageRoom.z > -4 && z - garageRoom.z < 14;
  const open = near(s.x, s.y) || inGarage() || (!s.car && s.carAt && (near(...s.carAt) || inGarage(...s.carAt)));
  garageRoom.swing = Math.max(0, Math.min(1, garageRoom.swing + (open ? dt : -dt) * 1.4));
  garageRoom.door.scale.y = 1 - 0.93 * garageRoom.swing;
  // The room stays lit after dark, like the car salon.
  for (const material of garageRoom.lit) material.emissiveIntensity = 1 + 12 * paneMaterial.emissiveIntensity;
}

function islandKey(k) {
  if (race || !renderer) return;
  phone = false;
  if (k === "v") {
    roadside.track();
    return;
  }
  if (k !== "j") return;
  if (!inGarage()) return say(inGarageBay() ? "Sõida autoga garaaži sisse." : "Tuuni autot ainult Pompsude garaažis. Otsi kaardilt garaaži.");
  if (!s.car || myCar.userData.kit?.bike) return say("Istu autosse, et töökotta minna.");
  if (Math.abs(velocity) > 0.1 || Math.abs(ride.side) > 0.1 || ride.air > 0.1 || route.length) return say("Peatu enne töökotta minekut.");
  openWorkshop();
}

// A call takes place even if the player never opens the phone. The marker is
// independent of the driving story so that passing drivers can help by chance.
const roadside = (() => {
  const sites = [
    [797, 267, "Kärdla"], [621, 170, "Tahkuna"], [311, 366, "Kõpu tee"],
    [749, 427, "Käina tee"], [889, 510, "Heltermaa tee"], [531, 738, "Sõru tee"],
    [133, 366, "Ristna"], [645, 265, "Kärdla tee"], [919, 340, "Lennujaama tee"],
    [520, 552, "Emmaste tee"]
  ];
  sites.forEach(widen);
  // One stray on a quiet verge. Move it to another site only out of sight.
  let stray, pasture = 3, found = false, called = false, cooldown = 0;
  function makeStray() {
    stray = new T.Group();
    stray.name = "Kadunud lammas";
    const wool = 0xeee6ce, dark = 0x47372f;
    model(stray,round,wool,0,.62,0,.39,.39,.64);
    model(stray,round,dark,0,.83,.57,.21,.24,.25);
    model(stray,round,wool,0,1,.53,.23,.13,.22);
    model(stray,round,0xc84526,0,.73,.45,.26,.09,.24);
    model(stray,cube,0xebbf55,0,.61,.65,.1,.12,.08);
    for(const side of [-1,1]){
      model(stray,round,dark,side*.24,.94,.55,.13,.06,.07);
      model(stray,round,0x151515,side*.13,.87,.75,.03,.03,.03);
      for(const end of [-1,1]) model(stray,cube,dark,side*.19,.22,end*.34,.11,.44,.12);
    }
    compact(stray);
    stray.visible=false;
    scene.add(stray);
  }
  function nearStray(){
    return stray?.visible && !found && !drive && !stars && !race && !craft && !phone && !mapOpen &&
      !s.jail && !intro && s.foot && !s.car && !s.scooter && dist(stray.position.x,stray.position.z)<3;
  }
  function reportStray(){
    if(!nearStray())return;
    found=true;cooldown=300;
    say("Karjane • Aitäh, et helistasid! Tulen kohe Maalile järele.");
    banner={top:"Kadunud lammas leitud",low:sites[pasture][2]+"  •  Helistasid kaelarihmal olnud numbril",until:clock+5};
  }
  function strayTick(dt){
    const [x,z,a]=sites[pasture].spot, d=dist(x,z);
    if(found){
      cooldown-=dt;
      if(d>150 && cooldown<=0){
        do { pasture=(pasture+3)%sites.length; } while(pasture===2);
        found=called=false;
        stray.visible=false;
        return;
      }
    }
    stray.visible=!classicMode && d<120 && (point[0]!==x || point[1]!==z);
    if(!stray.visible)return;
    stray.position.set(x,ground(x,z),z);
    stray.rotation.y=a+.18*sin(clock*2);
    if(found||drive||stars||race||craft||phone||mapOpen||s.jail||intro)return;
    if(d<16&&!called){
      called=true;
      say("Lammas tee ääres! Mine jalgsi lähemale ja vaata kaelarihma.");
    }
  }
  // One puncture on the Kõpu road. Wait until the player leaves before removing the rider.
  let cyclist, flatBike, tyreFull=false;
  function makeCyclist(){
    const [x,z,a]=sites[2].spot, seedBefore=lookSeed;
    cyclist=person(x,z,{coat:0xe98b23,hair:0x432516,legs:0x283145,cap:0x214382});
    lookSeed=seedBefore;
    flatBike=bike.clone();
    flatBike.visible=true;
    flatBike.position.set(.65,0,0);
    flatBike.children[0].scale.y=.72;
    flatBike.children[0].position.y=.34;
    cyclist.g.add(flatBike);
    cyclist.g.rotation.y=a;
    cyclist.still=true;
  }
  function nearCyclist(){
    return cyclist && !cyclist.off && !tyreFull && !classicMode && !drive && !stars && !race &&
      !craft && !phone && !mapOpen && !s.jail && !intro && dist(cyclist.g.position.x,cyclist.g.position.z)<3;
  }
  function pumpTyre(){
    if(!nearCyclist() || !s.foot || s.car || s.scooter)return;
    tyreFull=true;
    flatBike.children[0].scale.y=1;
    flatBike.children[0].position.y=.46;
    say("Rattur • Aitäh, nüüd jõuan enne pimedat Kõppu!");
    banner={top:"Rehv täis",low:"Aitasid ratturit Kõpu teel",until:clock+4};
  }
  let wreck, smoke, hazards, point, heading, elapsed = 0, phase = "waiting";
  function setup() {
    // Match the nearest curved stretch of asphalt rather than the map polyline.
    for (const site of sites) {
      let best = Infinity;
      for (const road of smoothRoads) for (let i=1;i<road.length;i++) {
        const [x,z]=road[i-1], dx=road[i][0]-x, dz=road[i][1]-z;
        const L=Math.hypot(dx,dz);
        if (!L) continue;
        const t=Math.max(0,Math.min(1,((site[0]-x)*dx+(site[1]-z)*dz)/(L*L)));
        for (const side of [-1,1]) {
          const a=x+t*dx+side*dz/L*4.8, b=z+t*dz-side*dx/L*4.8;
          const d=Math.hypot(a-site[0],b-site[1]);
          if (d>=best || !inside(a,b) || blocked(a,b) || sample(shoreGap,a,b)<5) continue;
          best=d;
          site.spot=[a,b,Math.atan2(dx,-dz)];
        }
      }
    }
    makeStray();
    makeCyclist();
    wreck=blenderCar(0xd26b21,"911 ABI","e36");
    hazards=new T.MeshBasicMaterial({color:0xffae21});
    for(const side of [-1,1])model(wreck,cube,hazards,side*.72,.76,2.24,.22,.11,.08);
    smoke=Array.from({length:9},()=>model(wreck,round,new T.MeshBasicMaterial({
      color:0x454749,transparent:true,opacity:.45,depthWrite:false
    }),0,0,0));
    reset();
  }
  function reset(){
    if(!wreck)return;
    const site=sites[(s.repairs||0)%sites.length];
    const [x,z,a]=site.spot;
    point=[x,z,site[2]];heading=a;
    cyclist.off=classicMode || site===sites[2] || tyreFull;
    elapsed=0;phase="waiting";
    placeCar(wreck,x,z,a);
  }
  function near(){
    return !!wreck && !classicMode && !mapOpen && !race && phase==="waiting" && dist(...point)<5;
  }
  function tracking(){
    return !!(point && waypoint && waypoint[0]===point[0] && waypoint[1]===point[1]);
  }
  function track(){
    if (drive) return say("Lõpeta esmalt pooleliolev töö.");
    if (phase!=="waiting") return say("Eelmine auto on teel. Uus kutse tuleb peagi.");
    if (mapOpen)toggleMap();
    setWaypoint(point[0],point[1]);
    say("Teeabi • "+point[2]+"   R   Sõida kohe");
  }
  function tick(dt){
    strayTick(dt);
    if(tyreFull && dist(cyclist.x,cyclist.z)>100)cyclist.off=true;
    elapsed+=dt;
    const [x,z]=point;
    const waiting=phase==="waiting";
    wreck.visible=!classicMode&&dist(x,z)<160;
    if(!waiting){
      vehicleSounds.indicator(false, Infinity);
      if(elapsed>8){reset();return}
      const d=Math.min(24,elapsed*elapsed);
      const a=x+sin(heading)*d,b=z-cos(heading)*d;
      if(inside(a,b)&&!blocked(a,b))placeCar(wreck,a,b,heading,dt);
      turnWheels(wreck,Math.min(2*elapsed,10)*dt,0);
      if(elapsed>5)wreck.visible=false;
      return;
    }
    const flash = elapsed % 1 < 0.48;
    hazards.color.setHex(flash ? 0xffbd20 : 0x783904);
    vehicleSounds.indicator(flash, wreck.visible ? dist(x, z) : Infinity);
    smoke.forEach((m,i)=>{
      const t=(elapsed*.45+i/smoke.length)%1;
      m.visible=true;
      m.position.set(.35*sin(i)+t*t,1+3*t,-1.35+.3*cos(i));
      m.material.opacity=(1-t)*.48;
      m.scale.setScalar(.16+t*.57);
    });
  }
  function fix(){
    if(!near()||!s.foot||s.car||craft||phone||route.length||Math.abs(velocity)>=1)return;
    openBench({prop:"wheel",text:"Paranda mootor",service:true},()=>{
      if(!near())return;
      s.money+=economy.jobs.roadside;
      s.repairs=(s.repairs||0)+1;
      phase="leaving";elapsed=0;
      smoke.forEach(m=>m.visible=false);
      if(tracking())waypoint=gps=null;
      banner={top:"Auto sõidab jälle",low:"+"+economy.jobs.roadside+" €   •   Teeabi "+s.repairs,until:clock+4};
      bell();save();
    });
  }
  function hud(W,H,showShortcut){
    if(nearCyclist()){
      const out=s.car||!s.foot||s.scooter;
      return promptRow(out?"G":"E",out?"Astu ratta juurde":"Pumpa rehv täis",W/2-140,H-282,280);
    }
    if(nearStray())return promptRow("E","Helista karjasele",W/2-140,H-282,280);
    if(phone||keysOpen||phase!=="waiting")return;
    if(near()){
      const out=s.car||!s.foot;
      promptRow(out?"G":"E",out?"Tule sõidukist välja":"Paranda mootor   +"+economy.jobs.roadside+" €",W/2-140,H-282,280);
    }else if(showShortcut&&!drive&&!stars){
      shade("V  Teeabi · "+point[2],W-30,134,13,ui.soft,"right",650);
    }
  }
  function map(mark){if(point&&phase==="waiting")mark(point[0],point[1],9,"#f89943","+")}
  return {setup,reset,tick,track,tracking,near,fix,hud,map,nearStray,reportStray,nearCyclist,pumpTyre};
})();
