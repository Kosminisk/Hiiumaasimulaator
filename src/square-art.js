// Keskväljak street furniture in world metres. The new paving is at y=.033.
function makeSquareArt() {
  const fixtures = new T.Group();
  scene.add(fixtures);
  const teal = 0x176364, cream = 0xfff1d8, steel = 0x263e48, bronze = 0xba8649;
  const gold = 0xf0af32, red = 0xcf512f, granite = 0xbfb8ab, glass = 0x75b9cb;
  const box = (...args) => model(fixtures, cube, ...args);
  const drum = new T.CylinderGeometry(1,1,1,40);
  const disk = (col,x,h,z,r,depth) => model(fixtures,drum,col,x,h,z,r,depth,r);
  const tube = (points,r,col) => {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    model(fixtures,new T.TubeGeometry(curve,points.length*2,r,6),col,0,0,0);
  };

  // A timber kiosk with a serving hatch, postcards and a map of the island.
  const k = 630.6;
  obstacles.push([k,141.12,1.43,1.14]);
  box(teal,k,1.3,141,2.77,2.53,1.96);
  box(steel,k,.14,141,2.8,.21,2);
  for (let i=-9;i<=9;i++) box(bronze,k+i*.14,.65,142,.104,.82,.055);
  for (const f of [-1,1]) {
    box(cream,k+f*1.35,1.3,142,.087,2.53,.1);
    for(let i=0;i<13;i++) box(bronze,k+f*1.39,1.29,140.13+i*.143,.047,2.19,.084);
  }
  box(steel,k-.38,1.57,142.02,1.74,1.16,.09);
  box(glass,k-.38,1.79,142.085,1.54,.59,.049);
  for (const f of [-1,0,1]) box(teal,k-.38+f*.42,1.8,142.12,.04,.62,.06);
  box(cream,k-.38,1.07,142.14,1.89,.092,.35);
  for (let i=0;i<5;i++) {
    const x=k-1.08+i*.235;
    box(cream,x,1.226,142.15,.202,.225,.019);
    box([red,teal,gold][i%3],x,1.24,142.163,.169,.16,.012);
  }
  board(k+.88,1.59,142.055,.76,1.14,(g,w,h)=>{
    g.fillStyle="#fff0ce"; g.fillRect(0,0,w,h);
    g.fillStyle="#20464d"; g.textAlign="center"; g.font="bold 162px Georgia";
    g.fillText("HIIUMAA",w/2,255,w*.9);
    g.fillStyle="#9fccc8"; g.fillRect(36,336,w-72,843);
    g.save(); g.translate(45,392); g.scale(.85,.85);
    g.fillStyle="#397861"; g.fill(sheetLand);
    for (const i of [0,4,5,6,7]) {
      const [x,z]=onSheet(places[i]);
      g.fillStyle=i===0?"#cc4e2f":"#ffdc80";
      g.beginPath(); g.arc(x,z,17,0,2*pi); g.fill();
    }
    g.restore();
    g.fillStyle="#19454c"; g.font="bold 92px Arial";
    g.fillText("OLED SIIN • KÄRDLA",w/2,h-146,w*.87);
  },.16);
  box(steel,k,2.59,141,3.04,.14,2.27);
  box(bronze,k,2.684,141,3.08,.054,2.31);
  board(k,2.355,142.06,2.41,.335,lettering("TURISMIINFO","#145655"),.32);
  for(let i=-5;i<=5;i++){
    const col=i%2 ? cream : teal;
    box(col,k+i*.26,2.18,142.23,.26,.055,.59).rotation.x=.20;
    box(col,k+i*.26,2.062,142.512,.26,.119,.052);
  }
  disk(steel,k,2.92,141,.047,.55);
  disk(teal,k,3.17,141,.39,.111).rotation.x=pi/2;
  for(const f of [-1,1]) {
    box(cream,k,3.09,141+f*.06,.097,.275,.035);
    disk(cream,k,3.33,141+f*.06,.062,.032).rotation.x=pi/2;
  }

  // Free-standing drinking fountain with a brass spout and drain.
  const tap=632.4;
  obstacles.push([tap,141.36,.24,.31]);
  disk(steel,tap,.064,141.3,.24,.062);
  disk(teal,tap,.515,141.3,.118,.91);
  disk(steel,tap,.873,141.42,.206,.078);
  disk(granite,tap,.918,141.42,.186,.018);
  disk(steel,tap,.929,141.51,.045,.009);
  tube([[tap,.94,141.24],[tap,1.16,141.24],[tap,1.205,141.36],[tap,1.14,141.467]],.027,bronze);
  disk(glass,tap,1.03,141.465,.007,.21);

  // The six nozzles point into the pool. A ballistic curve carries the spray
  // from each rim nozzle to a spreading ring on the water.
  const x=634.6, z=141.7;
  obstacles.push([x,z,1.23,1.23]);
  disk(steel,x,.115,z,1.25,.16);
  disk(granite,x,.238,z,1.21,.17);
  disk(0x298da4,x,.322,z,1.045,.014);
  model(fixtures,new T.TorusGeometry(1.13,.098,8,48),granite,x,.331,z).rotation.x=pi/2;
  disk(bronze,x,.378,z,.128,.097);
  const stream=new T.MeshStandardMaterial({color:0x9fe5ee,roughness:.16,transparent:true,opacity:.61});
  const jets=[];
  for(let i=0;i<6;i++) {
    const a=pi*i/3, u=cos(a), v=sin(a);
    const along = t=>[x+(.93-.65*t)*u,.33+.064*(1-t)+2.16*t*(1-t),z+(.93-.65*t)*v];
    disk(bronze,x+.93*u,.366,z+.93*v,.055,.08);
    tube(Array.from({length:10},(_,k)=>along(k/9)),.013,stream);
    jets.push({u,v});
  }

  // A fish-shaped spring rocker on rubber tiles beside the southern approach.
  const px=635, pz=148;
  obstacles.push([px,pz,.83,.47]);
  for(let i=-1;i<=1;i++) for(const j of [-.5,.5])
    box((j>0)!==!!i ? teal : 0x317980,px+i,.056,pz+j,.991,.046,.99);
  disk(steel,px,.113,pz,.22,.07);
  tube(Array.from({length:55},(_,i)=>[px+.123*cos(i*pi/6),.155+i*.008,pz+.123*sin(i*pi/6)]),.031,red);
  const shape=new T.Shape();
  shape.moveTo(-.77,.41);
  shape.lineTo(-.54,.74); shape.lineTo(-.77,1.05); shape.lineTo(-.29,.89);
  shape.bezierCurveTo(.12,1.02,.37,1.18,.68,.94);
  shape.bezierCurveTo(1.05,.59,.31,.43,-.29,.58);
  shape.closePath();
  const fish=new T.ExtrudeGeometry(shape,{depth:.052,bevelSize:.014,bevelThickness:.014,bevelSegments:2});
  for(const f of [-1,1]) {
    const face=pz+f*.213;
    model(fixtures,fish,gold,px,0,pz+f*.17-.026);
    disk(cream,px+.508,.888,face,.093,.028).rotation.x=pi/2;
    disk(steel,px+.518,.89,face+f*.02,.047,.019).rotation.x=pi/2;
    for(let i=0;i<3;i++) box(red,px-.17+i*.17,.749,face,.053,.29,.02).rotation.z=.22;
  }
  box(red,px-.09,.67,pz,.55,.079,.32);
  for(const h of [.46,1.075])
    rod(fixtures,steel,[px+.366,h,pz-.39],[px+.366,h,pz+.39],.035);
  box(red,px+.366,.769,pz,.094,.646,.077);
  compact(fixtures);

  const foam = new T.MeshBasicMaterial({color:0xe6fcff});
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(1,0),foam,6*7+16);
  const rings = new T.InstancedMesh(new T.RingGeometry(.9,1,24).rotateX(-pi/2),foam,6);
  scene.add(drops,rings);
  const pose = new T.Object3D();
  let elapsed=0;
  function tick(dt) {
    elapsed+=dt;
    let n=0;
    for(let i=0;i<jets.length;i++){
      const {u,v}=jets[i];
      for(let j=0;j<7;j++){
        const t=(elapsed*1.48+i*.13+j/7)%1, r=.93-.65*t;
        pose.position.set(x+r*u,.33+.064*(1-t)+2.16*t*(1-t),z+r*v);
        pose.scale.setScalar(.022);
        pose.updateMatrix();
        drops.setMatrixAt(n++,pose.matrix);
      }
      pose.position.set(x+.28*u,.335,z+.28*v);
      pose.scale.setScalar(.042+.13*((elapsed*1.68+.21*i)%1));
      pose.updateMatrix();
      rings.setMatrixAt(i,pose.matrix);
    }
    for(let i=0;i<16;i++){
      const t=(elapsed*1.08+i/16)%1, a=i*pi*.75, r=.153*t;
      pose.position.set(x+r*cos(a),.33+.096*(1-t)+4.22*t*(1-t),z+r*sin(a));
      pose.scale.set(.026,.093*(1-t)+.03,.026);
      pose.updateMatrix();
      drops.setMatrixAt(n++,pose.matrix);
    }
    drops.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true;
  }
  tick(0);
  return tick;
}
