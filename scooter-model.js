// Scooter coordinates are in metres, with the front along -Z. Keep the two
// wheel pivots outside the compacted body so the bike can roll independently.
function makeScooter({name, paint, accent, style}) {
  const root = new T.Group(), body = new T.Group();
  root.name = name;
  root.add(body);
  const zip = style === 3, aero = style === 1;
  const front = zip ? -.705 : -.76, rear = zip ? .635 : .73;
  const radius = zip ? .272 : .303;
  const dark = 0x171b22, rubber = 0x101115, alloy = 0xafbbc2;
  const tuned = style > 0;
  const shell = new T.MeshPhysicalMaterial({
    color: paint, roughness: .32, metalness: .18, clearcoat: .85,
    clearcoatRoughness: .17
  });
  const lamp = new T.MeshStandardMaterial({color:0xffffff, emissive:0xc2efff, emissiveIntensity:1.75});
  const brake = new T.MeshStandardMaterial({color:0xe3291f, emissive:0xf01506, emissiveIntensity:1.3});
  const part=(geo,color,x,y,z,w,h,d)=>model(body,geo,color,x,y,z,w,h,d);
  const bar=(a,b,r,c)=>rod(body,c,a,b,r);
  const ball=new T.SphereGeometry(1,14,9);
  // Loft the panels through cross sections [longitudinal position, centre
  // height, half width, half height]. Flat shoulders give the SR its crease.
  function panel(color, sections, exponent=.68){
    const points=[],indices=[],N=20;
    const curve=t=>Math.sign(t)*Math.pow(Math.abs(t),exponent);
    for(const [z,y,w,h] of sections){
      for(let i=0;i<N;i++){
        const a=2*pi*i/N;
        points.push(w*curve(cos(a)),y+h*curve(sin(a)),z);
      }
    }
    const last=(sections.length-1)*N;
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      for(let b=0;b<last;b+=N)
        indices.push(b+i,b+j,b+j+N,b+i,b+j+N,b+i+N);
      if(i>0&&i<N-1)indices.push(0,j,i,last,last+i,last+j);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    part(geo,color,0,0,0);
  }
  const wheels=[];
  for(const z of [front,rear]){
    const wheel=new T.Group();
    root.add(wheel);wheels.push(wheel);wheel.position.set(0,radius,z);
    const thick=z===front?.061:.073;
    const ring=(r,t,c,x=0)=>model(wheel,new T.TorusGeometry(r,t,8,32),c,x,0,0).rotation.y=pi/2;
    ring(radius-thick,thick,rubber);
    ring(radius-.115,.026,dark);
    for(const f of [-1,1])ring(radius-.108,.009,tuned?accent:alloy,f*.036);
    const spokes=[5,3,6,4,7][style];
    for(let i=0;i<spokes;i++){
      const a=i*2*pi/spokes;
      rod(wheel,tuned?accent:alloy,
        [0,.035*cos(a+.6),.035*sin(a+.6)],
        [0,(radius-.11)*cos(a),(radius-.11)*sin(a)],aero?.026:.014);
    }
    model(wheel,trunk,alloy,0,0,0,.045,.18,.045).rotation.z=pi/2;
    model(wheel,trunk,alloy,-.061,0,0,.12,.012,.12).rotation.z=pi/2;
    for(let i=0;i<10;i++){
      const a=i*pi/5;
      model(wheel,trunk,dark,-.069,.094*cos(a),.094*sin(a),.009,.005,.009).rotation.z=pi/2;
    }
    compact(wheel);
  }
  root.userData.wheels=wheels;
  root.userData.radius=radius;
  // Tread plate and vented lower fairing.
  panel(shell,[[-.55,.47,.14,.08],[-.44,.36,.225,.076],[-.14,.323,.224,.052],[.12,.353,.20,.076],[.29,.43,.13,.06]]);
  part(cube,rubber,0,.364,-.215,.442,.032,.42);
  for(let i=0;i<6;i++)part(cube,dark,0,.382,-.38+.062*i,.404,.006,.018);
  // Steering column, fork sliders, high front wheel guard and headlamp cowl.
  bar([0,.66,front],[0,1.235,-.606],.052,dark);
  const guard = new T.TorusGeometry(radius+.037,.038,9,24,1.96);
  const fender=part(guard,shell,0,radius,front,1,1,2.95);
  fender.rotation.order="YXZ";fender.rotation.y=pi/2;
  guard.rotateZ(.69);
  panel(shell,[
    [zip?-.865:-.955,.897,.083,.05],[-.828,.91,zip?.205:.236,.146],
    [-.69,.881,.249,.206],[-.577,.762,.223,.275],[-.485,.61,.187,.241],
    [-.412,.482,.149,.111]
  ],zip?.97:aero?.58:.76);
  panel(dark,[[-.816,1.009,.154,.038],[-.68,1.081,.19,.069],[-.548,1.136,.16,.065],[-.497,1.115,.105,.044]]);
  if(zip){
    part(ball,dark,0,1.2,-.68,.145,.131,.097);
    part(ball,lamp,0,1.2,-.73,.112,.103,.071);
  }else if(aero){
    part(ball,lamp,0,.921,-.898,.14,.071,.074);
    part(cube,accent,0,.80,-.854,.063,.071,.027);
  }
  for(const f of [-1,1]){
    bar([f*.102,radius,front],[f*.102,.53,front+.036],.03,alloy);
    bar([f*.102,.52,front+.036],[f*.102,.83,-.65],.022,dark);
    if(!zip&&!aero){
      const eye=part(ball,lamp,.114*f,.919,-.883,.102,.049,.054);
      eye.rotation.z=f*.34;eye.rotation.y=-f*.39;
    }
    bar([.206*f,.902,-.807],[.237*f,1.008,-.676],.014,accent);
    bar([0,1.198,-.605],[f*.314,1.25,-.61],.022,alloy);
    bar([f*.282,1.25,-.59],[f*.438,1.25,-.59],.028,rubber);
    bar([f*.431,1.25,-.59],[f*.45,1.25,-.59],.028,accent);
    bar([f*.276,1.25,-.603],[f*.415,1.253,-.667],.009,alloy);
    // Folding mirrors have shorter stems on the tuned variants.
    const tip=tuned?1.326:1.408;
    bar([f*.252,1.25,-.62],[f*.37,tip,-.69],.008,dark);
    part(ball,dark,f*.39,tip,-.69,.078,.043,.028);
    part(ball,alloy,f*.39,tip,-.675,.066,.034,.02);
  }
  part(cube,dark,0,1.212,-.583,.223,.099,.085).rotation.x=.29;
  part(cube,0x6dccd2,0,1.226,-.538,.14,.056,.008).rotation.x=.29;
  // Low rider saddle, rising passenger cushion and a different tail for each tune.
  const tail=[.9,.984,.96,.822,1.015][style],lift=[.885,.957,.929,.882,.978][style];
  panel(shell,[[-.09,.57,.131,.185],[.02,.656,.192,.241],[.238,.722,.21,.23],
    [.437,.801,.247,.165],[tail-.19,.849,.245,.144],[tail,lift,.167,.083]],zip?.94:.62);
  panel(rubber,[[-.033,.943,.086,.041],[.103,.977,.165,.063],[.288,.972,.19,.068],
    [.421,.996,.201,.057],[tail-.178,lift+.137,.19,.061],[tail-.071,lift+.125,.105,.029]],.81);
  part(cube,brake,0,lift+.013,tail+.005,.275,.061,.023);
  part(cube,dark,0,lift-.136,tail-.044,.193,.165,.023).rotation.x=-.24;
  part(cube,0xfaf0c1,0,lift-.142,tail-.024,.157,.093,.014).rotation.x=-.24;
  for(const f of [-1,1]){
    part(ball,0xff8822,.19*f,lift-.023,tail-.042,.044,.024,.044);
    bar([f*.221,.354,-.38],[f*.22,.347,-.072],.013,accent);
    bar([f*.222,.743,.25],[f*.252,.91,tail-.224],.023,accent);
    bar([f*.24,.767,.39],[f*.251,.842,tail-.198],.012,0xf7f5e3);
    if(tuned)for(let k=0;k<style;k++)
      part(cube,accent,.25*f,.887,.48+k*.054,.012,.119,.024).rotation.x=.57;
    bar([.117*f,radius,rear],[.111*f,.432,.126],.039,dark);
  }
  // Transmission case and coil-over.
  part(ball,0x393e47,-.142,.374,.41,.098,.103,.362).rotation.x=.11;
  bar([-.129,radius,rear],[-.17,.732,rear-.132],.019,alloy);
  for(let k=0;k<8;k++)
    part(new T.TorusGeometry(.042,.008,5,12),accent,-.14-k*.003,.41+k*.036,rear-.03-k*.011).rotation.x=1.27;
  // Expansion chamber and contrasting silencer with a recessed outlet.
  const height=[.355,.442,.476,.442,.546][style];
  bar([.097,.43,.098],[.169,.245,.292],.031,0xbd8051);
  bar([.169,.245,.292],[.185,.29,rear],.065,tuned?0x866049:dark);
  bar([.185,.29,rear],[.21,height-.068,tail-.18],.029,alloy);
  const end=[.217,height,tail+.084];
  bar([.21,height-.099,tail-.259],end,.068,tuned?0x354254:alloy);
  bar([.217,height-.01,tail+.063],end,.073,accent);
  bar(end,[.217,height+.008,tail+.109],.039,rubber);
  compact(body);
  return root;
}
