// Pick a stretch of country road with dry, unobstructed verges on both sides.
const wildlife = (() => {
  const animals = [], smoke = [];
  let delay = 120, warning = 0;
  function setup() {
    for (const moose of [true,false,false]) {
      const model = makeWildAnimal(moose);
      scene.add(model);
      model.visible = false;
      animals.push({ model, moose });
    }
    for (let i=0;i<6;i++) {
      const puff = model(scene,round,new T.MeshBasicMaterial({color:0xb8bec1,transparent:true,depthWrite:false}),0,0,0);
      puff.visible=false;
      smoke.push(puff);
    }
  }
  // Check the whole animal, including the first stride before it is drawn.
  const viewVolume=new T.Frustum(), projection=new T.Matrix4(), body=new T.Sphere(new T.Vector3(),2.6);
  function hidden(x,z){
    camera.updateMatrixWorld();
    viewVolume.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    body.center.set(x,ground(x,z)+1,z);
    return !viewVolume.intersectsSphere(body);
  }
  function crossing() {
    const sites=[];
    for (const [x,z,u,v,len] of segments) {
      if (len<12) continue;
      for(let n=6;n<len;n+=18) {
        const a=x+u*n/len, b=z+v*n/len, d=dist(a,b);
        if(d<34 || d>105 || Math.hypot(a-754,b-255)<65) continue;
        const ahead=((a-s.x)*sin(yaw)-(b-s.y)*cos(yaw))/d;
        if(ahead<.53 || places.some(([p,q])=>Math.hypot(p-a,q-b)<24)) continue;
        sites.push([a,b,-v/len,u/len]);
      }
    }
    while(sites.length) {
      const [x,z,u,v]=sites.splice(Math.floor(Math.random()*sites.length),1)[0];
      const left=hidden(x-u*12,z-v*12),right=hidden(x+u*12,z+v*12);
      if(!left&&!right)continue;
      let clear=true;
      for(let n=-15;n<=15;n++) {
        const a=x+u*n,b=z+v*n;
        if(!dryGround(a,b)||rampHeight(a,b)>0||(s.car&&inShop(a,b))||
          obstacles.some(([cx,cz,w,d])=>Math.abs(cx-a)<w+1 && Math.abs(cz-b)<d+1)){clear=false;break}
      }
      if(clear)return [x,z,u,v,left&&right ? 0 : left ? 1 : -1];
    }
  }
  function spawn(site) {
    const [x,z,u,v,side]=site, sign=side||(Math.random()<.5?-1:1);
    const group=Math.random()<.4 ? [animals[0]] : animals.slice(1,Math.random()<.4 ? 3 : 2);
    const pace=group[0].moose?4.7:6.2;
    for(const [i,a] of group.entries()){
      Object.assign(a,{x,z,u:u*sign,v:v*sign,along:-12,wait:i*.82,speed:pace,hit:false});
      a.model.rotation.y=Math.atan2(a.u,a.v);
    }
  }
  function tick(dt) {
    const driving=s.car && !myCar.userData.kit?.bike;
    const damage=driving?carDamage():0;
    smoke.forEach((p,i)=>{
      p.visible=damage>=50;
      if(!p.visible)return;
      const t=(clock*.72+i/smoke.length)%1;
      p.position.set(s.x+sin(yaw)*1.45+t*.4,myCar.position.y+1+1.8*t,s.y-cos(yaw)*1.45+.12*cos(i));
      p.scale.setScalar(.07+t*.35);
      p.material.opacity=(1-t)*damage*.004;
    });
    if(!intro && !craft && !mapOpen && Math.abs(velocity)>4 && (delay-=dt)<=0){
      const site=crossing();
      if(site){spawn(site);delay=240+Math.random()*300}
      else delay=1.5;
    }
    for(const a of animals){
      if(a.wait===undefined || (a.wait-=dt)>0)continue;
      // A following deer may start after the player has turned the camera.
      if(a.along===-12&&!hidden(a.x-12*a.u,a.z-12*a.v)){a.wait=undefined;continue}
      a.along+=a.speed*dt;
      const m=a.model, x=a.x+a.u*a.along,z=a.z+a.v*a.along;
      if(a.along>13||dist(x,z)>170){m.visible=false;a.wait=undefined;continue}
      m.visible=true;
      m.position.set(x,ground(x,z),z);
      m.userData.stride(12+a.along,a.speed,clock);
      if(!driving || a.hit || ride.air>.95 || route.length || intro)continue;
      const dx=x-s.x,dz=z-s.y, front=dx*sin(yaw)-dz*cos(yaw), side=dx*cos(yaw)+dz*sin(yaw);
      const speed=Math.hypot(velocity,ride.side);
      if(front>0 && front<50 && Math.abs(side)<10 && speed>5)warning=clock+.5;
      if(speed<1 || Math.abs(front)>2.55 || Math.abs(side)>(a.moose?1.65:1.28))continue;
      a.hit=true;
      a.speed=9;
      const loss=Math.min(100,Math.round((a.moose?30:15)+speed*speed*(a.moose ? .24 : .15)));
      jobImpact(speed);
      damageCar(loss,a.moose?"Põder teel":"Metskits teel");
      velocity*=.24;
      ride.side*=.3;
      ride.push=-14;
      warning=0;
    }
  }
  function hud(W,H){
    if(!s.car)return;
    if(clock<warning)shade("⚠  Metsloom teel! Pidurda!",W/2,H*.22,24,ui.gold,"center");
  }
  return {setup,tick,hud,animals,spawn,crossing};
})();
function savedDamage(data) {
  return Object.fromEntries(Object.entries(data||{}).filter(([plate,v])=>plate.length<=24 && Number.isInteger(v) && v>0 && v<=100).slice(-80));
}
function carDamage(){
  return s.damage?.[myCar.userData.look?.[1]] || 0;
}
function damageCar(amount,reason) {
  const before=carDamage(), total=Math.min(100,before+amount);
  if(before<100 && total===100)community.wreck(myCar.userData.look[1]);
  (s.damage??={})[myCar.userData.look[1]]=total;
  if(total===100){route=[];velocity=ride.side=ride.spin=0}
  banner={top:reason,low:"Kahju "+total+"%   •   Peatu ja vajuta 9",until:clock+4,bad:true};
  bell();
  save();
}
function repairCar(){
  // The free roadside fix gets the car moving. The garage does the rest.
  const plate=myCar.userData.look[1];
  openBench({service:true,prop:"wheel",text:"Teeabi • "+plate},()=>{
    s.damage[plate]=25;
    banner={top:"Auto sõidab jälle",low:"Kahju 25%   •   Garaaž parandab lõpuni",until:clock+3};
    bell();save();
  });
}
