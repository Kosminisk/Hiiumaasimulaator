// The town centre uses local metre positions. Keep the entrances open towards +z.
function makeKardlaHouses() {
  const cream = 0xfff6df, slate = 0x384849, wood = 0x985732, dark = 0x23434b;
  function pad(x,z,w,d) {
    pavements.push([x,z,w/2,d/2]);
    fixed(cube,0xc0bcae,x,.012,z,w,.04,d,0,surfaces.concrete);
  }
  function bench(x,z) {
    for (const f of [-1,1]) {
      block(slate,x+f*.79,.23,z,.09,.46,.54);
      block(slate,x+f*.79,.64,z-.23,.07,.63,.07);
    }
    for (let i=0;i<3;i++) block(wood,x,.48,z+(i-1)*.18,2.1,.07,.16);
    for (let i=0;i<2;i++) block(wood,x,.72+i*.2,z-.18,2.1,.15,.06);
    obstacles.push([x,z,1.14,.42]);
  }

  // Püha Ristija Johannese kirik. West bell tower and tall round-headed windows.
  {
    const x=672, z=70, tower=x-6.55;
    house(x+1.6,z,12.6,7.7,6.1,cream,"plaster",slate,"metal");
    obstacles.push([x+1.6,z,6.65,4.27],[tower,z,2.46,2.47]);
    const arch = new T.CylinderGeometry(.5,.5,1,24).rotateX(pi/2);
    for (const side of [-1,1]) {
      const wall=z+side*3.89;
      for(let j=0;j<5;j++) {
        const a=x-3.18+j*2.39;
        for(const [w,tone,depth] of [[1.49,0xdecfb5,.1],[1.2,dark,.15]]) {
          const face=wall+side*depth;
          block(tone,a,3,face,w,3.08,.12);
          fixed(arch,tone,a,4.53,face,w,w,.12);
        }
        block(cream,a,3.26,wall+side*.22,.078,3.66,.08);
        for (const y of [2.4,3.47,4.54]) block(cream,a,y,wall+side*.22,1.22,.08,.08);
        block(0xc3b9ab,a,1.38,wall+side*.18,1.66,.16,.38);
      }
    }
    fixed(cube,cream,tower,5.65,z,4.26,11.3,4.26,0,surfaces.plaster);
    for(const y of [.36,6.21,8.06,11.2]) block(0xe4ddca,tower,y,z,4.68,.22,4.68);
    doorAt(tower,z+2.17,1.65,2.73,wood);
    for(const f of [-1,1]) {
      for(const dx of [-.54,.54]) {
        block(dark,tower+dx,9.52,z+f*2.14,.74,1.61,.12);
        block(dark,tower+f*2.14,9.52,z+dx,.12,1.61,.74);
        for(let i=0;i<5;i++) {
          block(slate,tower+dx,8.86+i*.32,z+f*2.22,.76,.1,.11);
          block(slate,tower+f*2.22,8.86+i*.32,z+dx,.11,.1,.76);
        }
      }
    }
    const steeple = new T.ConeGeometry(1,1,4);
    fixed(steeple,slate,tower,14.4,z,3.51,6.44,3.51,pi/4,surfaces.metal);
    fixed(round,0xc59338,tower,17.65,z,.24,.24,.24);
    block(0xd0a14e,tower,18.3,z,.09,1.4,.09);
    block(0xd0a14e,tower,18.52,z,.89,.09,.09);
    pad(tower,z+4,3,3.9);
  }

  // Linnapark. Keep the centre line from the church to the stage free.
  {
    const crown = new T.IcosahedronGeometry(1,1);
    for(const [i,[x,z]] of [[657,86],[664,84],[673,88],[681,85],[678,98],[682,105],[657,113],[676,113]].entries()) {
      if(nearRoad(x,z,5) || blocked(x,z)) continue;
      const h=4.8+1.4*sin(i*3.7);
      fixed(trunk,0x685544,x,h/2,z,.2,h,.2);
      for(const f of [-1,0,1]) fixed(crown,[0x658842,0x769346,0x839d55][f+1],x+f*1.13,h+.55-f*f,z+.64*f,1.85,2.46,1.92);
      obstacles.push([x,z,.39,.39]);
    }
    pad(670,99,2.3,31);
    pad(663,108,14,2.1);
    for(const z of [91,103,112]) bench(674,z);

    // Laululava. Arched timber sounding board, stepped risers and a deep eave.
    const x=663,z=101;
    for(let i=0;i<5;i++) block(wood,x,.14+i*.23,z+3.45-i*1.61,11.2,.27,1.66);
    for(let i=-16;i<=16;i++) {
      const a=x+i*.345,h=4+2.35*cos(i*pi/32);
      block(i%2 ? 0xb27345 : 0xb87e50,a,h/2,z-3.88,.337,h,.19);
      block(slate,a,h+.08,z,.35,.2,8.44);
      if(i%4===0) block(cream,a,h-.13,z,.16,.23,8.52);
    }
    for(const side of [-1,1]) for(const dz of [-3.6,0,3.6])
      block(wood,x+5.52*side,2,z+dz,.26,4,.26);
    obstacles.push([x,z,5.82,4.5]);
  }

  // Pikk maja at Vabrikuväljak. Timber boards, white casings and four flues.
  {
    const x=630,z=52;
    house(x,z,18.8,6.4,3.39,0xd3a35b,"planks",0x733e34,"tiles");
    for(let i=-4;i<=4;i++) if(i) windowAt(x+i*2.05,1.93,z+3.22,1.06,1.56,cream);
    for(const dx of [-7,-2.8,2.8,7]) {
      fixed(cube,0x9b513e,x+dx,6.43,z,.52,1.5,.57,0,surfaces.brick);
      block(0x503832,x+dx,7.16,z,.66,.16,.7);
    }
    doorAt(x,z+3.24,1.48,2.4,0x36554f);
    board(x,3.05,z+3.34,3.58,.42,lettering("HIIUMAA MUUSEUM","#35564f"));
    obstacles.push([x,z,9.78,3.63]);
    pad(x,z+4.49,3,2.52);
  }

  // Walk-in shelter, route sign and benches.
  {
    const x=628,z=86;
    pad(x,z,13,6);
    block(dark,x,3.24,z,12,.23,5.24);
    for(let i=-2;i<=2;i++) {
      block(slate,x+i*2.85,1.58,z-1.94,.14,3.18,.16);
      if(i<2) fixed(cube,0xb7d8d9,x+i*2.85+1.425,1.64,z-1.94,2.76,2.87,.05,0,glassMaterial);
    }
    obstacles.push([x,z-1.94,5.91,.27]);
    for(const f of [-1,1]) {
      block(slate,x+5.7*f,1.58,z+1.88,.18,3.18,.18);
      obstacles.push([x+5.7*f,z+1.88,.26,.26]);
      bench(x+f*3.3,z-1.14);
    }
    board(x,3.14,z+2.65,6,.63,lettering("KÄRDLA BUSSIJAAM","#154d8a"));
    board(x,1.99,z-1.82,2.7,.64,lettering("Käina   •   Kõpu   •   Sõru","#ffedcd","#243e49"));
  }

  // Culture centre. Glazed foyer and recessed double doors under the portico.
  {
    const x=618,z=135;
    fixed(cube,0xd9cdb6,x,3.76,z-1,16.9,7.52,6.8,0,surfaces.plaster);
    block(slate,x,7.58,z-1,17.42,.22,7.24);
    block(slate,x,3.4,z+3.53,16.9,.18,2.87);
    pad(x,z+4.19,17,3.32);
    for (const f of [-1,1]) {
      for(let i=1;i<=4;i++) {
        const a=x+f*i*1.84;
        windowAt(a,5.71,z+2.43,1.36,1.96,cream);
        windowAt(a,1.84,z+2.43,1.46,2.41,dark);
        if(i%2===0) {
          block(cream,a,1.66,z+4.54,.36,3.32,.36);
          obstacles.push([a,z+4.54,.37,.37]);
        }
      }
      doorAt(x+f*.69,z+2.48,1.15,2.58,dark);
    }
    board(x,3.62,z+5.01,10,.88,lettering("KÄRDLA KULTUURIKESKUS","#254149"));
    obstacles.push([x,z-1,8.8,3.87]);
  }
}
