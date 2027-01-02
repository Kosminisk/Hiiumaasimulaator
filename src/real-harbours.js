// The routes end at the mapped loading ramps. Local x follows the ferry out
// to sea, local z points to starboard. The vessels and booths are models,
// not live timetables. Quay surfaces and individual pontoons are separate.
// queue: only the check-in lanes, [x, z, heading, lanes, destination, from, to] (harbour.js).
function detailHarbours(root,T,names,queue) {
  const views={}, barriers=[], cube=new T.BoxGeometry(), tube=new T.CylinderGeometry(.5,.5,1,12);
  const white=0xf8faf5, blue=0x125a99, navy=0x162e48, sea=0x009ca1, glass=0x264653;
  const yellow=0xf2bc36, orange=0xf57728, black=0x242b2c, red=0xc82c36, grey=0x73818b;
  const matte=new T.MeshLambertMaterial(), half=Math.PI/2;
  function harbour(name, ox, oz, angle, large, queue) {
    const port=new T.Group(), batches=new Map(), dummy=new T.Object3D(), basis=new T.Matrix4();
    port.position.set(ox,0,oz);
    root.add(port);
    function view(label,x,z,yaw,zoom) {
      names[label]=[ox+x,oz+z];
      views[label]=[ox+x,oz+z,yaw,zoom];
    }
    function frame(x,z,yaw) {
      basis.makeRotationY(yaw).setPosition(x,0,z);
    }
    function part(shape,color,x,y,z,w,h,d,yaw=0,tilt=0) {
      dummy.position.set(x,y,z);
      dummy.rotation.set(0,yaw,tilt);
      dummy.scale.set(w,h,d);
      dummy.updateMatrix();
      if(!batches.has(shape))batches.set(shape,[]);
      batches.get(shape).push([color,new T.Matrix4().multiplyMatrices(basis,dummy.matrix)]);
    }
    const box=(...args)=>part(cube,...args);
    const pole=(color,x,z,y,h,d)=>part(tube,color,x,y+h/2,z,d,h,d);
    function barrier(x,z,w,d) {
      const p=new T.Vector3(x,0,z).applyMatrix4(basis), m=basis.elements;
      barriers.push({x:ox+p.x,z:oz+p.z,c:m[0],s:m[2],w:w/2,d:d/2});
    }
    function sign(text,bg,x,y,z,w,h,yaw) {
      const map=canvasTexture(768,128,g=>{
        g.fillStyle=bg;g.fillRect(0,0,768,128);
        g.fillStyle="#fff";g.font="bold 91px Arial";g.textBaseline="middle";
        g.textAlign="center";g.fillText(text,384,69,727);
      });
      const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
      face.rotation.y=yaw;face.position.set(x,y,z);
      face.applyMatrix4(basis);
      port.add(face);
    }

    if(!queue){
    // The berth follows the seawall. Leave the painted embarkation lane
    // open up to the ramp, but don't let a car drive into a stationary ship.
    const length=large?114:45, beam=large?19.7:12, centre=length/2+4;
    const inset=large?1.05:-.92;
    frame(centre*Math.cos(angle)+inset*Math.sin(angle),inset*Math.cos(angle)-centre*Math.sin(angle),angle);
    const L=length/2, R=beam/2, deck=large?2.45:1.55, top=large?10.4:6.4;
    barrier(-L-1,0,6,large?10:7);
    function section(w,d,y,h,color,cut) {
      const a=w/2,b=d/2;
      const shape=new T.Shape();
      shape.moveTo(-a+cut,b);shape.lineTo(a-cut,b);
      shape.quadraticCurveTo(a,b,a,b-cut);shape.lineTo(a,cut-b);
      shape.quadraticCurveTo(a,-b,a-cut,-b);shape.lineTo(cut-a,-b);
      shape.quadraticCurveTo(-a,-b,-a,cut-b);shape.lineTo(-a,b-cut);
      shape.quadraticCurveTo(-a,b,cut-a,b);
      const geometry=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:5});
      geometry.rotateX(-half);
      const layer=new T.Mesh(geometry,new T.MeshLambertMaterial({color}));
      layer.castShadow=layer.receiveShadow=true;
      layer.position.y=y;layer.applyMatrix4(basis);
      port.add(layer);
    }
    section(length-.7,beam-.65,-.7,1.35,black,4);
    section(length,beam,.65,deck-.65,large?blue:navy,4);
    section(length-.3,beam-.32,deck,.19,grey,4);
    const ramp=large?10:7;
    box(grey,-L-2,deck/2+.1,0,5.25,.25,ramp,0,Math.atan(deck/4.4));
    for(const side of [-1,1]){
      box(yellow,-L-2,deck/2+.26,side*(ramp/2-.2),5.25,.1,.23,0,Math.atan(deck/4.4));
      for(let x=-L+5;x<L-3;x+=5){
        box(black,x,deck-.6,side*R,2.1,.76,.44);
        box(white,x,deck+.71,side*(R-.37),.09,1.1,.09);
      }
      box(white,0,deck+1.23,side*(R-.37),length-7,.1,.1);
      box(white,0,deck+.7,side*(R-.37),length-7,.08,.08);
      box(white,0,deck+.21,side*2.7,length-1,.035,.16);
      // Side galleries, open portal at the end of the vehicle deck.
      box(white,0,(top+deck)/2,side*(R-1.6),.74*length,top-deck,2.65);
      box(large?sea:blue,0,deck+1.25,side*(R-.24),.74*length,1.9,.13);
      for(let x=-.32*length;x<.34*length;x+=2.6)
        box(navy,x,top-1.52,side*(R-.22),1.75,1.03,.15);
      for(const end of [-1,1]){
        box(white,end*length*.357,top-1,side*(R-1.2),1.4,2,2);
        // Striped side casings and orange life rafts.
        for(let i=0;i<4;i++)
          box(i%2?white:blue,end*length*.27+i*1.14,deck+2.25,side*(R-.08),1.2,4.4,.15,0,-.32);
        box(orange,end*length*.225,top+1.01,side*(R-.1),large?6.3:3.3,1.03,1.72);
        box(white,end*length*.225,top+1.6,side*(R-.1),large?5.4:2.9,.22,1.53);
      }
      sign(large?"LEIGER":"SOELA","#145485",0,deck+1.36,side*(R+.03),large?10:7.5,1.76,side<0?Math.PI:0);
    }
    section(length*.76,beam,top,.36,white,1.35);
    const cabin=large?65:23;
    section(cabin,beam-2.9,top+.36,3.05,white,2.25);
    for(const side of [-1,1]){
      for(let x=-cabin/2+3;x<cabin/2-1.8;x+=1.88)
        box(glass,x,top+2.02,side*(R-1.42),1.6,1.29,.15);
      box(glass,side*(cabin/2-.05),top+2.02,0,.26,1.31,beam-7);
      box(white,0,top+3.45,side*(R-1.52),cabin-2,.16,1.2);
    }
    const wheelhouse=large?top+6.6:top+3.35;
    if(large){
      section(41,13,top+3.41,3.2,white,1.7);
      for(const side of [-1,1]){
        box(blue,0,top+5.25,side*6.49,38,1.76,.18);
        for(let x=-17;x<18;x+=1.72)box(glass,x,top+5.25,side*6.6,1.48,1.47,.15);
      }
    }
    box(white,0,wheelhouse+.7,0,large?17:8,1.4,beam-.7);
    box(navy,0,wheelhouse+2.17,0,large?18:8.6,1.66,beam+.06);
    box(white,0,wheelhouse+3.11,0,large?19:9.2,.36,beam+.84);
    for(const side of [-1,1]){
      for(let z=-R+.6;z<R;z+=1.52)
        box(white,side*(large?9:4.3),wheelhouse+2.17,z,.18,1.68,.083);
      const dx=side*(large?14:7.5);
      box(blue,dx,wheelhouse+1.26,0,3.4,2.52,3.4);
      box(black,dx,wheelhouse+2.67,0,3.5,.4,3.45);
      pole(grey,dx,0,wheelhouse+2.8,1.05,1.1);
    }
    pole(white,0,0,wheelhouse+3.2,6,.22);
    box(white,0,wheelhouse+7.61,0,.19,.16,6.1);
    box(black,0,wheelhouse+9.3,0,3.5,.17,.58);
    for(const [i,color] of [blue,black,white].entries())
      box(color,1.13,wheelhouse+8.8-i*.44,0,2.15,.44,.05);

    }
    // Check-in islands and queue lanes. Gate arms are raised for boarding.
    function lanes(x,z,heading,count,destination,from=-16,to=36) {
      frame(x,z,heading);
      const width=count*4;
      box(0x64686a,(from+to)/2,.034,0,to-from,.034,width+1.6);
      for(let i=0;i<=count;i++){
        const side=i*4-width/2;
        box(white,(from+to)/2+1,.061,side,to-from-3,.015,.14);
        box(0xbabdb7,0,.17,side,7,.25,.78);
        pole(yellow,2,side,.29,1.2,.21);
        if(i===count)continue;
        barrier(0,side,7,.8);
        box(blue,0,1.52,side,2.6,2.6,.89);
        box(glass,0,1.85,side,2.65,1.18,.97);
        box(white,0,2.86,side,3.04,.17,1.38);
        pole(white,2,side+.25,1.27,3.05,.13);
        for(let j=0;j<4;j++)pole(red,2,side+.25,1.6+j*.71,.32,.15);
        box(white,-4,.064,side+2,.28,.014,3.4);
        box(white,12,.065,side+2,4,.02,.23);
        for(const d of [-1,1])box(white,13.4,.065,side+2+d*.47,1.52,.02,.21,d*.68);
      }
      barrier(0,width/2,7,.8);
      for(const side of [-1,1])pole(grey,0,side*width/2,.27,5.7,.24);
      box(white,0,5.8,0,7,.38,width+2.4);
      box(blue,-3.3,5.9,0,.45,1.24,width+2.48);
      sign(destination,"#154f82",-3.55,5.92,0,7.3,1.19,-half);
    }
    if(queue)lanes(...queue);
    else if(large){
      lanes(-155,145,.45,4,"ROHUKÜLA");
      view(name,-3,-63,2.15,45);
      view("Heltermaa piletikassa",-165,152,1.12,17);
    }else{
      lanes(32,-222,-1.69,2,"TRIIGI");
      view(name,-21,35,1.10,34);
      view("Sõru piletikassa",35.7,-235,-3.02,16);
    }
    if(!queue){
    frame(0,0,angle);
    for(const side of [-1,1]){
      const z=side*(large?7.2:5.25);
      pole(grey,-7,z,0,6.3,.28);
      barrier(-7,z,.35,.35);
      box(white,-7,6.27,z,1.6,.27,.68);
      box(black,-7,2.33,z,.7,1.42,.64);
      box(red,-7.36,2.67,z,.11,.44,.45);
      box(0x155244,-7.36,1.99,z,.11,.44,.45);
    }
    sign(name.toUpperCase(),"#154f82",-7.21,4.95,large?7.2:5.25,5.9,1.07,-half);
    }
    for(const [geometry,items] of batches){
      const mesh=new T.InstancedMesh(geometry,matte,items.length);
      items.forEach(([color,matrix],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,new T.Color(color));
      });
      mesh.castShadow=mesh.receiveShadow=true;
      port.add(mesh);
    }
  }
  if(queue)harbour("",0,0,0,true,queue);
  else{
  harbour("Heltermaa sadam",17297.33,14611.69,.526,true);
  harbour("Sõru sadam",-12945.76,34122.83,-1.79,false);
  }
  function blocked(x,z,r=.38) {
    for(const b of barriers){
      const dx=x-b.x,dz=z-b.z;
      if(Math.abs(dx*b.c+dz*b.s)<b.w+r && Math.abs(dz*b.c-dx*b.s)<b.d+r)return true;
    }
    return false;
  }
  return {blocked,views,barriers};
}
