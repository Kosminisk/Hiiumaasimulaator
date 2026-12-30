// A compressed Keskväljak, with the harbour to the north and Selver to the south.
const squareStop = [743, 238], clothingStop = [733, 235];
const { setupSquare, updateSquare } = (() => {
  const brass = 0xc49b56, steel = 0x25373c, cream = 0xfff4d8, cedar = 0x9a5832;
  const leaf = new T.IcosahedronGeometry(1, 1);
  let animate;

  function paving() {
    // Cut limestone with darker courses and an inlaid brass compass rose.
    for (const [x, z, w, d] of [[743, 234.5, 30, 15], [740, 246.5, 4, 9]]) {
      pavements.push([x, z, w/2, d/2]);
      const map = canvasTexture(w*64, d*64, (g, width, height) => {
        g.fillStyle = "#776e65";
        g.fillRect(0, 0, width, height);
        for (let j=0; j<height/16; j++) for (let i=-1; i<width/32; i++) {
          const tint = Math.floor(67+6*sin(13*i+9*j*j));
          g.fillStyle = 'hsl(32 11% '+tint+'%)';
          g.fillRect(32*i+(j%2)*16, j*16, 31, 15);
        }
        for(const inset of [14, 30]){
          g.strokeStyle = inset===14 ? "#595657" : "#b47d50";
          g.lineWidth = inset===14 ? 14 : 4;
          g.strokeRect(inset,inset,width-2*inset,height-2*inset);
        }
        if(w===4) return;
        g.translate(width/2, 11*64);
        for (const [r,color] of [[184,"#59666a"],[178,"#d4aa6d"],[174,"#375a63"],[144,"#d4aa6d"],[140,"#e3cfac"]]){
          g.fillStyle=color;
          g.beginPath();
          g.arc(0,0,r,0,2*pi);
          g.fill();
        }
        for(let i=0;i<16;i++){
          const len=i%2 ? 80 : i%4 ? 108 : 136;
          for(const f of [-1,1]){
            g.fillStyle=f<0 ? "#215568" : "#bc733d";
            g.beginPath();
            g.moveTo(0,0);
            g.lineTo(f*19,-34);
            g.lineTo(0,-len);
            g.fill();
          }
          if(i%4===0) letteringAt(["N","E","S","W"][i/4]);
          g.rotate(pi/8);
        }
        function letteringAt(text) {
          g.fillStyle="#ffe1a3";
          g.font="bold 23px serif";
          g.textAlign="center";
          g.fillText(text,0,-151);
        }
      });
      const floor=model(scene,new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map}),x,.033,z);
      floor.rotation.x=-pi/2;
      floor.receiveShadow=true;
    }
  }

  function shop(x, w, color, name, sign, type) {
    const modern=type===2, h=modern ? 4.3 : 6, z=232;
    obstacles.push([x,229.65,w/2+.24,2.95]);
    fixed(cube,color,x,h/2,229.5,w,h,5,0,modern?surfaces.brick:surfaces.planks);
    block(steel,x,.22,z,w,.36,.19);
    if(modern) {
      block(steel,x,h,229.5,w+.44,.32,5.6);
      for(let j=0;j<20;j++) block(cedar,x-w/2+.2+j*w/20,3.98,z+.13,.14,.57,.21);
    } else {
      fixed(gable,0xa4482f,x,h,229.5,w+.24,2,5.8,0,surfaces.tiles);
      block(cream,x,h-.14,z+.18,w+.25,.22,.35);
      fixed(cube,0x964a35,x-w*.32,h+1.6,229.6,.59,1.8,.61,0,surfaces.brick);
      block(steel,x-w*.32,h+2.55,229.6,.75,.12,.76);
      for(const f of [-1,0,1]) windowAt(x+f*w*.32,4.7,z,1.24,1.47,cream);
      for(const f of [-1,1]) block(cream,x+f*(w/2-.14),3,z,.21,6,.22);
    }
    const sw=modern?7.4:6.1;
    block(steel,x,3.17,z+.22,sw+.14,.99,.25);
    board(x,3.17,z+.355,sw,.88,lettering(name,sign,"#fff8dd"),.47);
    doorAt(x,z+.1,1.48,2.53,steel);
    for(const f of [-1,1]){
      const mid=x+f*(w/4+.37), width=w/2-1.42;
      block(steel,mid,1.47,z+.1,width+.18,2.24,.19);
      // Recessed shop displays behind panes, framed by timber mullions.
      block(0x463634,mid,1.47,z+.208,width,2.1,.04);
      for(let j=0;j<4;j++) {
        const a=mid+width*(j-1.5)/4;
        if(type===0) {
          const coat=[0xc9573f,0x429494,0xe9a33c,0x50729a][f<0?j:3-j];
          block(brass,a,2.21,z+.28,.02,.26,.02);
          block(coat,a,1.63,z+.28,.41,.92,.11);
          for(const k of [-1,1]) block(coat,a+k*.237,1.82,z+.28,.11,.44,.105);
          block(cream,a,2.05,z+.345,.135,.095,.01);
          block(0x263855,a,.88,z+.28,.37,.59,.08);
        } else {
          for(let row=0;row<3;row++) {
            const hue=[0x86b456,0xe3aa38,0xc8482e,0xe4cc85][(j+row)%4];
            for(let k=-1;k<=1;k++) fixed(leaf,type===1?0xe8a452:hue,a+k*.19,.68+row*.53,z+.29,.115,type===1?.1:.19,.08);
          }
        }
      }
      for(const y of type===0?[.51,2.29]:[.48,1.01,1.54,2.07]) block(cedar,mid,y,z+.30,width,.068,.19);
      fixed(cube,0xffffff,mid,1.48,z+.419,width,2.07,.014,0,glassMaterial);
      for(const dx of [-.5,0,.5]) block(steel,mid+dx*width,1.48,z+.435,.062,2.14,.065);
      fixed(cube,0xbfdce2,x+f*.345,1.45,z+.2,.61,1.7,.023,0,paneMaterial);
      block(brass,x+f*.108,1.22,z+.24,.042,.42,.056);
      for(let k=0;k<11;k++) {
        const a=mid+width*(k-5)/11, c=type===2?0x155695:k%2?cream:type===1?0xb44331:0x28726b;
        block(c,a,2.67,z+.57,width/11,.091,.96);
        block(c,a,2.568,z+1,width/11,.21,.062);
      }
    }
  }

  function terrace() {
    for(const x of [739,747]){
      const z=234.8;
      obstacles.push([x,z,1.08,1.07]);
      fixed(trunk,steel,x,1.26,z,.045,2.5,.045);
      fixed(cone,0xb44033,x,2.49,z,1.36,.56,1.36);
      fixed(trunk,cream,x,2.17,z,1.32,.08,1.32);
      fixed(trunk,cedar,x,.79,z,.68,.09,.68);
      for(const f of [-1,1]){
        block(cedar,x+f*.87,.51,z,.44,.08,.51);
        block(cedar,x+f*1.04,.81,z,.055,.5,.5);
        for(const k of [-1,1]) block(steel,x+f*.87,.29,z+k*.18,.32,.49,.038);
        fixed(trunk,cream,x+f*.42,.919,z,.088,.16,.088);
      }
    }
    for(const x of [731,755]){
      const z=240.3;
      bench(x,z);
      obstacles.push([x,z,2.48,.88]);
      for(const f of [-1,1]){
        const a=x+f*1.74;
        fixed(trunk,steel,a,.39,z,.57,.72,.57);
        fixed(trunk,brass,a,.69,z,.58,.048,.58);
        fixed(trunk,cedar,a,1.54,z,.094,1.82,.094);
        fixed(leaf,0x497735,a,2.93,z,1.09,1.26,1.13);
        fixed(leaf,0x75963d,a+.23,3.45,z-.18,.89,.98,.89);
        for(let j=0;j<12;j++){
          const p=a+.44*cos(j*pi/6), q=z+.44*sin(j*pi/6);
          fixed(leaf,0x427445,p,.8,q,.19,.18,.19);
          fixed(leaf,j%2?0xe36354:0xffcb45,p,.957,q,.11,.089,.11);
        }
      }
    }
  }

  function clock() {
    const x=743,z=232.54;
    // A small street clock on the cafe gable, showing the actual island time.
    block(cream,x,6.64,231.7,2.05,2.54,1.36);
    block(steel,x,7.99,231.7,2.37,.19,1.62);
    board(x,6.82,z,1.84,1.84,(g,w,h)=>{
      g.fillStyle="#fff4d8";
      g.fillRect(0,0,w,h);
      g.translate(w/2,h/2);
      for(const [r,c] of [[497,"#244043"],[460,"#bb8d44"],[424,"#fff2d6"]]){
        g.fillStyle=c;
        g.beginPath();
        g.arc(0,0,r,0,2*pi);
        g.fill();
      }
      g.fillStyle="#27383a";
      for(let j=0;j<12;j++){
        g.fillRect(-13,-395,26,80);
        g.rotate(pi/6);
      }
    });
    const hands=[.44,.64].map(length=>{
      const hand=new T.Group();
      hand.position.set(x,6.82,z+.03+length*.04);
      scene.add(hand);
      model(hand,cube,steel,0,length/2-.07,0,.06,length+.14,.025);
      return hand;
    });
    return ()=>{
      const [h,m]=islandTime().slice(0,5).split(":").map(Number);
      hands[0].rotation.z=-pi*(h+m/60)/6;
      hands[1].rotation.z=-pi*m/30;
    };
  }

  function festoon() {
    const strings=new T.Group(), lights=new T.Group();
    scene.add(strings,lights);
    const bulbs=[0xffad48,0x40b8ff,0xff5572,0xffeda2].map(color=>new T.MeshBasicMaterial({color}));
    const wire=new T.MeshBasicMaterial({color:steel});
    for(const z of [236.9,240.35]) {
      for(const x of [728.37,757.63]){
        obstacles.push([x,z,.39,.39]);
        fixed(trunk,steel,x,2.82,z,.079,5.64,.079);
        fixed(trunk,steel,x,.37,z,.196,.74,.196);
        fixed(trunk,brass,x,5.38,z,.18,.15,.18);
        fixed(round,0xffffff,x,5.68,z,.26,.26,.26,0,lampMaterial);
      }
      const curve=[];
      for(let i=0;i<=44;i++){
        const a=728.37+29.26*i/44, b=5.28-1.44*sin(pi*i/44);
        curve.push(new T.Vector3(a,b,z));
        if(i>0 && i<44) {
          model(strings,trunk,wire,a,b-.055,z,.029,.11,.029);
          model(lights,leaf,bulbs[i%4],a,b-.18,z,.09,.117,.09);
        }
      }
      model(strings,new T.TubeGeometry(new T.CatmullRomCurve3(curve),44,.014,4),wire,0,0,0);
    }
    compact(strings);
    compact(lights);
    let elapsed=0;
    return dt=>{
      elapsed+=dt;
      const finale=s.story>=storyDrives.length;
      lights.visible=strings.visible=finale;
      if(finale) bulbs.forEach((m,i)=>m.color.set([0xffad48,0x40b8ff,0xff5572,0xffeda2][i]).multiplyScalar(5+3*sin(elapsed*3+i*pi/2)));
    };
  }

  function setupSquare() {
    paving();
    shop(733,9.7,0x8db7a5,"SAMAARIA","#175750",0);
    shop(743,9.7,0xeebc73,"Väljaku kohvik","#93382d",1);
    shop(753,9.7,0xcab599,"Hiiu Konsum","#145294",2);
    terrace();
    block(steel,743,4.72,232.29,3.41,1.32,.19);
    board(743,4.72,232.4,3.26,1.17,(g,w,h)=>{
      lettering("K Ä R D L A","#17414a","#fff0c8")(g,w,h*.65);
      g.translate(0,h*.65);
      lettering("K E S K V Ä L J A K","#17414a","#f2bb61")(g,w,h*.35);
    });
    const tick=clock(), flash=festoon();
    animate=dt=>{tick();flash(dt);};
  }
  function updateSquare(dt) {
    if(animate && Math.hypot(camera.position.x-743,camera.position.z-238)<180) animate(dt);
  }
  return { setupSquare, updateSquare };
})();
