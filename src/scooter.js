// Game balance values in metres per second, not manufacturers' specifications.
const scooters = [
  {name:"Aprilia SR 50", style:0, paint:0xf23937, accent:0xffffff, price:350, speed:18, accel:7, turn:2.6, detail:"50 cm³  •  Linnasõit  •  Väike pöörderaadius"},
  {name:"Yamaha Aerox 77BR", style:1, paint:0x225ceb, accent:0xffe725, price:850, speed:27, accel:11, turn:2.3, detail:"77 cm³  •  Big Racing  •  Kiire start"},
  {name:"Aprilia SR 77BR", style:2, paint:0x222434, accent:0x39fcb0, price:1200, speed:30, accel:10, turn:2.55, detail:"77 cm³  •  Big Racing  •  Kurvilistele teedele"},
  {name:"Piaggio Zip 88BR", style:3, paint:0xb63bfc, accent:0x61edff, price:1600, speed:32, accel:15, turn:2.4, detail:"88 cm³  •  Big Racing  •  Parim kiirendus"},
  {name:"Aprilia SR 88BR", style:4, paint:0xff5414, accent:0x191c29, price:2100, speed:37, accel:13, turn:2.1, detail:"88 cm³  •  Big Racing  •  Suurim tippkiirus"},
];
const dealer = [764,272];
let shopping = false, selection = 0, scooterLean = 0;
const displays = [], mounts = [], pedalParts = [];
function scooterSave(g) {
  const garage = scooters.map((_,i)=>i).filter(i=>Array.isArray(g.garage) && g.garage.includes(i));
  return {garage, chosen:garage.includes(g.chosen) ? g.chosen : garage[0] ?? null};
}
function ridingScooter() {
  return s.scooter && !s.car && !s.ride && !s.foot && scooters[s.chosen];
}
function setupScooters() {
  Object.assign(s,scooterSave(s));
  if (!ridingScooter()) s.scooter=false;
  const x=dealer[0], z=dealer[1]-3, y=ground(x,z);
  board(x,y+2.55,z-1.6,5.6,.68,lettering("KÄRDLA  •  AUTOD JA ROLLERID","#122639","#65ffce"),.8);
  for (const side of [-1,1]) model(scene,cube,0x243241,x+side*2.7,y+1.4,z-1.65,.1,2.85,.1);
  model(scene,new T.CylinderGeometry(1.65,1.7,.15,48),0x212937,x,y+.08,z);
  model(scene,new T.CylinderGeometry(1.68,1.68,.04,48),new T.MeshBasicMaterial({color:0x50ffbe}),x,y+.09,z);
  for (const spec of scooters) {
    const m=makeScooter(spec);
    m.position.set(x,y+.16,z);
    m.visible=false;
    scene.add(m);
    displays.push(m);
    const ride=makeScooter(spec);
    ride.visible=false;
    avatar.add(ride);
    mounts.push(ride);
  }
}
function scooterKey(k) {
  if (shopping) {
    if (k==="escape" || k==="o") shopping=false;
    if (k==="arrowleft" || k==="arrowright")
      selection=(selection+(k==="arrowleft"?-1:1)+scooters.length)%scooters.length;
    if (k!=="enter") return;
    if (!s.garage.includes(selection)) {
      if (s.money<scooters[selection].price) return;
      s.money-=scooters[selection].price;
      s.garage.push(selection);
    }
    shopping=false;
    s.chosen=selection;
    yaw=camYaw=pi;
  } else {
    if (mapOpen || race) return;
    phone=keysOpen=false;
    if (k==="o") {
      if (drive || stars) return say("Lõpeta esmalt töö või pääse politsei eest.");
      if (dist(...dealer)>5) {
        setWaypoint(...dealer);
        go(...dealer);
        return say("Kärdla rolleripood   •   Kohal vajuta O   •   X peatab");
      }
      if (s.car) return say("F   Välju autost ja vajuta O.");
      selection=s.chosen ?? 0;
      shopping=true;
      velocity=0;route=[];keys={};
      return;
    }
    if (s.scooter) {
      s.scooter=false;s.foot=true;velocity=0;route=[];save();
      return;
    }
    if (s.chosen==null) return say("O   Sõida Kärdla rolleripoodi.");
    if (s.car) return say("F   Välju esmalt autost.");
    if (breakingOut()) return say("Vangla hoovist pead jalgsi välja saama.");
  }
  s.scooter=true;s.ride=s.foot=false;
  route=[];velocity=0;keys={};
  save();bell();
  say(scooters[s.chosen].name+"   •   W gaas   •   F maha");
}
function driveScooter(turn,gas,dt) {
  const spec=ridingScooter();
  const dirt=offRoad(s.x,s.y)>4.5 && !paved(s.x,s.y);
  const target=keys[" "]?0:gas<0?-3:gas*spec.speed*(dirt ? .62 : 1);
  const force=keys[" "]?26:gas*velocity<0?19:!gas?5:velocity>target?12:spec.accel;
  velocity+=Math.sign(target-velocity)*Math.min(Math.abs(target-velocity),force*dt);
  yaw+=turn*spec.turn*dt*Math.max(-1,Math.min(1,velocity/2))/(1+Math.abs(velocity)*.035);
}
function animateScooters(dt) {
  const spec=ridingScooter();
  for(const p of pedalParts) p.visible=!spec;
  const tilt=spec ? ((keys.a||keys.arrowleft?1:0)-(keys.d||keys.arrowright?1:0))*(prefs.invert?-1:1)*Math.min(.4,Math.abs(velocity)*.018):0;
  scooterLean+=(tilt-scooterLean)*Math.min(1,dt*4);
  if(spec) avatar.rotation.z=scooterLean;
  for(let i=0;i<mounts.length;i++){
    const m=mounts[i], display=displays[i];
    m.visible=!!spec && i===s.chosen;
    if(m.visible) for(const w of m.userData.wheels) w.rotation.x=-spin/(1.45*m.userData.radius);
    display.visible=i===selection && dist(...dealer)<90;
    if(display.visible) display.rotation.y=clock*.56;
  }
  if(shopping){
    avatar.visible=false;
    const {x,y,z}=displays[selection].position;
    camera.position.set(x,y+1.42,z+3.45);
    camera.lookAt(x,y+.55,z);
  }
}
function shopHud(W,H) {
  const spec=scooters[selection], owned=s.garage.includes(selection);
  const x=W/2, y=H-170;
  box(x-315,y,630,154,ui.dark,16);
  txt("‹    "+spec.name+"    ›",x,y+34,28,ui.cream,"center",900);
  txt(spec.detail,x,y+62,18,ui.soft,"center");
  txt(Math.round(spec.speed*3.6)+" km/h   •   "+(owned?"Ostetud":spec.price+" €")+"   •   Rahakotis "+s.money+" €",x,y+91,20,ui.gold,"center");
  const action=owned?"Enter  Võta kasutusele":s.money>=spec.price?"Enter  Osta":"Puudu "+(spec.price-s.money)+" €";
  txt("← →  Vali     "+action+"     Esc  Tagasi",x,y+128,19,ui.cream,"center",700);
}
