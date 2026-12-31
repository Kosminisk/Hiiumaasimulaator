// Fishing from the bank at Lehtma. The jetty starts on the sand and reaches
// over the water. Keep the land target accessible to the route planner.
let angling, pitsu;
function setupAngling() {
  const [x,z] = fishingBank, deck = ground(x,z) + .04;
  const pier = new T.Group(), gear = new T.Group(), fish = new T.Group();
  scene.add(pier, gear);
  pier.position.set(x+1,deck,z);
  for (let n=0; n<23; n++) {
    model(pier,cube,n%3===0 ? 0x987655 : 0xba946d,n*.31,-.055,0,.303,.11,2.4);
  }
  for(const a of [.3,3.5,6.7]) for(const f of [-1,1]) {
    model(pier,trunk,0x684b3e,a,-.55,f*1.12,.084,1.9,.084);
    model(pier,trunk,0xfffcde,a,.36,f*1.12,.087,.11,.087);
  }
  // The rod and line change endpoints as the fish is reeled onto the quay.
  const rodMesh = model(gear,trunk,0x253343,0,0,0,.021,1,.021);
  const line = model(gear,trunk,0xeeeee5,0,0,0,.006,1,.006);
  const bobber = model(gear,round,0xff3f18,0,0,0,.078,.135,.078);
  gear.add(fish);
  model(fish,round,0x979c5d,0,0,0,.12,.27,.078);
  for(let n=-2;n<=2;n++)model(fish,round,0x394b39,.045,n*.067,0,.068,.015,.082);
  for(const f of [-1,1]){
    model(fish,round,0x101926,.012,.16,f*.06,.023,.023,.018);
    model(fish,round,0xef7221,f*.06,-.29,0,.054,.127,.035).rotation.z=f*.5;
  }
  gear.visible=false;
  angling={gear,fish,bobber,line,rodMesh,up:new T.Vector3(0,1,0)};
}
function fishFromShore(step) {
  const {gear,fish,bobber,line,rodMesh,up}=angling;
  gear.visible=!!(step?.fish && atWork() && !craft && s.foot && !intro && !phone);
  if (!gear.visible) return;
  const t=drive.work/step.work, reel=smooth(.68,.98,t);
  if (t && !firstPerson) {
    // Look along the jetty from the side so the float and catch stay in frame.
    camera.position.set(s.x-.9,2.1,s.y+4.4);
    camera.lookAt(s.x+2.6,.69,s.y);
    cameraHeight=null;
  }
  const {arm,fore}=hero.userData.limbs[1];
  arm.rotation.x=.54;
  fore.rotation.x=.83;
  const grip=fore.localToWorld(new T.Vector3(0,-.32,-.02));
  const tip=grip.clone().add(new T.Vector3(2.8-reel,1.2+reel+.08*sin(clock*6),0));
  const end=bobber.position.set(fishingBank[0]+9.5-6.5*reel,SEA+.13+.064*cos(clock*5)+1.85*reel,fishingBank[1]+.17*sin(clock*4));
  function link(mesh,a,b){
    mesh.position.lerpVectors(a,b,.5);
    mesh.scale.y=a.distanceTo(b);
    mesh.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
  }
  link(rodMesh,grip,tip);
  link(line,tip,end);
  fish.visible=reel>0;
  fish.position.copy(end);
  fish.position.y-=.35;
  fish.rotation.z=.35*sin(clock*17);
}

function makeDog(){
  const dog=new T.Group(), tail=new T.Group(), paws=[];
  scene.add(dog);
  const fur=0xb9682d, dark=0x5d3426, cream=0xffe6c6;
  const coat=(c,x,y,z,w,h,d)=>model(dog,round,c,x,y,z,w,h,d);
  coat(fur,0,.43,0,.18,.21,.38);
  coat(cream,0,.43,.23,.157,.18,.164);
  coat(0xd52f32,0,.57,.23,.186,.06,.18);
  coat(fur,0,.696,.28,.211,.202,.193);
  coat(cream,0,.65,.436,.132,.093,.122);
  coat(0x291e1a,0,.68,.541,.058,.046,.039);
  coat(0xf38173,0,.586,.501,.043,.061,.022);
  for(const f of [-1,1]){
    coat(dark,f*.179,.697,.258,.081,.19,.093).rotation.z=f*.26;
    coat(0x1e1713,f*.09,.75,.445,.024,.027,.02);
    for(const j of [-1,1]){
      const thigh=new T.Group();
      dog.add(thigh);
      thigh.position.set(f*.113,.39,j*.202);
      model(thigh,round,fur,0,-.143,0,.063,.21,.069);
      model(thigh,round,cream,0,-.325,.022,.071,.061,.096);
      paws.push([thigh,j*f]);
    }
  }
  dog.add(tail);
  tail.position.set(0,.49,-.28);
  rod(tail,fur,[0,0,0],[0,.225,-.27],.045);
  rod(tail,cream,[0,.225,-.27],[0,.31,-.34],.043);
  dog.visible=false;
  return {dog,tail,paws,stride:0,detour:0};
}

const dogTurns = [0,.8,-.8,1.5,-1.5];
function updateCompanions(dt) {
  const step = drive?.steps[drive.step];
  fishFromShore(step);
  if (!step?.dog) {
    if(pitsu)pitsu.dog.visible=false;
    return;
  }
  pitsu ??= makeDog();
  const {dog,tail,paws}=pitsu, p=dog.position;
  if(!dog.visible) { p.set(755,0,259); pitsu.detour=0; }
  dog.visible=true;
  const d=dist(p.x,p.z);
  const travel=drive.step && !craft && s.foot ? Math.min(dt*10.4, Math.max(0,d-1.24)) : 0;
  if(d>.1) dog.rotation.y=Math.atan2(s.x-p.x,s.y-p.z);
  if(travel){
    // Follow at heel and try either side of a corner before catching up.
    pitsu.detour+=dt;
    for(const turn of dogTurns){
      const x=p.x+travel*sin(dog.rotation.y+turn),z=p.z+travel*cos(dog.rotation.y+turn);
      if(!dryGround(x,z)||blocked(x,z)) continue;
      if(!turn) pitsu.detour=0;
      p.x=x;p.z=z;
      break;
    }
    // Also catch up when a short wall keeps Pitsu turning in place.
    if(d>10 || pitsu.detour>2.5){
      p.set(s.x,0,s.y);
      pitsu.detour=0;
    }
    pitsu.stride+=travel*6;
  } else pitsu.detour=0;
  p.y=ground(p.x,p.z)+.09;
  tail.rotation.z=.81*sin(clock*10);
  for(const [paw,side] of paws) paw.rotation.x=travel ? side*.63*sin(pitsu.stride) : 0;
}
