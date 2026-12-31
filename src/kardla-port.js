// Fixed waterline scenery for the harbour basin north of Sadama tänav.
// Coordinates are already in world metres. Keep the 674 approach open.
function makeKardlaPort() {
  const port = new T.Group();
  port.name = "Kärdla sadam";
  scene.add(port);
  const chalk = 0xfff9e9, zinc = 0x45535b, wood = 0xb48c65, rust = 0xa43f2f;
  const blue = 0x1e526e, ochre = 0xe7a33f;
  const box = (...args) => model(port, cube, ...args);
  const post = (x,z,top,r,color) => model(port,trunk,color,x,(top-1.6)/2,z,r,top+1.6,r);
  const railing = (a,b,r=.028,color=zinc) => rod(port,color,a,b,r);
  const light = color => new T.MeshBasicMaterial({color});
  const stone = new T.DodecahedronGeometry(1);
  const lifering = new T.TorusGeometry(.3,.073,7,24);
  const tyre = new T.TorusGeometry(.25,.099,6,16);

  // The concrete faces extend below the water where the terrain slopes away.
  box(zinc,671.5,-.69,-.8,21,1.35,.35);
  box(0xc3bbaa,671.5,-.12,.25,21,.29,2.4);
  for (const [x,z,len,side] of [[657.5,-12,26,-1],[684,-10,20,1]]) {
    const edge = x + (side < 0 ? 3.32 : -1.82);
    box(zinc,edge,-.68,z,.35,1.33,len);
    box(0xc1b8a5,edge+side*.65,-.1,z,1.65,.23,len);
    for(let i=0;i<len;i+=2.5) {
      const along = z-len/2+i+.8;
      post(edge+side*.45,along,.35,.12,zinc);
      model(port,tyre,zinc,edge-side*.24,-.26,along).rotation.y=pi/2;
    }
    for(let i=0;i<len*2;i++){
      const radius=.45+.21*cos(i*13.9);
      const boulder = model(port,stone,[zinc,0x73787b,0x968a81][i%3],
        x+side*((side<0?3.5:2)+.32*sin(i*7)),SEA+.11,z-len/2+i*.5,
        radius*1.65,radius,radius*1.23);
      boulder.rotation.set(i*.27,i*.73,i*.18);
    }
    // Entering from the north, port is east and starboard is west.
    const tip=z-len/2+1.2, paint=side<0?0x187052:rust;
    obstacles.push([x,tip,1,1]);
    post(x,tip,.45,.95,zinc);
    post(x,tip,4.2,.46,paint);
    model(port,trunk,chalk,x,2.25,tip,.47,1.14,.47);
    model(port,trunk,zinc,x,4.2,tip,.77,.14,.77);
    model(port,trunk,light(side<0?0x37ff96:0xff352a),x,4.55,tip,.27,.59,.27);
    model(port,cone,paint,x,5,tip,.47,.4,.47);
    for(let j=0;j<8;j++){
      const at = k => [x+.68*cos(k*pi/4),4.86,tip+.68*sin(k*pi/4)];
      railing(at(j),at(j+1));
      railing(at(j),[at(j)[0],4.22,at(j)[2]]);
    }
  }

  // Two floating pontoons leave the fairway between them clear.
  for(const x of [664,679]) {
    const z=-7;
    piers.push([x,z,pi/2,6]);
    box(blue,x,-.32,z,1.32,.37,12);
    for(let i=0;i<48;i++) box(wood,x,-.095,-1.125-i*.25,1.47,.1,.237);
    for(const n of [-2,-7,-12.7]) {
      post(x,n,.68,.095,zinc);
      model(port,trunk,chalk,x,.67,n,.105,.13,.105);
    }
    model(port,lifering,0xe95220,x,.32,-1.88);
  }
  // Loft the hull between sections to taper the bow. At anchor the mainsail
  // is furled along the boom and the stays keep the mast visibly rigged.
  function hullSection() {
    const points=[], indices=[];
    for(const [z,r] of [[-3,.04],[-1.3,.88],[.35,1.04],[1.8,.93],[2.65,.74]]) {
      const n=points.length/3;
      for(const [f,h] of [[-1,.69],[-.65,-.08],[.65,-.08],[1,.69]]) points.push(r*f,h,z);
      if(n) for(let k=0;k<4;k++) {
        const a=n+k,b=n+(k+1)%4;
        indices.push(a-4,b-4,b,b,a,a-4);
      }
    }
    indices.push(0,3,2,2,1,0,16,17,18,18,19,16);
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geo.setIndex(indices);
    const flat=geo.toNonIndexed();
    flat.computeVertexNormals();
    return flat;
  }
  const hull=hullSection();
  for(const [x,z,paint] of [[666.15,-5,blue],[666.15,-11.3,chalk],[676.85,-5,rust],[676.85,-11.3,blue]]) {
    const boat=new T.Group();
    port.add(boat);
    boat.position.set(x,SEA,z);
    model(boat,hull,paint,0,0,0);
    model(boat,cube,chalk,0,.7,.25,1.56,.09,3.54);
    model(boat,cube,zinc,0,.95,.1,1.13,.53,1.9);
    model(boat,cube,chalk,0,1.22,.1,1.23,.09,2.02);
    rod(boat,chalk,[0,.76,-.55],[0,8,-.55],.053);
    rod(boat,zinc,[0,3.3,-.55],[0,3.3,2.27],.056);
    rod(boat,chalk,[0,3.43,-.46],[0,3.43,2.2],.108);
    for(const anchor of [[0,.71,-2.83],[0,.71,2.55],[-.95,.71,0],[.95,.71,0]])
      rod(boat,zinc,[0,7.85,-.55],anchor,.017);
    const tie=x<670?-1:1;
    for(const end of [-1,1]) {
      const rail=[tie*.68,.69,end*1.55];
      rod(boat,wood,rail,[tie*1.54,.48,end*1.35],.023);
      rod(boat,chalk,[tie,0.27,end*.64],[tie,.73,end*.64],.083);
    }
    for(const [i,tone] of [0x1171bd,0x192022,chalk].entries())
      model(boat,cube,tone,.37,7.85-i*.15,-.55,.74,.15,.025);
  }

  // Timber harbour office. Its foundation meets the quay at z=-1.
  box(zinc,665,-.24,1.6,8.9,.8,5.25);
  box(rust,665,1.69,1.6,8.7,3.1,5.1);
  model(port,gable,rust,665,3.24,1.6,8.7,1.92,5.1);
  model(port,gable,zinc,665,3.27,1.6,9.3,2.08,5.72);
  for(const x of [661.6,663.2,666.8,668.4]) {
    box(chalk,x,1.65,4.19,1.29,1.84,.12);
    box(blue,x,1.65,4.26,1.07,1.65,.07);
    box(chalk,x,1.65,4.32,.05,1.66,.08);
    box(chalk,x,2,4.32,1.1,.05,.08);
  }
  box(chalk,665,1.26,4.18,1.64,2.43,.14);
  box(blue,665,1.24,4.28,1.42,2.28,.13);
  box(ochre,665.48,1.18,4.37,.15,.08,.07);
  // The compass rose on the end wall faces arriving passengers.
  for(const z of [.12,1.6,3.08]) {
    box(chalk,669.38,1.65,z,.1,1.73,1.15);
    box(blue,669.46,1.65,z,.09,1.55,.97);
    box(chalk,669.5,1.95,z,.07,.07,1.03);
  }
  for(const z of [-.88,4.08]) box(chalk,669.38,1.7,z,.14,3.14,.16);
  for(const [x,r,col] of [[669.37,.56,zinc],[669.43,.48,chalk]])
    model(port,trunk,col,x,3.76,1.6,r,.06,r).rotation.z=pi/2;
  for(const [dy,dz] of [[.32,.16],[-.32,-.16],[.09,-.18],[-.09,.18]])
    railing([669.49,3.76,1.6],[669.49,3.76+dy,1.6+dz],.034);
  obstacles.push([665,1.65,4.48,2.78]);
  board(665,2.94,4.34,6.1,.66,lettering("KÄRDLA SADAM","#193f54"),.4);
  for (const x of [661.9,668.1]) {
    box(wood,x,.46,6.1,1.9,.13,.53);
    for(const side of [-.7,.7]) box(zinc,x+side,.23,6.1,.1,.46,.39);
    obstacles.push([x,6.1,1,.34]);
  }
  pavements.push([665,4.5,4.7,5.5],[677,2.5,7.2,3.5]);
  compact(port);
}
