// Käina. The grounds and elevations are interpretations. The footprints come
// from the same OSM ways as the rest of the metre-scale map (see docs/kaart.md).
function detailKaina(root,T,names,buildings) {
  const {PI:pi,sin,cos,hypot}=Math;
  const [church,tower,hall,foyer,shop]=[1123673924,1124458195,215388991,215390004,1123423126]
    .map(id=>buildings.find(b=>b[0]===id)[2]);
  const walls=[], cube=new T.BoxGeometry(), leaf=new T.IcosahedronGeometry(1,1);
  const post=new T.CylinderGeometry(1,1,1,10);
  const steel=0x384346, slate=0x505c5f, glass=0x415963, cream=0xf5ecd8, pine=0xcca370;
  const base=new T.Matrix4(), pose=new T.Object3D();
  const matte=new T.MeshLambertMaterial();
  const batches=new Map();

  function frame(x=0,z=0,turn=0) {
    base.makeRotationY(turn).setPosition(x,0,z);
  }
  function edge(x,z,a,b) {
    frame((x+a)/2,(z+b)/2,Math.atan2(z-b,a-x));
    return hypot(a-x,b-z);
  }
  function piece(geo,color,x,y,z,w,h,d,turn=0,tilt=0) {
    pose.position.set(x,y,z);
    pose.rotation.set(0,turn,tilt,'YXZ');
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    if(!batches.has(geo)) batches.set(geo,[]);
    batches.get(geo).push([new T.Matrix4().multiplyMatrices(base,pose.matrix),color]);
  }
  const box=(...args)=>piece(cube,...args);
  function finish() {
    for(const [geo,items] of batches) {
      const mat=geo===wood.geometry?bark:geo===leaves.geometry?crown:matte;
      const m=new T.InstancedMesh(geo,mat,items.length);
      if(mat===crown)m.customDepthMaterial=leaves.customDepthMaterial;
      items.forEach(([matrix,color],i)=>{
        m.setMatrixAt(i,matrix);
        m.setColorAt(i,new T.Color(color));
      });
      m.castShadow=m.receiveShadow=true;
      root.add(m);
    }
    batches.clear();
    frame();
  }
  function model(geometry,material,x,y,z) {
    const obj=new T.Mesh(geometry,material);
    obj.position.set(x,y,z);
    obj.applyMatrix4(base);
    obj.castShadow=obj.receiveShadow=true;
    root.add(obj);
  }
  function label(text,bg,x,y,z,w,h) {
    const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
    canvas.width=1024;canvas.height=144;
    g.fillStyle=bg;g.fillRect(0,0,1024,144);
    g.font='bold 92px Arial';g.fillStyle='#fffbec';g.textAlign='center';
    g.fillText(text,512,105,968);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    model(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  }
  function segment(x,z,a,b,r) {
    walls.push([x,z,a-x,b-z,1/((a-x)**2+(b-z)**2||1),r]);
  }
  function blocked(x,z,r=.38) {
    if(x<1440||x>1710||z<18435||z>18822) return false;
    for(let i=0;i<walls.length;i++){
      const s=walls[i],u=x-s[0],v=z-s[1];
      const t=Math.max(0,Math.min(1,(u*s[2]+v*s[3])*s[4]));
      if((u-t*s[2])**2+(v-t*s[3])**2<(s[5]+r)**2) return true;
    }
    return false;
  }

  // Limestone courses vary in length and tone. The tile repeats every 4 m.
  let seed=1209;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const stone=document.createElement('canvas'),ctx=stone.getContext('2d');
  stone.width=stone.height=512;
  ctx.fillStyle='#847a69';ctx.fillRect(0,0,512,512);
  for(let j=0;j<16;j++) {
    for(let x=-70*random();x<512;) {
      const w=30+90*random(), y=32*j;
      ctx.fillStyle='hsl(35 12% '+(53+random()*27)+'%)';
      ctx.beginPath();
      ctx.moveTo(x+2,y+2);ctx.lineTo(x+w-4,y+1);ctx.lineTo(x+w-1,y+26);
      ctx.lineTo(x+w-5,y+31);ctx.lineTo(x+3,y+30);ctx.closePath();ctx.fill();
      x+=w;
    }
  }
  const map=new T.CanvasTexture(stone);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(.25,.25);map.anisotropy=4;
  const limestone=new T.MeshLambertMaterial({map,vertexColors:true});
  const sand=0xc6b89f, pale=0xdfd5c2;
  function ruin(x,z,a,b,h,windows=0,gate=false,gable=0) {
    const w=edge(x,z,a,b), left=-w/2,right=w/2, profile=new T.Shape();
    const between=t=>[x+(a-x)*t,z+(b-z)*t];
    function arch(path,c,low,spring,radius) {
      const arc=t=>[c+radius*t,spring+1.48*radius*Math.sqrt(Math.max(0,1-Math.abs(t)*.55-t*t*.45))];
      path.lineTo(c-radius,spring);
      for(let i=-6;i<6;i++) {
        const [u,v]=arc(i/6),[p,q]=arc((i+1)/6);
        path.lineTo(p,q);
        box(i%3?pale:sand,(u+p)/2,(v+q)/2,0,hypot(p-u,q-v)+.035,.25,1.31,0,Math.atan2(q-v,p-u));
      }
      path.lineTo(c+radius,low);
      for(const f of [-1,1]) box(sand,c+f*(radius+.07),(low+spring)/2,0,.2,spring-low,1.29);
    }
    profile.moveTo(left,0);
    if(gate) {
      profile.lineTo(-1.54,0);
      arch(profile,0,0,2.52,1.54);
      segment(x,z,...between(.5-1.54/w),.6);
      segment(...between(.5+1.54/w),a,b,.6);
    } else segment(x,z,a,b,.6);
    profile.lineTo(right,0);
    const n=Math.ceil(w/.8);
    for(let i=0;i<=n;i++) {
      const offset=right-i*w/n,top=h+gable*(1-Math.abs(2*i/n-1))-.4*random();
      profile.lineTo(offset,top);
      if(i<n) box(random()<.18?0x858456:sand,offset-w/n/2,top-.12,0,w/n,.33,1.23);
    }
    profile.closePath();
    if(gable>4.5) {
      const oculus=new T.Path();
      oculus.absarc(0,h+.76,.89,0,2*pi,false);
      profile.holes.push(oculus);
      for(let j=0;j<16;j++) {
        const a=j*pi/8;
        box(j%3?pale:sand,.99*cos(a),h+.76+.99*sin(a),0,.23,.39,1.31,0,a);
      }
    }
    for(let i=0;i<windows;i++) {
      const c=w*((i+.5)/windows-.5),r=Math.min(1.34,w/windows*.22);
      const low=h>12?7.3:1.55, spring=h-2.85;
      const hole=new T.Path();
      hole.moveTo(c-r,low);
      arch(hole,c,low,spring,r);
      hole.closePath();
      profile.holes.push(hole);
      box(pale,c,low,0,2*r+.39,.21,1.52);
    }
    // Shade deep reveals even in low quality mode without cast shadows.
    const geo=new T.ExtrudeGeometry(profile,{depth:1.2,bevelEnabled:false});
    const {position,normal}=geo.attributes, shades=[];
    for(let i=0;i<position.count;i++){
      const v=position.getY(i), depth=normal.getZ(i);
      const light=(v<.05?.53:1)*(depth<-.5?1:depth>.5?.43:.64);
      shades.push(light,light,light);
    }
    geo.setAttribute("color",new T.Float32BufferAttribute(shades,3));
    model(geo,limestone,0,0,-.6);
  }

  // The west end and the later southern nave are both open to visitors.
  // Follow the outline in order, splitting the north wall at the bell tower.
  const point=i=>church.slice(2*i,2*i+2);
  const side=(i,...args)=>ruin(...point(i),...point((i+1)%12),...args);
  side(0,8.35,2); side(1,12.7,1); side(2,12.7,1,true);
  ruin(...point(3),1665.64,18776.2,12.7,1);
  ruin(1665.64,18776.2,...point(4),8.35,3);
  ruin(1665.64,18776.2,...point(1),9.2,0,true);
  side(4,4.2);side(5,4.2);side(6,4.2);side(7,7.8,1);
  side(8,7.8,2,false,4.4);side(9,7.8,2);side(10,8.35,2);
  side(11,8.35,2,true,4.7);
  frame();
  // Keep the sacristy and the oblique south wall on the same continuous floor.
  const floor=new T.Shape();
  for(let i=0;i<church.length;i+=2)
    floor[i?"lineTo":"moveTo"](church[i],-church[i+1]);
  const paving=new T.ShapeGeometry(floor).rotateX(-pi/2);
  const uv=paving.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)-1658,uv.getY(i)+18776);
  model(paving,new T.MeshLambertMaterial({color:0x827669,map}),0,.048,0);
  function gravel(x,z,a,b,w) {
    const length=edge(x,z,a,b);
    box(0xb1a389,0,.03,0,length,.06,w);
    for(const f of [-1,1])box(0x958872,0,.036,f*w/2,length,.074,.13);
    frame();
  }
  gravel(1657.78,18783.7,1652.3,18783.7,2.4);
  gravel(1673.65,18805.34,1673.55,18815.95,2.25);
  // Mapped trees SE of the church, then representative planting within
  // the eastern park (OSM 1243244535). Reuse the game's birch mesh and atlas.
  const grove=[[1693.2,18815.6,13],[1690.8,18805,14],[1655,18770,15],
    [1667,18769,16],[1680,18767,13],[1699,18768,12],[1697,18796,13],[1657,18796,12]];
  for(let z=18755;z<18810;z+=9) for(let x=1710;x<1730+(z-18755)*.17;x+=8)
    grove.push([x+random()*4,z+random()*3,9+random()*7]);
  const [wood,leaves]=nearTrees[2];
  const bark=new T.MeshLambertMaterial({map:wood.material.map,vertexColors:true});
  const crown=new T.MeshLambertMaterial({map:leaves.material.map,alphaTest:.43,
    vertexColors:true,side:T.DoubleSide});
  for(const [x,z,h] of grove) {
    segment(x,z,x,z,.26);
    const turn=random()*2*pi;
    piece(wood.geometry,0xffffff,x,0,z,h,h,h,turn);
    piece(leaves.geometry,0xffffff,x,0,z,h,h,h,turn);
  }
  for(const x of [1668.7,1670.3]) box(steel,x,1,18809,.092,2,.1);
  box(steel,1669.5,1.64,18809,2.73,.72,.125);
  label("KÄINA KIRIK","#684832",1669.5,1.64,18809.075,2.7,.65);
  segment(1668.2,18809,1670.8,18809,.12);
  finish();

  function shell(points,height,color) {
    const outline=new T.Shape();
    for(let i=0;i<points.length;i+=2) {
      if(i===0) outline.moveTo(points[i],-points[i+1]);
      else outline.lineTo(points[i],-points[i+1]);
    }
    outline.closePath();
    const geo=new T.ExtrudeGeometry(outline,{depth:height,bevelEnabled:false}).rotateX(-pi/2);
    model(geo,[new T.MeshLambertMaterial({color:slate}),new T.MeshLambertMaterial({color})],0,0,0);
  }
  function ribbon(w,y,h) {
    const n=Math.ceil(w/1.76);
    box(glass,0,y,.054,w,h,.12);
    for(let i=0;i<=n;i++) box(steel,w*(i/n-.5),y,.13,.073,h,.1);
    for(const f of [-1,1]) box(steel,0,y+f*h*.5,.135,w+.1,.102,.18);
  }
  function entrance(x) {
    box(steel,x,1.69,.21,4.27,3.38,.22);
    for(const f of [-1,1]) {
      box(0x64808c,x+f*.94,1.59,.34,1.82,3.07,.08);
      box(cream,x+f*.21,1.29,.44,.066,.83,.08);
    }
    box(slate,x,3.45,1.32,6.42,.25,2.87);
  }

  // The low link joins Tuuletorn to the swimming pool. Build the taller
  // exhibition volume on the irregular north-west end of the same outline.
  shell(hall,14,0xb6b8b2);
  edge(1487.91,18585.2,1524.13,18580.72);
  ribbon(34,10.9,2.84);
  frame();
  shell(foyer,7,0xd4c4a9);
  edge(1492.38,18604.69,1524.75,18600.82);
  ribbon(31.3,2.14,3.54);
  entrance(0);
  label("KÄINA SPORDIKESKUS","#22586e",0,5.08,.14,11,1.41);
  frame();
  shell(tower,4.7,0xb8ab96);
  const top=[...tower.slice(0,12),1487.91,18572.98,1486.21,18559.99];
  shell(top,28.5,steel);
  for(let i=0;i<top.length;i+=2) {
    const j=(i+2)%top.length;
    const w=edge(top[i],top[i+1],top[j],top[j+1]);
    if(w<2) continue;
    for(let level=0;level<6;level++) ribbon(w-.16,2.18+level*4.64,3.74);
    const n=Math.ceil(w/.47);
    for(let k=0;k<n;k++) {
      const x=w*((k+.5)/n-.5), high=27.8+.65*sin(x*.31+i);
      const low=4.35+1.7*sin(x*.38+i);
      box(k%3?pine:0xad804f,x,(low+high)/2,.39,.19,high-low,.4,.28);
      box(steel,x,29,.06,.052,1.11,.056);
    }
    for(const h of [28.45,29.52]) box(steel,0,h,.04,w,.11,.14);
  }
  edge(1475.42,18579.79,1478.19,18598.19);
  ribbon(17.92,1.96,3.69);
  entrance(-4.2);
  label("T U U L E T O R N","#25454e",-.7,4.08,.24,10.4,1.05);
  frame();
  edge(1478.19,18598.19,1489.14,18596.8);
  ribbon(10.47,1.97,3.72);
  frame();

  // Bicycle stands and parking rows follow mapped bicycle/parking POIs.
  for(const [x,z] of [[1473.5,18604.9],[1521.8,18603.1]]) {
    segment(x-1.6,z,x+1.6,z,.54);
    for(let i=-2;i<=2;i++) {
      for(const f of [-1,1]) piece(post,steel,x+i*.78,.46,z+f*.42,.038,.92,.038);
      box(steel,x+i*.78,.91,z,.073,.071,.89);
    }
  }
  function bays(x,z,n,turn) {
    frame(x,z,turn);
    box(0x747875,0,.029,0,n*2.7+.3,.018,5.61);
    for(let i=0;i<=n;i++) box(cream,(i-n/2)*2.7,.044,0,.087,.009,5.26);
    frame();
  }
  bays(1501.7,18619.4,10,.21);
  bays(1499.4,18510.2,9,-pi/2+.116);
  bays(1536.7,18466.8,11,.135);
  for(const [x,z] of [[1478.1,18502.4],[1478.7,18505.8],[1479.3,18508]]) {
    segment(x,z,x,z,.155);
    piece(post,cream,x,5,z,.083,10,.083);
    piece(leaf,pine,x,10,z,.135,.135,.135);
  }
  for(const [x,z,c] of [[1567.2,18473.4,0xb3443c],[1577.6,18472.2,0xe68c47]]) {
    segment(x-1.61,z,x+1.61,z,.42);
    frame(x,z,pi+.135);
    box(steel,0,1.04,0,3.34,2.08,.72);
    for(let i=-3;i<=3;i++) for(let j=0;j<5;j++)
      box(i===0&&j===3?glass:c,i*.46,.25+j*.396,.38,.446,.379,.068);
    frame();
  }

  shell(shop,7.95,0xcacbc4);
  edge(1516.11,18482.51,1521.97,18524.58);
  ribbon(40.9,1.98,3.51);
  entrance(0);
  box(0x175e9e,0,6.21,.2,42.71,2.58,.42);
  label("Coop   Käina Konsum","#14528d",0,6.21,.433,21.17,2.29);
  edge(1590.57,18472.31,1516.11,18482.51);
  box(0x175e9e,0,6.21,.2,75.44,2.58,.42);
  ribbon(73.4,1.98,3.51);
  entrance(-22);
  label("Coop   Käina Konsum","#14528d",-21,6.21,.433,21.17,2.29);
  finish();

  const views={
    "Käina":[1666.2,18810.8,.34,31],
    "Käina kirik":[1653,18788,1.22,10],
    "Elamuskeskus Tuuletorn":[1462,18587,.86,44],
    "Käina spordikeskus":[1506,18611,0,32],
    "Coop Käina Konsum":[1505,18505,pi/2,25]
  };
  for(const [name,view] of Object.entries(views)) names[name]=view.slice(0,2);
  return {blocked,views};
}
