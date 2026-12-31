// Game balance values in metres per second, not manufacturers' specifications.
const scooters = [
  {name:"Aprilia SR 50", style:0, paint:0xf23937, accent:0xffffff, price:350, speed:18, accel:7, turn:2.6, detail:"50 cm³  •  Linnasõit  •  Väike pöörderaadius"},
  {name:"Yamaha Aerox 77BR", style:1, paint:0x225ceb, accent:0xffe725, price:850, speed:27, accel:11, turn:2.3, detail:"77 cm³  •  Big Racing  •  Kiire start"},
  {name:"Aprilia SR 77BR", style:2, paint:0x222434, accent:0x39fcb0, price:1200, speed:30, accel:10, turn:2.55, detail:"77 cm³  •  Big Racing  •  Kurvilistele teedele"},
  {name:"Piaggio Zip 88BR", style:3, paint:0xb63bfc, accent:0x61edff, price:1600, speed:32, accel:15, turn:2.4, detail:"88 cm³  •  Big Racing  •  Parim kiirendus"},
  {name:"Aprilia SR 88BR", style:4, paint:0xff5414, accent:0x191c29, price:2100, speed:37, accel:13, turn:2.1, detail:"88 cm³  •  Big Racing  •  Suurim tippkiirus"},
];
// On the western edge of Kärdla, with the front towards the road.
const shopPlan = quarterPlan(673,271,2,{}), dealer = shopPlan.at(0,9.55);
let shopping = false, selection = 0, scooterLean = 0;
const displays = [], porchScooters = [], mounts = [], pedalParts = [];
function scooterSave(g) {
  const garage = scooters.map((_,i)=>i).filter(i=>Array.isArray(g.garage) && g.garage.includes(i));
  return {garage, chosen:garage.includes(g.chosen) ? g.chosen : garage[0] ?? null};
}
function ridingScooter() {
  return s.scooter && !s.car && !s.ride && !s.foot && scooters[s.chosen];
}
// The shop after its reference drawing: 11.8 m wide with a sign wall and a porch.
function buildDealer() {
  const w=11.8, d=6.5, wood=0xa8693a, green=0x2c5a45, metal=0x353b40, S=surfaces;
  const one=shopPlan, {x,z}=one;
  one.level=Math.max(...[-1,0,1].flatMap(a=>[-1,0,1].map(b=>ground(...one.at(a*6,b*4)))));
  const picture=(u,y,v,a,h,paint,glow)=>{ const [p,q]=one.at(u,v); board(p,one.level+y,q,a,h,paint,glow,one.turn); };
  const pipe=new T.CylinderGeometry(.5,.5,1,12);
  const put=(geo,tone,u,y,v,a,h,b,skin)=>fixed(geo,tone,x+u,y,z+v,a,h,b,0,skin);
  const on=(side,draw)=>{ plan=quarterPlan(x,z,one.quarter+side,{level:one.level}); draw(side%2 ? w/2 : d/2, side%2 ? d : w); plan=one; };
  plan=one;
  put(cube,0x9a968c,0,-.1,.65,w+.4,.5,d+1.7,S.concrete);
  put(cube,green,0,1.6,0,w,3,d,S.planks);
  for(const side of [0,1,2,3]) on(side,(v,a)=>{ for(let u=-a/2+.2;u<a/2;u+=.4) put(cube,0x274f3d,u,1.6,v,.05,3,.05); });
  for(const a of [-1,1]) for(const b of [-1,1]) put(cube,wood,a*w/2,1.6,b*d/2,.2,3,.2);
  // One sloping roof, 3.9 m behind the sign wall and 3.1 m at the back.
  const slope=slab([[[-.5,0,.5],[.5,0,.5],[.5,1,-.5],[-.5,1,-.5]]],1);
  fixed(slope,green,x,3.1,z,w,.8,d,pi,S.planks);
  fixed(homeShapes.lean,metal,x,3.1,z-.15,w+.5,.86,d+.3,pi,S.metal);
  for(let u=-5.8;u<6;u+=.58) fixed(homeShapes.lean,0x2a2f33,x+u,3.16,z-.15,.04,.86,d+.3,pi);
  for(const [u,v,h] of [[-3,-1.2,.7],[2.6,-.6,1]]) put(pipe,metal,u,3.6+h/2,v,.24,h,.24);
  // Sign wall.
  put(cube,green,0,3.45,d/2,w+.1,.75,.2,S.planks);
  put(cube,metal,0,3.85,d/2,w+.24,.08,.32);
  put(cube,green,0,3.8,d/2+.06,7.3,1.3,.24,S.planks);
  put(cube,metal,0,4.48,d/2+.06,7.44,.08,.38);
  picture(0,3.82,d/2+.2,7,1.16,(g,W,H)=>{
    g.fillStyle="#24503d";g.fillRect(0,0,W,H);
    g.fillStyle="#f0ead6";g.textAlign="center";g.textBaseline="middle";
    g.font="900 "+H*.42+"px Arial";g.fillText("KÄRDLA • AUTOD JA ROLLERID",W/2,H*.38,W*.94);
    g.font="700 "+H*.22+"px Arial";g.fillText("MÜÜK • RENT • HOOLDUS",W/2,H*.76,W*.7);
  },.3);
  // Porch.
  fixed(homeShapes.lean,metal,x,2.9,z+d/2+.62,w+.6,.42,1.7,0,S.metal);
  put(cube,wood,0,2.8,d/2+1.2,w+.1,.2,.16,S.planks);
  for(const u of [-5.8,-1.95,1.95,5.8]) put(cube,wood,u,1.45,d/2+1.2,.18,2.7,.18,S.planks);
  put(cube,0xffffff,0,2.72,d/2+.7,.5,.06,.16,lampMaterial);
  // Shop windows with shelves and helmets behind the glass.
  const goodsPicture=(g,W,H)=>{
    const warm=g.createLinearGradient(0,0,0,H);warm.addColorStop(0,"#f3dcae");warm.addColorStop(1,"#7a6248");
    g.fillStyle=warm;g.fillRect(0,0,W,H);
    for(let row=0;row<4;row++){
      const y=H*(.24+row*.2);
      for(let i=0;i<9;i++){
        const u=W*(.08+i*.105);
        g.fillStyle=["#1d2227","#b5302b","#ece7da","#2c5fa8","#d99a26"][(i*3+row)%5];
        if(row<2){ g.beginPath();g.arc(u,y-H*.055,H*.058,0,7);g.fill();g.fillStyle="#0b0f13";g.fillRect(u-H*.03,y-H*.075,H*.075,H*.032); }
        else g.fillRect(u-W*.035,y-H*(.07+.05*((i*7+row)%3)/2),W*.07,H*.13);
      }
      g.fillStyle="#5d4128";g.fillRect(0,y,W,H*.022);
    }
    g.fillStyle="rgba(190,215,225,.2)";g.beginPath();g.moveTo(W*.1,0);g.lineTo(W*.42,0);g.lineTo(W*.2,H);g.lineTo(-W*.12,H);g.fill();
  };
  for(const f of [-1,1]){
    put(cube,wood,f*3.85,1.55,d/2+.03,3.4,2.3,.12,S.planks);
    picture(f*3.85,1.55,d/2+.1,3.16,2.06,goodsPicture,.35);
    put(cube,0x2b2f31,f*3.85,1.55,d/2+.1,.05,2.06,.05);
  }
  put(cube,wood,0,1.4,d/2+.03,2.3,2.55,.12,S.planks);
  for(const f of [-1,1]){
    put(cube,0x24292c,f*.52,1.33,d/2+.07,1,2.35,.1);
    put(cube,0xffffff,f*.52,1.4,d/2+.1,.8,1.95,.07,paneMaterial);
    put(cube,0xb9bec0,f*.12,1.3,d/2+.17,.04,.7,.04);
  }
  on(1,v=>{ windowAt(x-1.2,1.55,z+v+.02,1.3,1.9,wood,0); windowAt(x+1.6,2.35,z+v+.02,1.4,.55,wood,1); });
  on(3,v=>windowAt(x,2.35,z+v+.02,1.4,.55,wood,1));
  on(2,v=>{ put(cube,wood,.6,1.2,v+.03,1.25,2.3,.12,S.planks);put(cube,0x50565a,.6,1.17,v+.07,1,2.1,.1);put(cube,0x9a968c,.6,.05,v+.6,1.8,.2,1.1,S.concrete);
    windowAt(x-1.6,2.1,z+v+.02,.8,.6,wood,0);windowAt(x-4,2.1,z+v+.02,1.6,.6,wood,1); });
  obstacles.push(planBox(one,0,0,w/2+.25,d/2+.3));
  for(const f of [-1,1]) obstacles.push(planBox(one,f*3.9,d/2+.9,2.1,.7));
  plan=null;
  // Yard: a way in from the road, room to park, low stone walls and trees.
  const toRoad=u=>{ let v=13; while(v<40 && offRoad(...one.at(u,v))>2.6) v++; return v; };
  driveway(one,1.5,5,16.5,6.2);
  driveway(one,1.5,16,toRoad(1.5),3);
  driveway(one,-8,-5,toRoad(-8),1.7);
  stoneWall(one,-10.6,-6.4,-10.6,14.5);
  stoneWall(one,-10.6,-6.4,10.6,-6.4);
  stoneWall(one,10.6,-6.4,10.6,14.5);
  for(const [u,v,type,h] of [[-9.4,-5,2,5.4],[8.6,-4.6,2,6],[8.8,1.5,3,1.3],[9,4.4,3,1.1]]) { const [p,q]=one.at(u,v); yardTrees.push({x:p,z:q,type,h,turn:u*3}); }
}
function setupScooters() {
  Object.assign(s,scooterSave(s));
  if (!ridingScooter()) s.scooter=false;
  const [x,z]=shopPlan.at(0,6.55), y=ground(x,z);
  for (const [i,u,turn] of [[0,-4.4,1.2],[1,3.2,.5],[4,4.5,.5]]) {
    const m=makeScooter(scooters[i]);
    const [p,q]=shopPlan.at(u,4.15);
    m.position.set(p,shopPlan.level+.16,q);
    m.rotation.y=turn+shopPlan.turn;
    scene.add(m);
    porchScooters.push(m);
  }
  model(scene,new T.CylinderGeometry(1.65,1.7,.15,48),0x212937,x,y+.08,z);
  model(scene,new T.CylinderGeometry(1.68,1.68,.04,48),new T.MeshBasicMaterial({color:0x50ffbe}),x,y+.11,z);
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
    yaw=camYaw=pi-shopPlan.turn;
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
      if (s.car) return say("G   Välju autost ja vajuta O.");
      selection=s.chosen ?? 0;
      shopping=true;
      velocity=0;route=[];keys={};
      return;
    }
    if (s.scooter) {
      clearWheelie();
      s.scooter=false;s.foot=true;velocity=0;route=[];save();
      return;
    }
    if (s.chosen==null) return say("O   Sõida Kärdla rolleripoodi.");
    if (s.car) return say("G   Välju esmalt autost.");
    if (breakingOut()) return say("Vangla hoovist pead jalgsi välja saama.");
  }
  clearWheelie();
  s.scooter=true;s.ride=s.foot=false;
  route=[];velocity=0;keys={};
  save();bell();
  say(scooters[s.chosen].name+"   •   W + U tagarattal   •   G maha");
}
function driveScooter(turn,gas,dt) {
  const spec=ridingScooter();
  const dirt=offRoad(s.x,s.y)>4.5 && !paved(s.x,s.y);
  const target=keys[" "]?0:gas<0?-3:gas*spec.speed*(dirt ? .62 : 1);
  const force=keys[" "]?26:gas*velocity<0?19:!gas?5:velocity>target?12:spec.accel;
  velocity+=Math.sign(target-velocity)*Math.min(Math.abs(target-velocity),force*dt);
  yaw+=turn*wheelieSteering()*spec.turn*dt*Math.max(-1,Math.min(1,velocity/2))/(1+Math.abs(velocity)*.035);
}
// Balance about the rear axle. The steering response falls as the tyre lifts.
// No saved pose: a newly borrowed or recalled bike always starts level.
const wheelie = { angle: 0, rate: 0, vehicle: null };
function wheelieSteering() {
  return 1 - .78 * T.MathUtils.smoothstep(wheelie.angle, 0, .56);
}
function clearWheelie() {
  const frame = wheelie.vehicle?.userData.frame;
  if (frame) {
    frame.rotation.x = 0;
    frame.position.set(0, 0, 0);
  }
  wheelie.vehicle = null;
  wheelie.rate = wheelie.angle = scooterLean = 0;
}
function poseWheelie(kit, dt) {
  const own = kit === saddles.shopScooter;
  const vehicle = own ? mounts[s.chosen] : kit?.bike ? myCar : null;
  if (vehicle !== wheelie.vehicle) clearWheelie();
  if (!vehicle) return;
  wheelie.vehicle = vehicle;
  const brake = keys[" "] || keys.s || keys.arrowdown;
  const pull = keys.u && (keys.w || keys.arrowup) && !brake && !route.length && !shopping;
  const speed = T.MathUtils.smoothstep(velocity, 1.8, 6);
  const target = pull ? speed * (keys.shift ? .72 : .57) : 0;
  // Damped pitch spring in small fixed-size substeps, also on slow frames.
  const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const stiffness = brake ? 205 : target ? 68 : 92;
    wheelie.rate += ((target - wheelie.angle) * stiffness - wheelie.rate * (brake ? 23 : 13)) * h;
    wheelie.angle += wheelie.rate * h;
    if (wheelie.angle < 0 || (!target && wheelie.angle < .001)) wheelie.angle = wheelie.rate = 0;
  }
  const { angle } = wheelie, { frame, wheels } = vehicle.userData;
  if (own) {
    const turn = +(!!(keys.a || keys.arrowleft)) - +(!!(keys.d || keys.arrowright));
    const tilt = turn * (prefs.invert ? -1 : 1) * Math.min(.4, Math.abs(velocity) * .018) * wheelieSteering();
    scooterLean += (tilt - scooterLean) * (1 - Math.exp(-8 * dt));
    avatar.rotation.z = scooterLean;
  }
  // Apply T(axle) * Rx(pitch) * T(-axle) in the vehicle's local space.
  // Rider and chassis share the same transform, even on a sloped ramp.
  const axle = own ? wheels[1].position : wheels[1].wheel.parent.position;
  const dy = axle.y * (1 - cos(angle)) + axle.z * sin(angle);
  const dz = axle.z * (1 - cos(angle)) - axle.y * sin(angle);
  if (frame) {
    frame.rotation.x = angle;
    frame.position.set(0, dy, dz);
  }
  avatar.translateY(dy);
  avatar.translateZ(dz);
  avatar.rotateX(angle);
}
function animateScooters(dt) {
  const spec=ridingScooter();
  for(const p of pedalParts) p.visible=!spec;
  for(const m of porchScooters) m.visible=dist(...dealer)<90;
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
    const [p,q]=shopPlan.at(0,10);
    camera.position.set(p,y+1.42,q);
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
