// The last asphalt point is also the destination for several missions.
// Measure all signs from that point, facing back along the final straight.
const roadEnds = [
  [6, "Kõrgessaare", 9, 6],
  [7, "Kalana", 13],
  [8, "Lehtma", 12],
  [9, "Sarve", 7, 6],
  [12, "Emmaste", 15],
  // Keep the terminal steps open. The barrier protects the runway access.
  [13, "Kärdla lennujaam", 8, 5.8, 6.1],
].map(([index, name, warning, distance, offset=0]) => {
  const [x,z] = roads[index].at(-1), [a,b] = roads[index].at(-2);
  const length = Math.hypot(x-a,z-b);
  return {x,z,name,warning,distance,offset,u:(x-a)/length,v:(z-b)/length,closed:false};
});

const { setupSigns, updateSigns } = (() => {
  const metal=0x9ca5aa, rubber=0x26272b;
  let time=0, flash;

  // Reflective sheeting stays readable in low light. All locations share the maps.
  function sheet(w,h,paint) {
    const map=canvasTexture(w,h,paint);
    return new T.MeshStandardMaterial({map, roughness:.36, emissive:0xffffff,
      emissiveMap:map, emissiveIntensity:.46});
  }
  function warningMark(g,w,h) {
    g.fillStyle="#f8fafa";
    g.fillRect(0,0,w,h);
    g.fillStyle="#064d9e";
    g.fillRect(7,7,w-14,h-14);
    g.fillStyle="#fff";
    g.fillRect(102,79,52,141);
    g.fillRect(47,32,162,63);
    g.fillStyle="#ed1024";
    g.fillRect(54,39,148,49);
  }
  function stripes(g,w,h) {
    g.fillStyle="#faf8e9";
    g.fillRect(0,0,w,h);
    g.fillStyle="#ce1020";
    for(let i=0;i<8;i++){
      const x=128*i, slant=i<4?51:-51;
      g.beginPath();
      g.moveTo(x,0);
      g.lineTo(x+65,0);
      g.lineTo(x+65+slant,h);
      g.lineTo(x+slant,h);
      g.fill();
    }
  }

  function setupSigns() {
    const deadEnd=sheet(256,256,warningMark), rail=sheet(1024,84,stripes);
    const notice=sheet(512,104,(g,w,h)=>{
      g.fillStyle="#191d21";
      g.fillRect(0,0,w,h);
      g.fillStyle="#ffdf4a";
      g.fillRect(6,6,w-12,h-12);
      g.fillStyle="#191d21";
      g.font="bold 65px Arial";
      g.textAlign="center";
      g.fillText("TEE SULETUD",w/2,76,w-42);
    });
    const red=new T.MeshStandardMaterial({color:0xc70c19,emissive:0x85000c});
    const white=new T.MeshBasicMaterial({color:0xfffdf0});
    flash=new T.MeshBasicMaterial({color:0xffba24});
    const disc=new T.CylinderGeometry(1,1,1,48);
    const face=(group,m,w,h,y,z)=>model(group,new T.PlaneGeometry(w,h),m,0,y,z);

    for(const end of roadEnds){
      const {x,z,u,v,warning,distance,offset}=end;
      const place=(ahead,right)=>{
        const a=x+u*ahead-v*right, b=z+v*ahead+u*right;
        const group=new T.Group();
        group.position.set(a,ground(a,b),b);
        group.rotation.y=Math.atan2(-u,-v);
        return group;
      };
      // Test each full collision box, including its corners, before adding it.
      const clear=([a,b,w,d])=>{
        for(const i of [-1,0,1]) for(const j of [-1,0,1]){
          const p=a+i*w, q=b+j*d;
          if(!dryGround(p,q) || offRoad(p,q)<3.6 || blocked(p,q)) return false;
        }
        return true;
      };
      const post=place(-warning,4.7);
      const pole=[post.position.x,post.position.z,.154,.154];
      if(clear(pole)){
        obstacles.push(pole);
        scene.add(post);
        model(post,trunk,metal,0,1.26,0,.044,2.52,.044);
        model(post,trunk,rubber,0,.12,0,.087,.24,.087);
        model(post,cube,metal,0,2.14,.067,.932,.932,.054);
        face(post,deadEnd,.91,.91,2.14,.098);
        for(const y of [1.84,2.43]) model(post,cube,metal,0,y,.014,.68,.054,.06);
        compact(post);
      }
      if(!distance) continue;
      const gate=place(distance,offset);
      // Narrow boxes along the beam follow diagonal roads without fencing off the verge.
      const boxes=[-1.6,-.8,0,.8,1.6].map(t=>[gate.position.x-v*t,gate.position.z+u*t,
        .42*Math.abs(v)+.23*Math.abs(u), .42*Math.abs(u)+.23*Math.abs(v)]);
      if(!boxes.every(clear)) continue;
      obstacles.push(...boxes);
      end.closed=true;
      scene.add(gate);
      for(const f of [-1,1]){
        const a=f*1.63;
        model(gate,cube,rubber,a,.071,0,.46,.142,.87);
        model(gate,cube,metal,a,.764,0,.088,1.4,.083);
        model(gate,trunk,rubber,a,1.405,0,.123,.078,.123);
        model(gate,trunk,flash,a,1.514,0,.106,.157,.106);
        model(gate,round,flash,a,1.59,0,.106,.072,.106);
        model(gate,trunk,metal,a,1.518,0,.109,.016,.109);
      }
      for(const y of [.48,1.11]){
        model(gate,cube,metal,0,y,.082,4.08,.344,.074);
        for(const f of [-1,1]) {
          const panel=face(gate,rail,4.06,.327,y,.082+f*.041);
          if(f<0) panel.rotation.y=pi;
        }
      }
      model(gate,trunk,metal,0,1.198,0,.042,2.31,.042);
      model(gate,cube,rubber,0,1.485,.064,1.73,.377,.084);
      face(gate,notice,1.713,.349,1.485,.11);
      model(gate,disc,metal,0,2.217,.063,.493,.05,.493).rotation.x=pi/2;
      model(gate,disc,white,0,2.217,.094,.479,.015,.479).rotation.x=pi/2;
      model(gate,disc,red,0,2.217,.108,.454,.015,.454).rotation.x=pi/2;
      model(gate,cube,white,0,2.217,.12,.697,.145,.011);
      compact(gate);
    }
  }
  function updateSigns(dt) {
    if(!flash) return;
    time=(time+dt)%.89;
    const power=time<.22 ? 6 : .32;
    flash.color.setRGB(power,.34*power,.011*power);
  }
  return { setupSigns, updateSigns };
})();
