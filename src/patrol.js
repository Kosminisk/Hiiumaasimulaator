// The same suspension and steering rig as the civilian fleet, but with a
// long-roof estate and a high-sided patrol van. Dimensions are in metres.
function makePatrol(i) {
  const van = i === 1;
  const kit = van ? {
    name: "Mercedes-Benz Vito", base: 3.2, wheel: 0.339, L: 2.55, W: 0.964,
    belt: 1.055, nose: 0.91, tail: 1.055, roof: 1.925,
    axles: [-1.66, 1.54], cab: [-1.775, -1.05, 2.482, 2.537],
    glass: [[0.048, 0.284], [0.319, 0.607], [0.644, 0.936]], blind: true,
  } : {
    name: "Škoda Superb Combi", base: 2.84, wheel: 0.326, L: 2.43, W: 0.932,
    belt: 0.942, nose: 0.755, tail: 0.929, roof: 1.485,
    axles: [-1.465, 1.375], cab: [-1.21, -0.46, 1.785, 2.335],
    glass: [[0.07, 0.383], [0.415, 0.692], [0.721, 0.918]],
  };
  const { L, W, roof, nose, belt } = kit;
  const plate = van ? "112 PPA" : "101 PPA";
  const car = plainCar(0xffffff, plate, kit);
  Object.assign(car.userData, { police: true, kit, look: [0xffffff, plate] });

  // One atlas mapped directly onto the shell. The graphics follow the wheel
  // arches, bonnet and rear gate without a flat sign floating outside the car.
  const body = car.userData.shell.children.find(m => m.material?.isMeshPhysicalMaterial && !m.material.transparent);
  const texture = canvasTexture(1024, 1536, g => {
    const blue = "#0056ae", dark = "#033577", lime = "#ebff2e", white = "#fafcfc";
    const rect = (color, ...p) => { g.fillStyle = color; g.fillRect(...p); };
    const poly = (color, ...points) => {
      g.fillStyle = color;
      g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      g.fill();
    };
    const letter = (text, color, x, y, size, w) => {
      g.font = "900 " + size + "px Arial";
      g.fillStyle = color;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, x, y, w);
    };
    rect(white, 0, 0, 1024, 1536);
    for (const f of [-1, 1]) {
      // Mirror the side graphics, then put the lettering on right way round.
      const y = van ? 273 : 294;
      g.save();
      g.translate(f > 0 ? 1024 : 0, f > 0 ? 512 : 0);
      g.scale(-f, 1);
      rect(blue, 0, y + 97, 1024, 70);
      rect(lime, 0, y + 95, 1024, 9);
      poly(blue, [0,y+3], [323,y+3], [245,y+101], [0,y+101]);
      poly(blue, [1024,y-8], [751,y-8], [691,y+102], [1024,y+102]);
      for (let j = 0; j < 5; j++) {
        const a = 38 + j * 57, b = 777 + j * 58;
        poly(lime, [a,y+10], [a+32,y+10], [a-9,y+62], [a-41,y+62]);
        poly(lime, [b,y], [b+31,y], [b+6,y+44], [b-25,y+44]);
      }
      rect(dark, 0, y+117, 1024, 10);
      g.restore();
      const base = f > 0 ? 512 : 0;
      letter("POLITSEI", dark, 512, base+y+53, 56, 373);
      letter("112", white, f > 0 ? 83 : 941, base+y+72, 39, 82);
    }
    // Bonnet on the left of the last row, tailgate on the right.
    poly(blue, [22,1040], [490,1040], [428,1512], [84,1512]);
    for (const x of [51, 461]) {
      const d = x < 256 ? 1 : -1;
      poly(lime, [x,1040], [x+13*d,1040], [x+64*d,1512], [x+53*d,1512]);
    }
    g.save();
    g.translate(256,1265);
    g.scale(1, van ? 2 : 1.38);
    letter("POLITSEI", white, 0, 0, 79, 321);
    g.restore();
    rect(blue, 512, 1024, 512, 512);
    for (const side of [-1,1]) {
      for(let y=1070;y<1480;y+=99){
        const edge = 768 + side*266;
        poly(lime, [768,y], [edge,y-108], [edge,y-62], [768,y+46]);
      }
    }
    const labelY = van ? 1121 : 1202;
    rect(dark, 597, labelY-52, 342, 104);
    letter("POLITSEI", white, 768, labelY, 54, 248);
  });
  const { position, normal } = body.geometry.attributes;
  const uv = [];
  for(let i=0;i<position.count;i+=3){
    // Use one projection per triangle so the seams stay on the panel edges.
    const nx=Math.abs(normal.getX(i)), ny=normal.getY(i), nz=normal.getZ(i);
    const zMid=(position.getZ(i)+position.getZ(i+1)+position.getZ(i+2))/3;
    const yMid=(position.getY(i)+position.getY(i+1)+position.getY(i+2))/3;
    const arch = kit.axles.some(z=>Math.abs(Math.hypot(zMid-z,yMid-kit.wheel)-kit.wheel-.07)<.019);
    const side=(nx>.65 || arch) && Math.abs(position.getX(i))>.5 && yMid<belt-.025;
    const hood=ny>.65 && zMid<kit.cab[0] && yMid<belt+.08 && yMid>nose-.10;
    const gate=nz>.7 && yMid<belt && zMid>=L-.002;
    for(let j=i;j<i+3;j++){
      const x=position.getX(j),y=position.getY(j),z=position.getZ(j);
      let u=4,v=4;
      if(side){
        u=512-Math.sign(x)*z*499/L;
        v=(x>0?512:0)+480-y*196;
      }else if(hood){
        u=256-x*246/W;
        v=Math.max(1030,1520-(z+L)*470/(kit.cab[0]+L));
      }else if(gate){
        u=768+x*250/W;
        v=1510-y*459/belt;
      }
      uv.push(u/1024,1-v/1536);
    }
  }
  body.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  Object.assign(body.material, { map:texture, emissiveMap:texture, emissive:new T.Color(0xffffff), emissiveIntensity:.09 });

  const detail = new T.Group(), P=carParts;
  car.add(detail);
  const bar=(material,x,y,z,w,h,d)=>model(detail,cube,material,x,y,z,w,h,d);
  const inset=(material,x,y,z,w,h,d,r)=>model(detail,rounded(w,h,d,r),material,x,y,z);
  const chrome = P.alloy;
  const lampY=nose-.14-(van?.05:.04);
  // Tall twin slats on the van and a slimmer, vertical-fin estate grille.
  const gh=van?.24:.167, gw=van?.91:.862;
  inset(chrome,0,lampY,-L-.109,gw+.028,gh+.034,.028,.049);
  inset(P.dark,0,lampY,-L-.127,gw,gh,.022,.042);
  if(van){
    for(const dy of [-.045,.045]) bar(chrome,0,lampY+dy,-L-.155,.868,.029,.015);
    inset(P.trim,0,lampY,-L-.162,.139,.138,.01,.063);
  }else{
    for(let j=-8;j<=8;j++) bar(chrome,j*.047,lampY,-L-.154,.012,.14,.012);
  }
  const low=kit.wheel*.72+.17;
  inset(P.dark,0,low,-L-.124,1.3,.13,.02,.036);
  for(const d of [-.04,.04])bar(P.trim,0,low+d,-L-.145,1.21,.012,.009);
  for(const f of [-1,1]){
    const x=f*.639;
    // Smoked headlamp housings, projector lenses and daytime running LEDs.
    inset(P.trim,x,lampY,-L-.082,.367,.158,.056,.034).rotation.y=-f*.18;
    for(const dx of [-.077,.059]){
      const z=-L-.115+dx*.18;
      model(detail, round, chrome, x+f*dx,lampY+.01,z,.057,.058,.02);
      model(detail, round, P.lamp, x+f*dx,lampY+.01,z-.012,.041,.039,.022);
    }
    bar(P.lamp,x,lampY-.054,-L-.122,.303,.017,.013).rotation.y=-f*.18;
    inset(P.dark,f*.733,low,-L-.129,.155,.086,.013,.028);
    bar(P.lamp,f*.733,low,-L-.154,.098,.023,.01);
    // Roof rails, sill protectors, mirrors and split rear lamps.
    const front=kit.cab[1]+.17, back=kit.cab[2]-.16;
    bar(P.trim,f*.573,roof-.005,(front+back)/2,.048,.045,back-front);
    if(van){
      bar(chrome,f*(W-.021),1.02,1.02,.024,.021,1.31);
      inset(P.red,f*.795,1.169,L+.005,.13,.686,.107,.049);
      bar(P.white,f*.795,1.305,L+.068,.118,.089,.012);
    }else{
      bar(P.red,f*.651,.704,L+.059,.321,.083,.021);
      bar(P.white,f*.625,.705,L+.072,.185,.021,.01);
      bar(chrome,f*.68,.274,L+.075,.19,.04,.055);
    }
    bar(P.amber,f*(W+.105),belt+.11,kit.cab[0]+.257,.126,.019,.012);
  }
  const rear = kit.cab[2];
  bar(P.trim,0,roof-.043,rear,.98,.041,.19);
  bar(P.red,0,roof-.057,rear+.112,.47,.026,.022);
  if(van) {
    // Equipment cases and steel partition behind the crew bench.
    inset(P.trim,0,1.126,.285,1.42,.206,.42,.06);
    inset(P.trim,0,1.365,.475,1.42,.432,.115,.046);
    for(const f of [-1,1]){
      inset(P.trim,.43*f,1.592,.475,.272,.211,.116,.044);
      inset(P.dark,.456*f,1.16,1.91,.54,.34,.57,.046);
      inset(P.alloy,.456*f,1.314,1.91,.55,.033,.58,.012);
      bar(P.white,.456*f,1.19,1.618,.237,.071,.015);
    }
    for(let n=-7;n<=7;n++) bar(P.trim,n*.094,1.495,.586,.015,.792,.015);
    bar(P.trim,0,1.573,.586,1.47,.025,.028);
    bar(P.trim,0,1.457,L+.057,.026,.81,.024);
    for(const f of [-1,1]){
      inset(P.trim,f*.37,1.55,L+.057,.555,.537,.052,.04);
      inset(P.glass,f*.37,1.55,L+.086,.5,.477,.014,.026);
    }
  }
  bone(detail,P.dark,[0,roof-.02,rear-.53],[0,roof+.31,rear-.404],.009);

  // The two independently driven flash circuits each share one material.
  // compact() batches the grille, rear repeaters and roof LEDs together.
  const pulse=[-1,1].map(()=>new T.MeshBasicMaterial({color:0x155dff}));
  const bz=van?-.63:-.056, half=van?.622:.563;
  for(const f of [-1,1]) {
    const led=pulse[f>0?1:0];
    bar(P.trim,f*.424,roof+.033,bz,.072,.126,.167);
    bar(led,f*.31,lampY,-L-.168,.113,.034,.014);
    bar(led,f*.466,van?1.435:1.04,van?L+.102:kit.cab[3]-.03,.167,.041,.023);
    for(let n=0;n<6;n++){
      const x=f*(.157+n*(half-.19)/5);
      bar(led,x,roof+.131,bz,.069,.077,.20);
    }
  }
  inset(P.trim,0,roof+.071,bz,2*half,.015,.218,.007);
  inset(chrome,0,roof+.188,bz,2*half,.012,.20,.006);
  bar(P.dark,0,roof+.131,bz,2*half,.089,.16);
  bar(P.white,0,roof+.131,bz,.214,.072,.208);
  compact(detail);
  const lights=pulse.map(mat=>detail.children.find(m=>m.material===mat));
  car.visible=false;
  return {car,lights};
}
