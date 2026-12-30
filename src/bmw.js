// Two-door 3 Series and four-door 5 Series. Each outline runs from the front valance to the boot.
// Coordinates: metres, positive z points towards the rear.
function coupe46(colour, plate) {
  return bmwBody(colour, plate, false);
}
function coupe92(colour, plate) {
  return bmwBody(colour, plate, true);
}

function sedan60(colour, plate) {
  return bmwBody(colour, plate, true, true);
}

function bmwBody(colour, plate, later, sedan=false) {
  detailMaterials();
  const car = new T.Group(), shell = new T.Group(), P=carParts;
  car.add(shell);
  const paint = new T.MeshPhysicalMaterial({
    color:colour, roughness:.32, metalness:.34, clearcoat:1, clearcoatRoughness:.05,
  });
  const piece = (geo, m, ...args) => model(shell,geo,m,...args);
  const panel = (m,n,k,fn) => patchMesh(shell,m,n,k,fn);
  const inset = (m,x,y,z,w,h,d,r) => piece(rounded(w,h,d,r),m,x,y,z);
  const mix = T.MathUtils.lerp;
  const L=sedan?2.283:later?2.185:2.115, W=sedan?.923:later?.891:.878, R=sedan?.339:later?.329:.318;
  const axles=sedan?[-1.481,1.407]:later?[-1.445,1.315]:[-1.416,1.309], arch=R+.045;
  const front=sedan?-.984:later?-.877:-.819, back=sedan?1.751:later?1.711:1.55;
  const nose=sedan?.754:later?.72:.705, shoulder=z=>nose+(.874-nose)*sin(pi*.5*Math.min(1,(z+L)/(front+L)))
    +(sedan?.136:later?.112:.063)*smooth(front,L-.27,z)-.045*smooth(L-.26,L,z);
  const base=z=>.163+.065*smooth(1.59,L,z);
  const width=z=>W-.128*smooth(1.53,L,-z)-.088*smooth(1.61,L,z);
  const flank=(y,z)=>{
    const t=(y-base(z))/(shoulder(z)-base(z));
    const flare=axles.reduce((n,a)=>n+.027*Math.exp(-(((z-a)/.405)**2)),0);
    const crease=.009*Math.exp(-(((t-.79)/.04)**2));
    return width(z)-.049*(1-smooth(0,.35,t))-.035*smooth(.79,1,t)+flare+crease;
  };
  const top=(q,z)=>{
    const y=shoulder(z), a=Math.abs(q);
    const ridge=.013*Math.exp(-(((a-.41)/.075)**2))*(1-smooth(-1.2,front,z));
    const crown=.077*(1-a*a)*smooth(L-.21,L,Math.abs(z));
    return [q*flank(y,z),y+.052*Math.sqrt(1-a**6)+.016*(1-a*a)+ridge,z+Math.sign(z)*crown];
  };

  // Insert exact arc samples in each wheel opening to avoid a polygonal step.
  const stations=Array.from({length:61},(_,i)=>mix(-L,L,i/60));
  for(const z of axles) for(let j=0;j<=18;j++) stations.push(z+arch*cos(j*pi/18));
  stations.sort((a,b)=>a-b);
  const n=stations.length-1, at=u=>stations[Math.round(n*u)];
  panel(paint,n,32,(u,v)=>top(2*v-1,at(u)));
  piece(cube,P.dark,0,.4,0,1.22,.42,2*L-.32);
  for(const f of [-1,1]){
    panel(paint,n,14,(u,v)=>{
      const z=at(u);
      let low=base(z);
      for(const a of axles) if(Math.abs(z-a)<arch-1e-6) low=R+Math.sqrt(arch**2-(z-a)**2);
      const y=mix(low,shoulder(z),v);
      return [f*flank(y,z),y,z];
    });
    for(const z of axles) {
      wheelArch(shell,f*(W-.162),R,z,arch-.003);
      panel(paint,32,3,(u,v)=>{
        const r=arch+.023*v, y=R+r*sin(pi*u), q=z+r*cos(pi*u);
        return [f*(flank(y,q)+.014*(1-v)),y,q];
      });
    }
    const strip=(material,y0,y1,bulge)=>panel(material,24,4,(u,v)=>{
      const z=mix(axles[0]+arch,axles[1]-arch,u), y=mix(y0,y1,v);
      return [f*(flank(y,z)+bulge*(.65+.35*sin(pi*v))),y,z];
    });
    strip(paint,.165,.247,.038);
    strip(P.trim,.152,.172,.028);
    if(!later) strip(P.trim,.461,.511,.014);
    for(const edge of sedan?[front+.063,.201,1.213]:[front+.063,.596]) panel(P.trim,1,16,(u,v)=>{
      const z=edge+.012*u+.025*sin(pi*v);
      const y=mix(edge>1?.711:.245,shoulder(z),v);
      return [f*(flank(y,z)+.003),y,z];
    });
    for(const z of sedan?[.037,1.041]:[.416]){
      const hy=shoulder(z)-.129;
      inset(paint,f*(flank(hy,z)+.008),hy,z,.162,.024,.016,.011).rotation.y=pi/2;
    }
    inset(later?P.white:P.amber,f*(flank(.726,-.887)+.004),.726,-.887,.068,.015,.009,.007).rotation.y=pi/2;
    const run=(a,b,q)=>Array.from({length:17},(_,j)=>top(f*q,mix(a,b,j/16)));
    seam(shell,run(-L+.04,front-.031,.838),.006);
    seam(shell,run(back+.028,L-.026,.78),.006);
  }
  for(const end of [-1,1]) {
    const z=end*L;
    panel(paint,32,12,(u,v)=>{
      const q=2*u-1, y=mix(base(z),top(q,z)[1],v);
      return [q*flank(Math.min(y,shoulder(z)),z),y,z+end*(1-q*q)*.077];
    });
    // Crown the bumpers and wrap their ends around to the wheel arches.
    const wrap=(material,low,high,out)=>panel(material,48,8,(u,v)=>{
      const p=2.4*u-1.2, q=Math.max(-1,Math.min(1,p)), turn=Math.max(0,Math.abs(p)-1);
      const y=mix(low,high,v), d=z-end*turn*1.35;
      const swell=out*(.64+.36*sin(pi*v));
      return [q*(flank(y,d)+swell*.54),y,d+end*(.078*(1-q*q)+swell)];
    });
    wrap(paint,base(z),end<0?.56:.583,.088);
    wrap(P.trim,base(z)-.008,base(z)+.028,.088);
    if(!later) wrap(P.trim,.446,.491,.102);
  }

  // The roof tapers into the rear quarter. The side glass follows a swept
  // belt line and hooks forward again where it meets the C-pillar.
  const side=(f,t,h,out=0)=>{
    const b=mix(front,back,t), roof=mix(sedan?-.316:later?-.059:-.158,sedan?1.063:later?.811:.898,t);
    const bow=sin(h*pi);
    const z=mix(b,roof,h)+(.08*t-.041)*bow;
    const x=mix((sedan?.808:.76)-.05*t,(sedan?.617:.555)-.035*t,h)+.027*bow+out;
    const y=mix(shoulder(b)+.009,(sedan?1.404:1.315)+.039*sin(pi*t)-.018*t,h);
    return [f*x,y,z];
  };
  const kink=h=>(sedan?.89:.86)+.044*sin(Math.min(1,h/.22)*pi/2)-.078*h;
  for(const f of [-1,1]){
    const band=(m,left,right,lo,hi,out)=>panel(m,16,12,(u,v)=>{
      const h=mix(lo,hi,v);
      return side(f,mix(left(h),right(h),u),h,out);
    });
    const start=()=>0, post=()=>.054, end=()=>1;
    band(clearGlass,post,kink,.064,.938,0);
    band(paint,start,post,0,1,.005);
    band(paint,kink,end,0,1,.005);
    band(paint,post,kink,0,.066,.005);
    band(paint,post,kink,.933,1,.005);
    const pillar=sedan?.419:.541;
    band(P.trim,()=>pillar,()=>pillar+(sedan?.048:.027),.066,.94,.004);
    if(sedan) band(P.trim,()=>.806,()=>.82,.066,.94,.003);
    band(P.alloy,post,kink,.052,.086,.009);
    band(P.alloy,post,kink,.917,.953,.01);
    band(P.alloy,h=>kink(h)-.008,h=>kink(h)+.008,.052,.953,.011);
    const mirror=inset(paint,f*.924,.985,front+.25,.195,.106,.123,.048);
    mirror.rotation.y=-f*.18;
    piece(cube,P.trim,f*.81,.944,front+.25,.18,.041,.067);
    inset(P.chrome,f*.916,.982,front+.322,.167,.076,.008,.031).rotation.y=-f*.18;
    if(later) piece(cube,P.white,f*.93,.973,front+.175,.15,.014,.017);
  }
  for(const t of [0,1]){
    const end=t?1:-1;
    const screen=(m,a,b,low,high,out)=>panel(m,20,10,(u,v)=>{
      const h=mix(low,high,v), q=mix(a,b,u), [x,y,z]=side(1,t,h);
      return [q*x,y+.03*(1-q*q)*h+out,z+end*(1-q*q)*(.12-.06*h)];
    });
    screen(clearGlass,-.927,.927,.037,.97,0);
    screen(paint,-1,-.923,0,1,.003);
    screen(paint,.923,1,0,1,.003);
    screen(P.trim,-.927,.927,0,.042,.004);
    screen(P.trim,-.927,.927,.963,1,.004);
  }
  panel(paint,20,18,(u,v)=>{
    const [x,y,z]=side(1,u,1,.005), q=v*2-1;
    return [q*x,y+.03*(1-q*q)+.004,z+(2*u-1)*.06*(1-q*q)];
  });
  const room={belt:.923,roof:sedan?1.461:1.372,dash:front+.203,front:sedan?.026:.19,rear:sedan?.786:later?.596:.656,back:back-.17,w:.68};
  const cabin=new T.Group();
  shell.add(cabin);
  carInterior(cabin,room);
  // Recess the rear seat backs below the sloping coupe roof.
  if(!sedan) for(const part of cabin.children) if(part.position.z>room.rear) part.position.y-=.052;
  if(later) piece(cone,paint,0,sedan?1.477:1.396,.639,.04,.11,.103).rotation.x=.41;
  else bone(shell,P.trim,[.52,.98,1.692],[.534,1.402,1.842],.006);
  for(const f of [-1,1]) bone(shell,P.trim,[f*.32-.11,.959,front-.1],[f*.32+.24,.994,front+.01],.008);

  // The wider, swept E92 housings get cool halo rings. E46 lamps sit lower
  // under a level brow, next to a separate amber indicator.
  const halo = new T.TorusGeometry(.056,.0065,6,24);
  const kidney=sedan?.289:later?.259:.22;
  const gx=kidney/2+.022;
  const leds=new T.MeshBasicMaterial({color:new T.Color(2.1,2.7,3.8)});
  for(const f of [-1,1]){
    const h=sedan?.187:later?.154:.134, y=sedan?.665:.65;
    inset(P.alloy,f*gx,y,-L-.083,kidney,h,.024,.053);
    inset(P.dark,f*gx,y,-L-.097,kidney-.027,h-.027,.025,.044);
    for(let i=-4;i<=4;i++) piece(cube,P.trim,f*gx+i*(kidney-.06)/8,y,-L-.126,.008,h-.034,.011);
    const cx=sedan?.553:later?.526:.466;
    const group=new T.Group();
    group.position.set(f*cx,y,-L-.057);
    group.rotation.order="YXZ";
    group.rotation.y=-f*.166;
    group.rotation.z=f*(sedan?.285:later?.184:.042);
    shell.add(group);
    const span=sedan?.452:later?.423:.376;
    model(group,rounded(span,.146,.039,.043),P.dark,0,0,0);
    for(const dx of [-.088,.073]){
      model(group,round,P.chrome,dx*f,0,-.021,.067,.067,.019);
      model(group,round,P.glass,dx*f,0,-.035,.051,.05,.016);
      model(group,round,later?P.white:P.lamp,dx*f,0,-.048,.033,.031,.011);
      model(group,halo,later?leds:P.alloy,dx*f,0,-.048);
    }
    model(group,rounded(span,.148,.006,.04),cabinTone.lens,0,0,-.054);
    if(sedan) {
      // Upturned eyebrow and outer corner marker that wrap onto the wing.
      bone(shell,P.white,[f*.327,.699,-L-.127],[f*.766,.793,-L-.039],.017);
      bone(shell,P.amber,[f*.766,.793,-L-.039],[f*.793,.78,-L+.151],.018);
    } else if(later) model(group,cube,leds,0,.061,-.065,.338,.013,.008);
    else inset(P.amber,f*.707,.659,-L-.025,.105,.127,.022,.035).rotation.y=-f*.39;
    inset(P.dark,f*.592,.326,-L-.121,.24,.122,.025,.042).rotation.y=-f*.17;
    piece(round,P.lamp,f*.601,.33,-L-.15,.045,.042,.019);
    // Outer tail lenses and narrow horizontal light guides.
    const tail=inset(P.red,f*.509,sedan?.762:.752,L+.059,sedan?.461:.418,sedan?.204:later?.142:.177,.034,.044);
    tail.rotation.y=f*.129;
    tail.rotation.z=f*(sedan?.203:later?.115:.034);
    const lens=inset(later?P.white:P.amber,f*.574,.795,L+.091,sedan?.305:later?.194:.236,.036,.009,.016);
    lens.rotation.y=f*.129;
    lens.rotation.z=tail.rotation.z;
    for(const dy of [-.052,-.026]) {
      const strip=piece(cube,P.red,f*.51,.75+dy,L+.097,.368,.014,.01);
      strip.rotation.copy(tail.rotation);
    }
    const x=later&&!sedan?f*.52:-.474+f*.054;
    piece(trunk,P.alloy,x,.241,L+.104,.047,.162,.047).rotation.x=pi/2;
    piece(trunk,P.dark,x,.241,L+.187,.036,.012,.036).rotation.x=pi/2;
  }
  if(sedan){
    inset(paint,0,.991,L+.022,1.31,.048,.165,.023);
    piece(cube,P.red,0,1.039,1.719,.359,.018,.036);
  }
  inset(P.dark,0,.307,-L-.167,.81,.132,.013,.05);
  for(let i=0;i<3;i++) piece(cube,P.trim,0,.264+i*.043,-L-.193,.76,.011,.011);
  inset(P.trim,0,.461,-L-.186,.52,.123,.013,.013);
  inset(P.trim,0,.713,L+.082,.533,.132,.014,.02);
  for(const rear of [false,true]){
    const mount=new T.Group();
    mount.position.set(0,rear?.843:nose+.093,rear?L+.081:-L+.058);
    mount.rotation.x=rear?pi/2:-.23;
    shell.add(mount);
    model(mount,trunk,P.alloy,0,0,0,.044,.009,.044);
    model(mount,trunk,P.dark,0,.004,0,.038,.007,.038);
    for(let j=0;j<4;j++) model(mount,new T.CylinderGeometry(.026,.026,.004,7,1,false,j*pi/2,pi/2),j%2?P.white:P.blue,0,.009,0);
  }
  compact(shell);
  for(const m of shell.children) if(m.isMesh) m.material.side=T.DoubleSide;
  plateMesh(shell,plate,.461,-L-.207,pi);
  plateMesh(shell,plate,.713,L+.104,0);
  const wheels=axles.flatMap(z=>[-1,1].map(f=>{
    const steer=new T.Group();
    steer.position.set(f*(W-.113),R,z);
    car.add(steer);
    const wheel=alloyWheel(steer,R,f,.114,sedan?5:later?10:7,P.alloy);
    return {steer:z<0?steer:null,wheel};
  }));
  contact(car,2.16,2*L+.58,.83);
  car.userData={wheels,shell,look:[colour,plate,sedan?"e60":later?"e92":"e46"],driver:carDriver(car,room,plate.charCodeAt(0)+plate.length)};
  scene.add(car);
  return car;
}
