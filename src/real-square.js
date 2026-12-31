// Kärdla Keskväljak. Local metres east and south of the fountain.
// Building outlines © OpenStreetMap contributors (ODbL), via Protomaps.
// Heights, shopfronts and the small details of the square are interpretations.
function detailKardla(group, T) {
  const { PI: pi, sin, cos, hypot } = Math;
  const steel=0x303b40, iron=0x485052, glass=0x49606b, light=0xf9f4e8, pine=0xe5bc81;
  const ash=0xbb8954, teak=0x835338, slate=0x515352, pink=0xf4b8aa, brick=0x994937;
  const cube=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,12);
  const ball=new T.IcosahedronGeometry(1,2), bead=new T.IcosahedronGeometry(1,0);
  const disc=new T.CylinderGeometry(1,1,1,48);
  const batches=new Map(), dummy=new T.Object3D(), basis=new T.Matrix4(), up=new T.Vector3(0,1,0);
  // Building collisions use the five source footprints. These smaller solids
  // sit outside them. Positions stay in metres even inside a rotated frame.
  const solids=[];
  function obstacle(x,z,r) {
    const p=new T.Vector3(x,0,z).applyMatrix4(basis);
    solids.push([p.x,p.z,r]);
  }
  const matte=new T.MeshStandardMaterial({roughness:.8});
  const metal=new T.MeshStandardMaterial({metalness:.45,roughness:.23});
  const snow=0xfffcf4, silver=0xdce6ea;
  // A local frame puts each shopfront and each row of battens on its surveyed edge.
  function frame(x=0,z=0,yaw=0) {
    basis.makeRotationY(yaw).setPosition(x,0,z);
  }
  function edge(x,z,u,v) {
    frame((x+u)/2,(z+v)/2,Math.atan2(z-v,u-x));
    return hypot(x-u,z-v);
  }
  function instance(shape,color,material=matte) {
    dummy.updateMatrix();
    if(!batches.has(shape)) batches.set(shape,{material,parts:[]});
    batches.get(shape).parts.push([new T.Matrix4().multiplyMatrices(basis,dummy.matrix),color]);
  }
  function part(shape,color,x,y,z,w,h,d,yaw=0,tilt=0,roll=0,material=matte) {
    dummy.position.set(x,y,z);
    dummy.rotation.set(tilt,yaw,roll,'YXZ');
    dummy.scale.set(w,h,d);
    instance(shape,color,material);
  }
  const box=(...args)=>part(cube,...args);
  function pole(color,x,z,h,r,base=0) {
    if(h>=1 && base===0) obstacle(x,z,r);
    part(tube,color,x,base+h/2,z,r,h,r);
  }
  const rail=new T.CylinderGeometry(1,1,1,7,1,true);
  const rod=new T.CylinderGeometry(1,1,1,6,1,true);
  function bar(color,a,b,r,shape=rod,material=matte) {
    const p=new T.Vector3(...a),q=new T.Vector3(...b);
    dummy.position.lerpVectors(p,q,.5);
    dummy.scale.set(r,p.distanceTo(q),r);
    dummy.quaternion.setFromUnitVectors(up,q.sub(p).normalize());
    instance(shape,color,material);
  }
  function mesh(geo,material,x,y,z) {
    const m=new T.Mesh(geo,material);
    m.position.set(x,y,z);
    m.applyMatrix4(basis);
    m.receiveShadow=true;
    group.add(m);
    return m;
  }
  function polygon(points,h,depth,color) {
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).rotateX(-pi/2);
    part(geo,color,0,h,0,1,1,1);
  }
  function paint(w,h,draw) {
    const canvas=document.createElement("canvas");
    canvas.width=w; canvas.height=h;
    draw(canvas.getContext("2d"));
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }
  function sign(text,bg,fg,x,y,z,w,h) {
    const width=Math.round(128*w/h);
    const map=paint(width,128,g=>{
      g.fillStyle=bg; g.fillRect(0,0,width,128);
      g.fillStyle=fg; g.font="bold 80px Arial"; g.textAlign="center"; g.textBaseline="middle";
      g.fillText(text,width/2,68,width-24);
    });
    mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z);
  }

  // Stone courses run the length of the plaza, up to the path beside Rookopli.
  const floor=paint(1024,1024,g=>{
    g.fillStyle="#99958c"; g.fillRect(0,0,1024,1024);
    let seed=812;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let row=0;row<32;row++) {
      for(let x=-32*random(); x<1024;) {
        const w=30+20*Math.floor(random()*4);
        const shade=63+random()*15-(random()<.1?10:0);
        g.fillStyle="hsl(35 9% "+shade+"%)";
        g.fillRect(x,row*32,w-1,31);
        x+=w;
      }
    }
  });
  floor.wrapS=floor.wrapT=T.RepeatWrapping;
  floor.repeat.set(1/13,1/13);
  const paving=[[-23,-31],[17,-31],[18,10],[11,20],[10,37],[5,43],[10,49],[-14,80],[-22,80]];
  const plan=new T.Shape(paving.map(([x,z])=>new T.Vector2(x,-z)));
  mesh(new T.ShapeGeometry(plan).rotateX(-pi/2),new T.MeshStandardMaterial({map:floor}),0,.075,0);
  for(const [color,...points] of [
    [0x93aa65,[-22,-5],[-14,5],[-22,19]],
    [0x81694d,[-20,20],[-13,6],[-10,22]],
    [0x83a44f,[-22,28],[-12,34],[-22,45]],
    [0x88694c,[-22,54],[-9,39],[3,46]],
    [0x93ae63,[-22,59],[1,49],[-9,62]],
    [0x899f52,[-20,65],[-10,65],[-20,78]]
  ]) {
    polygon(points,.076,.085,color);
    points.forEach(([a,b],i)=>{
      const [u,v]=points[(i+1)%points.length];
      box(0xc8c5bb,(a+u)/2,.136,(b+v)/2,hypot(u-a,v-b),.12,.18,Math.atan2(b-v,u-a));
    });
  }
  for(const [x,z,r] of [[-15,17,1.3],[-13,14,.9],[-6,46,.95],[-12,47,1.1],[-9,49,.62]]) {
    pole(teak,x,z,2.4,.09);
    part(ball,0x59793a,x,2.75,z,r,1.55*r,r);
    part(ball,0x849b4e,x+.25,3.54,z-.15,r*.83,1.27*r,r*.81);
  }
  // Low clumps of grasses in the two mulch beds.
  for(const [x,z] of [[-13,18],[-16,19],[-14,11],[-12,47],[-8,44],[-11,43]]) {
    for(let i=0;i<15;i++) {
      const t=i*2.39, r=.14+.09*(i%6);
      part(bead,i%3?0x718445:0xb8a559,x+r*cos(t),.27,z+r*sin(t),
        .13,.24+.06*(i%4),.15,t,0,.4);
    }
  }
  for(const z of [-20,-2,18,38,61,75]) {
    for(const x of (z<38?[-21,7]:[-21])) {
      pole(steel,x,z,9.2,.087);
      pole(steel,x,z,1.12,.14);
      box(steel,x+.37,9.2,z,1.28,.13,.32);
      box(snow,x+.55,9.11,z,.82,.055,.24);
    }
  }
  for(const [x,z] of [[-15,4],[-17.7,1.3],[-20.4,-1.4]]) {
    pole(iron,x,z,.36,.23);
    pole(snow,x,z,12.1,.089);
    part(ball,pine,x,12.16,z,.13,.13,.13);
    bar(light,[x+.13,1.6,z],[x+.13,12,z],.011);
  }
  function bench(x,z,yaw) {
    frame(x,z,yaw);
    for(let i=-2;i<=2;i++) obstacle(i*.49,0,.34);
    for(const q of [-1,1]) {
      box(iron,.92*q,.34,0,.1,.51,.5);
      box(iron,.92*q,.79,-.26,.08,.54,.07);
    }
    for(let i=0;i<5;i++) box(ash,0,.57,.24-i*.119,2.4,.08,.104);
    for(let i=0;i<3;i++) box(ash,0,.78+i*.13,-.25,2.4,.11,.08);
    frame();
  }
  for(const z of [1,11,26,34]) bench(6.6,z,pi/2);
  for(const z of [10,18,44,55]) bench(-7,z,-pi/2);
  // Roadside faces have distinct fronts and backs. Rotating a second face
  // keeps letters readable from either direction without mirrored text.
  function boardFace(w,h,draw) {
    const map=paint(384,Math.round(384*h/w),draw);
    return new T.MeshBasicMaterial({map,toneMapped:false});
  }
  const crossing=boardFace(.8,.8,g=>{
    g.fillStyle="#fff";g.fillRect(0,0,384,384);
    g.fillStyle="#0954a0";g.fillRect(10,10,364,364);
    g.fillStyle="#fff";g.beginPath();g.moveTo(192,35);g.lineTo(351,323);g.lineTo(33,323);g.fill();
    g.fillStyle="#172128";
    for(let i=0;i<5;i++)g.fillRect(62+54*i,293,39,19);
    g.beginPath();g.arc(176,132,19,0,2*pi);g.fill();
    g.strokeStyle="#172128";g.lineWidth=22;g.lineJoin=g.lineCap="round";
    for(const line of [[[177,163],[197,223],[169,246],[141,280]],[[196,217],[236,280]],
      [[133,211],[178,166],[226,201],[235,226]]]){
      g.beginPath();for(const [x,y] of line)g.lineTo(x,y);g.stroke();
    }
  });
  const bus=boardFace(.75,1,g=>{
    g.fillStyle="#fff";g.fillRect(0,0,384,512);
    g.fillStyle="#0954a0";g.fillRect(8,8,368,496);
    g.fillStyle="#fff";g.fillRect(40,38,304,300);
    g.fillStyle="#101922";g.beginPath();g.roundRect(57,144,270,99,15);g.fill();
    for(const x of [112,271]){g.beginPath();g.arc(x,248,20,0,pi*2);g.fill();}
    g.fillStyle="#fff";for(let i=0;i<5;i++)g.fillRect(71+i*50,157,41,43);
    g.font="bold 49px Arial";g.textAlign="center";g.fillText("Keskväljak",192,432,340);
  });
  const faces=new Map();
  function panel(mat,x,y,z,w,h) {
    box(iron,x,y,z,w+.024,h+.024,.106);
    for(const side of [-1,1]){
      dummy.position.set(x,y,z+.065*side);
      dummy.rotation.set(0,side===1?0:pi,0);
      dummy.scale.set(w,h,1);
      dummy.updateMatrix();
      if(!faces.has(mat))faces.set(mat,[]);
      faces.get(mat).push(new T.Matrix4().multiplyMatrices(basis,dummy.matrix));
    }
  }
  // OSM crossing nodes. The local z axis follows each street.
  for(const [x,z,yaw] of [[-28.59,-88.45,0],[-29.38,-55.4,-.026],
    [-29.82,7.74,-.011],[-30.13,62.37,-.068],[-19,-80.1,1.597],
    [12,-87.8,1.94],[27.06,-57.82,.87],[-45.39,74.38,.88]]){
    frame(x,z,yaw);
    for(let i=-2;i<=2;i++)box(snow,i*.97,.067,0,.5,.009,3.3);
    for(const f of [-1,1]){
      pole(iron,3.44*f,1.96*f,2.77,.048);
      panel(crossing,3.44*f,2.43,1.96*f,.8,.8);
    }
  }
  for(const [x,z,f] of [[-21.3,33.6,1],[-39.8,31.9,-1]]){
    frame(x,z);
    box(0xbab6ac,0,.046,0,3.25,.04,10.4);
    pole(iron,0,0,2.97,.055);
    panel(bus,0,2.54,0,.75,1);
    // Timetable case facing the bus bay.
    box(iron,-f*.08,1.42,0,.1,.76,.49);
    box(light,-f*.14,1.42,0,.03,.69,.43);
    for(let i=0;i<9;i++)box(i%3?iron:0x266699,-f*.161,1.69-i*.066,0,.013,.022,.35);
  }
  for(const [material,items] of faces){
    const panels=new T.InstancedMesh(new T.PlaneGeometry(),material,items.length);
    items.forEach((m,i)=>panels.setMatrixAt(i,m));
    panels.name=material===bus?"Keskväljak · peatused":"Kärdla · ülekäigurajad";
    group.add(panels);
  }
  for(const [x,z,a,b,turn] of [[-24.8,-75.9,"Rookopli","Keskväljak",0],
    [14.5,-93.3,"Uus","Keskväljak",-.36],[-36.9,85.6,"Tiigi","Hiiu",-.64]]){
    frame();
    pole(steel,x,z,3.41,.054);
    for(const [name,y,angle] of [[a,3.2,turn+pi/2],[b,2.74,turn]]){
      frame(x,z,angle);
      box(steel,0,y,0,1.94,.434,.119);
      for(const side of [0,pi]){
        frame(x,z,angle+side);
        sign(name,"#164f82","#fff",0,y,.072,1.89,.39);
      }
    }
  }
  frame();
  // Paved approaches between the zebra crossings and the square.
  for(const [z,len] of [[7.74,5.9],[62.37,6.1]])box(0xbcb8ae,-24.4,.048,z,len,.032,3.33);
  for(const z of [-18,-11,-4,15,22,45,52,70]){
    box(0x675342,-23.28,.071,z,1.55,.064,3.65);
    pole(teak,-23.28,z,3.54,.065);
    for(const f of [-1,1]){
      pole(ash,-23.28,z+f*.42,1.98,.039);
      bar(ash,[-23.28,1.86,z+f*.42],[-23.28,1.86,z],.04);
    }
  }
  // Share the campaign's birch geometry and leaf atlas instead of new models.
  if(nearTrees[2]){
    const [wood,leaves]=nearTrees[2];
    const avenue=[-18,-11,-4,15,22,45,52,70].map(z=>[-23.28,z,5.6]);
    for(const z of [-24,-14,-4,6,16,48,57,68])avenue.push([-39,z,13+2*cos(z)]);
    for(const source of [wood,leaves]){
      const mat=new T.MeshLambertMaterial({map:source.material.map,vertexColors:true,
        alphaTest:source===leaves?.42:0,side:T.DoubleSide});
      const trees=new T.InstancedMesh(source.geometry,mat,avenue.length);
      avenue.forEach(([x,z,h],i)=>{
        dummy.position.set(x,0,z);dummy.scale.setScalar(h);dummy.rotation.set(0,i*2.39,0);
        dummy.updateMatrix();trees.setMatrixAt(i,dummy.matrix);
        if(source===wood && x===-39)obstacle(x,z,.27);
      });
      trees.customDepthMaterial=source.customDepthMaterial;
      trees.castShadow=trees.receiveShadow=true;
      group.add(trees);
    }
  }
  // Fan of steel ribs with crossing streams in a shallow granite basin.
  const glint=(a,b,r)=>bar(silver,a,b,r,rail,metal);
  obstacle(0,0,3.54);
  part(disc,slate,0,.105,0,3.95,.06,3.32);
  part(disc,0xb7b9b6,0,.143,0,3.86,.037,3.24);
  part(disc.clone(),0x95afb2,0,.17,0,3.62,.023,3.01,0,0,0,metal);
  for(let i=-13;i<=13;i++) {
    const s=i/13;
    let last;
    for(let j=0;j<=16;j++) {
      const t=j/16, wave=sin(pi*t);
      const point=[(t-.5)*4.88,.18+wave*(.88+.48*sin(2*pi*t+1.6*s)),s*cos(pi*t)+.25*wave];
      if(last) glint(last,point,.04);
      last=point;
    }
  }
  const jets=[];
  const heightAt=(t,h)=>.19+.04*(1-t)+h*t*(1-t);
  for(let i=0;i<12;i++) {
    const a=pi*(i+.5)/6, start=[2.92*cos(a),.23,2.63*sin(a)];
    const rise=4.9+1.9*sin(a*3);
    jets.push({x:cos(a),z:sin(a),rise});
    let last=start;
    pole(iron,start[0],start[2],.1,.095,.15);
    for(let j=1;j<=16;j++) {
      const t=j/16, height=heightAt(t,rise);
      const point=[(2.92-1.6*t)*cos(a),height,(2.63-1.3*t)*sin(a)];
      bar(0xcbe4eb,last,point,.019);
      last=point;
    }
  }
  for(const [x,z] of [[-20.69,-11.14],[-9.77,-16.71]]) {
    pole(iron,x,z,1,.13);
    pole(steel,x,z+.2,.08,.25,.87);
    glint([x,.94,z],[x,1.24,z],.035);
    glint([x,1.24,z],[x,1.24,z+.21],.035);
    glint([x,1.24,z+.21],[x,1.19,z+.21],.035);
  }
  // Climbing pyramid and loose granite spheres south of the fountain.
  obstacle(-1.15,32.31,4.12);
  part(disc,0xd5bb96,-1.15,.095,32.31,5.25,.04,5.25);
  pole(steel,-1.15,32.31,5.9,.112);
  function knot(i,t) {
    const a=i*pi/5,r=4.15*t;
    return [-1.15+r*cos(a),.23+5.52*(1-t)*(1-.61*t),32.31+r*sin(a)];
  }
  for(let i=0;i<10;i++) for(let j=1;j<=8;j++) {
    const point=knot(i,j/8);
    bar(brick,knot(i,(j-1)/8),point,.037);
    bar(steel,point,knot(i+1,j/8),.025);
    part(bead,iron,...point,.064,.064,.064);
  }
  for(const [x,z,r] of [[4,28,.76],[4.3,35,.48],[3,38,.68],[1,39,.33],[-5,37,.58],[-6,29,.46],[1,26,.47]]) {
    obstacle(x,z,r);
    part(ball,0xa3a199,x,r*.82,z,r,r,r);
  }

  // Tourist information at the north end, OSM way 1304839791. The deck
  // extends past the stalls; the outer walls follow the 12.02 × 5.08 m site.
  frame(-10.71,-10.04);
  box(teak,0,.15,0,13.2,.15,6.6);
  // Herringbone pine boards with staggered end joints.
  const deck=paint(1024,512,g=>{
    g.fillStyle="#986938";
    g.fillRect(0,0,1024,512);
    g.translate(512,256);
    g.rotate(pi/4);
    for(let i=-48;i<=48;i++) for(let j=-12;j<=12;j++) {
      const x=14*(10*j-i), y=i*14;
      g.fillStyle=i%3?"#e9c793":"#dab481";
      g.fillRect(x,y,69,13);
      g.fillStyle=j%3?"#dfb985":"#ebcb9b";
      g.fillRect(x+70,y,13,69);
    }
  });
  mesh(new T.PlaneGeometry(13.2,6.6).rotateX(-pi/2),
    new T.MeshStandardMaterial({map:deck}),0,.23,0);
  box(ash,0,.35,0,1.66,.19,1.66,pi/4);
  box(0x563c2d,0,.453,0,1.53,.022,1.53,pi/4);
  for(const f of [-1,1]) {
    const x=f*2.39;
    pole(teak,f*.43,0,1.95,.04);
    part(ball,0x88af54,f*.43,2.1,f*.2,.49,.73,.47);
    part(ball,0x628f49,f*.5,1.76,-f*.15,.54,.52,.52);
    for(const dir of [-1,1]) {
      const z=dir*1.72;
      for(let j=0;j<25;j++) {
        const a=x+(j-12)*.125, side=z+dir*.77;
        if(dir<0 && j>5 && j<19) {
          box(pine,a,.87,side,.119,1.22,.082);
          box(ash,a,2.77,side,.119,.45,.082);
        } else box(j%4?pine:ash,a,1.62,side,dir<0?.12:.082,2.73,.083);
      }
      if(dir<0) {
        box(iron,x,2.03,z-.77,1.72,1.19,.07);
        box(glass,x,2.03,z-.82,1.58,1.07,.04);
        box(ash,x,1.46,z-.94,1.8,.082,.39);
      } else {
        box(teak,x,1.04,z-.56,3.04,.16,.53);
        for(let i=-5;i<=5;i++) box(i%2?pine:light,x+i*.24,1.26,z-.55,.19,.27,.11);
      }
      for(const q of [-1,1]) for(let i=-6;i<=6;i++) {
        const h=2.49+.037*i*dir;
        box(i%4?pine:ash,x+q*1.52,.26+h/2,z+.119*i,.077,h,.094);
      }
      box(0xe4e8e6,x,2.83,z,3.32,.098,1.95,0,-dir*.28);
      for(let i=-10;i<=10;i++) box(snow,x+i*.157,2.9,z,.032,.044,1.95,0,-dir*.28);
    }
    const a=5.03*f;
    for(const dx of [-.83,.83]) for(const q of [-1,1]) {
      const h=2.6+dx*f*.21;
      box(ash,a+dx,.26+h/2,q*2.33,.12,h,.12);
    }
    box(teak,a,1.1,0,.92,.16,4.6);
    box(0xe4e8e6,a,2.92,0,2.22,.093,5.25,0,0,.21*f);
    for(let i=-15;i<=15;i++) box(snow,a,2.99,i*.164,2.22,.04,.031,0,0,.21*f);
  }
  sign("T U R I S M I I N F O","#165457","#fff",0,2.46,2.57,3.84,.53);
  frame(-10.71,-10.04,pi);
  sign("H I I U M A A","#165457","#fff",0,2.68,2.57,3.34,.43);
  frame();

  const triangle=new T.Shape();
  triangle.moveTo(-.5,0); triangle.lineTo(.5,0); triangle.lineTo(0,1); triangle.closePath();
  const gable=new T.ExtrudeGeometry(triangle,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  // Pitched standing seam roofs. The local ridge follows the depth axis.
  function roof(x,z,w,d,h,rise,wall,color) {
    part(gable,wall,x,h,z,w,rise,d);
    const angle=Math.atan2(rise,w/2), span=hypot(w/2,rise)+.5;
    for(const f of [-1,1]) {
      const dx=x+f*(w/4+.14), y=h+rise/2-.07;
      box(color,dx,y,z,span,.17,d+.85,0,0,-f*angle);
      for(let i=-Math.floor(d*.65);i<=d*.65;i++)
        box(iron,dx,y+.11,z+i/1.3,span,.06,.044,0,0,-f*angle);
      box(light,dx,y-.04,z+d/2+.45,span,.19,.07,0,0,-f*angle);
      box(light,dx,y-.04,z-d/2-.45,span,.19,.07,0,0,-f*angle);
    }
    box(color,x,h+rise+.12,z,.23,.17,d+.95);
  }
  function windowPane(x,y,w,h,trim=light) {
    box(trim,x,y,.048,w+.24,h+.24,.14);
    box(glass,x,y,.124,w,h,.066);
    box(trim,x,y,.185,.054,h,.061);
    box(trim,x,y+h*.17,.185,w,.054,.061);
    box(trim,x,y-h/2-.124,.154,w+.37,.094,.36);
  }
  function door(x,w,c) {
    box(light,x,1.36,.057,w+.24,2.72,.17);
    box(c,x,1.32,.161,w,2.64,.073);
    for(const f of [-1,1]) {
      box(glass,x+f*w/4,1.76,.217,w/2-.12,1.46,.06);
      box(pine,x+f*.092,1.17,.29,.04,.4,.047);
    }
    box(0xb3a99b,x,.104,.39,w+.68,.21,.92);
  }
  // 709025969: three offset lengths of glazed frontage facing the square.
  polygon([[48.95,1.58],[47.25,14.66],[41.24,13.89],[41.09,16.05],[21.82,13.74],
    [22.74,6.04],[19.81,5.74],[20.74,-1.96],[17.5,-3.5],[18.43,-11.35]],0,10.96,0xa9a7a4);
  for(const wall of [
    [18.43,-11.35,17.5,-3.5],[20.74,-1.96,19.81,5.74],[22.74,6.04,21.82,13.74],
    [21.82,13.74,41.09,16.05],[41.24,13.89,47.25,14.66],[47.25,14.66,48.95,1.58],
    [48.95,1.58,18.43,-11.35]
  ]) {
    const w=edge(...wall), n=Math.round(w/1.53);
    for(const y of [2.4,7.32]) {
      box(iron,0,y,.07,w-.22,4.09,.18);
      for(let i=0;i<n;i++) {
        const a=w*((i+.5)/n-.5);
        box(i%3?glass:0x536e7e,a,y,.181,w/n-.16,3.9,.038);
        box(steel,a-w/(2*n),y,.26,.092,4.23,.54);
      }
      box(steel,0,y+.97,.236,w,.076,.06);
      box(iron,0,y-2.08,.24,w,.097,.57);
    }
    for(let j=0;j<8;j++) box(0x958f89,0,9.52+.18*j,.033,w,.017,.089);
    box(steel,0,10.99,0,w+.18,.12,.43);
  }
  edge(20.74,-1.96,19.81,5.74);
  box(steel,0,1.57,.49,2.89,3.14,.12);
  for(const f of [-1,1]) box(glass,f*.68,1.6,.57,1.28,2.86,.062);
  box(iron,0,3.42,.82,4.83,.16,1.75);
  sign("Swedbank","#ec781f","#fff",0,4.83,.13,4.4,.74);
  frame();

  // 213321292: white gabled house beside the bank.
  polygon([[27.21,20.97],[26.13,38.52],[14.26,37.9],[14.42,34.36],
    [11.8,34.36],[12.42,23.28],[15.19,23.44],[15.34,20.2]],0,4.47,light);
  frame(20.74,29.36,-.061);
  roof(0,0,11.94,17.61,4.47,3.53,light,steel);
  box(steel,-7.2,4.69,0,4.11,.22,11.87,0,0,.29);
  edge(12.42,23.28,11.8,34.36);
  for(const x of [-4.3,-2.36,2.36,4.3]) windowPane(x,2.08,1.29,1.97);
  door(0,1.88,steel);
  sign("SEB","#447737","#fff",0,3.59,.18,2.31,.69);
  for(const side of [[14.26,37.9,26.13,38.52],[27.21,20.97,15.34,20.2]]) {
    edge(...side);
    for(const x of [-3.8,0,3.8]) windowPane(x,2.09,1.54,2.03,0xd1d0ca);
    windowPane(0,5.56,1.23,1.37,0xe5e2d9);
    box(iron,0,.29,.12,11.86,.39,.17);
  }
  frame();

  // 211207815: Samaaria occupies the south end of this L-shaped building.
  polygon([[18.43,-26.27],[28.29,-46.9],[48.95,-37.05],[45.56,-30.12],
    [36,-34.74],[29.53,-21.04]],0,6.85,0xe5d6c6);
  frame(28.91,-33.95,-.446);
  roof(0,0,12.28,22.86,6.85,3.15,0xe5d6c6,slate);
  frame(42.38,-38.06,pi/2-.446);
  roof(0,0,7.77,10.62,6.85,2.47,0xe5d6c6,slate);
  edge(28.29,-46.9,18.43,-26.27);
  for(let j=-3;j<=3;j++) for(const y of [2.05,5.23]) windowPane(j*3.13,y,1.73,1.7);
  edge(18.43,-26.27,29.53,-21.04);
  door(0,1.92,0x196357);
  for(const f of [-1,1]) {
    windowPane(3.41*f,1.82,3.56,2.4);
    windowPane(3.41*f,5.19,1.71,1.6);
    for(let j=-2;j<=2;j++) {
      const x=3.41*f+j*.62, c=[0x4f7d8c,0xa35539,pine,0xcac9a3,0x527967][j+2];
      box(c,x,1.68,.22,.42,.87,.086);
      for(const k of [-1,1]) box(c,x+k*.23,1.88,.22,.11,.45,.09,0,0,k*.22);
    }
  }
  sign("S A M A A R I A","#185448","#fff",0,3.67,.24,6.14,.94);
  frame();

  // 213318718: the south-end house. The watchtower and roof are modelled
  // from the square reference, not measured elevations in the OSM data.
  polygon([[-6.7,85.15],[-12.25,92.54],[-20.42,86.54],[-17.18,82.07],
    [-15.18,83.46],[-13.17,80.54]],0,4.58,pink);
  frame(-13.57,85.83,-.634);
  roof(0,0,10.18,9.25,4.58,3.04,pink,0x533c34);
  edge(-6.7,85.15,-13.17,80.54);
  door(.22,1.88,0x6a4536);
  for(const f of [-1,1]) windowPane(.18+2.55*f,2.04,1.31,1.88);
  windowPane(.96,5.53,.93,1.12);
  box(light,0,4.38,.11,8.05,.21,.31);
  sign("MASALA","#743832","#ffefcd",.22,3.46,.21,3.11,.56);
  edge(-17.18,82.07,-20.42,86.54);
  for(const x of [-1.25,1.25]) windowPane(x,2.15,1.19,1.92);
  edge(-12.25,92.54,-6.7,85.15);
  for(const x of [-3,0,3]) windowPane(x,2.15,1.36,1.94);
  const towerX=-16.34,towerZ=81.6;
  frame(towerX,towerZ,-.634);
  for(const a of [-1,0,1]) for(const b of [-1,0,1]) obstacle(a*1.39,b*1.39,.8);
  box(0xf6c0ad,0,9.42,0,4.25,18.84,4.25);
  for(const y of [.37,4.2,14.88,18.01,18.54]) box(light,0,y,0,4.57,.21,4.57);
  box(steel,0,18.89,0,4.97,.23,4.97);
  for(let j=0;j<4;j++) {
    frame(towerX,towerZ,-.634+j*pi/2);
    box(light,2.09,9.4,2.09,.19,18.8,.19);
    for(const y of [7.28,10.11,12.94]) {
      box(light,0,y,2.15,.88,1.33,.16);
      box(glass,0,y,2.26,.68,1.13,.09);
      box(light,0,y+.14,2.32,.7,.065,.044);
    }
    for(let i=-5;i<=5;i++) box(light,i*.465,19.53,2.325,.061,1.14,.061);
    for(const y of [19.54,20.12]) box(snow,0,y,2.325,4.78,.077,.077);
  }
  frame(towerX,towerZ,pi-.634);
  part(disc,steel,0,16.47,2.16,1.24,.19,1.24,0,pi/2);
  part(disc,light,0,16.47,2.3,1.12,.11,1.12,0,pi/2);
  for(let i=0;i<12;i++) {
    const a=i*pi/6;
    box(steel,.91*sin(a),16.47+.91*cos(a),2.377,.046,.16,.036,0,0,-a);
  }
  bar(steel,[0,16.47,2.4],[-.42,16.87,2.4],.055);
  bar(steel,[0,16.47,2.4],[.73,16.89,2.4],.041);

  for(const [geo,{parts,material}] of batches) {
    const m=new T.InstancedMesh(geo,material,parts.length);
    parts.forEach(([matrix,color],i)=>{
      m.setMatrixAt(i,matrix);
      m.setColorAt(i,new T.Color(color));
    });
    m.receiveShadow=m.castShadow=true;
    group.add(m);
  }

  const drops=new T.InstancedMesh(bead,new T.MeshBasicMaterial({color:0xe9f9ff}),jets.length*8);
  const pose=new T.Matrix4();
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(drops);
  let time=0;
  function tick(dt) {
    time=(time+dt)%100;
    for(let i=0;i<jets.length;i++) {
      const jet=jets[i];
      for(let j=0;j<8;j++) {
        const t=(time*1.16+i*.132+j/8)%1;
        pose.makeScale(.033,.039+.042*Math.abs(2*t-1),.033);
        pose.setPosition((2.92-1.6*t)*jet.x,heightAt(t,jet.rise),(2.63-1.3*t)*jet.z);
        drops.setMatrixAt(i*8+j,pose);
      }
    }
    drops.instanceMatrix.needsUpdate=true;
  }
  tick.blocked=(x,z,r=.38)=>{
    if(x < -53 || x > 34 || z < -98 || z > 91) return false;
    for(let i=0;i<solids.length;i++) {
      const p=solids[i];
      if((x-p[0])**2+(z-p[1])**2<(r+p[2])**2) return true;
    }
    return false;
  };
  tick(0);
  return tick;
}
