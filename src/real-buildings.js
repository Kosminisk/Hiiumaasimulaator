// Coordinates are east and south in metres. Polygon holes stay open for courtyards.
// The square's individually modelled buildings still use these collision outlines.
function buildRealBuildings(root, T, features) {
  const special = new Set([249448393,31299699,251781723,1304839791,709025969,213321292,211207815,213318718]);
  const cells = new Map(), visible = new Map(), size = 240;
  const key = (i,j) => i*4096+j;
  const cell = x => Math.floor(x/size);
  for (const feature of features) {
    const ring=feature[2];
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for(let i=0;i<ring.length;i+=2){
      left=Math.min(left,ring[i]);right=Math.max(right,ring[i]);
      top=Math.min(top,ring[i+1]);bottom=Math.max(bottom,ring[i+1]);
    }
    const house={feature,left,right,top,bottom};
    for(let i=cell(left-2);i<=cell(right+2);i++) for(let j=cell(top-2);j<=cell(bottom+2);j++){
      const id=key(i,j);
      if(!cells.has(id)) cells.set(id,[]);
      cells.get(id).push(house);
    }
    house.home=key(cell((left+right)/2),cell((top+bottom)/2));
  }
  function blockedAt(x,z,radius) {
    if((x+39755.73)**2+(z-6398.76)**2<(radius+3.2)**2||
       (x+9241.56)**2+(z+10460.55)**2<(radius+4.475)**2)return true;
    const list=cells.get(key(cell(x),cell(z)));
    if(!list) return false;
    for(const h of list) {
      if(x<h.left-radius || x>h.right+radius || z<h.top-radius || z>h.bottom+radius) continue;
      let inside=false;
      for(let n=2;n<h.feature.length;n++){
        const ring=h.feature[n];
        for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
          const a=ring[j], b=ring[j+1], dx=ring[i]-a, dz=ring[i+1]-b;
          if((b>z)!==(ring[i+1]>z) && x<a+(z-b)*dx/dz) inside=!inside;
          const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
          const u=x-a-dx*t,v=z-b-dz*t;
          if(u*u+v*v<radius*radius) return true;
        }
      }
      if(inside) return true;
    }
    return false;
  }
  const texture=canvasTexture(128,128,g=>{
    g.fillStyle="#fff";g.fillRect(0,0,128,128);
    g.fillStyle="#e9e9ea";
    for(let y=0;y<128;y+=6)g.fillRect(0,y,128,1);
    g.fillStyle="#aaa";g.fillRect(0,121,128,7);
    g.fillStyle="#777";g.fillRect(30,26,68,72);
    g.fillStyle="#faf9f2";g.fillRect(30,24,66,71);
    for(let x=34;x<=64;x+=30){
      g.fillStyle="#587184";g.fillRect(x,28,28,63);
      g.fillStyle="#293943";g.fillRect(x,43,28,48);
      g.fillStyle="#eee";g.fillRect(x,40,28,3);
    }
    g.fillStyle="#eee";g.fillRect(26,94,74,4);
  });
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  const walls=new T.MeshLambertMaterial({map:texture,vertexColors:true,side:T.DoubleSide});
  const roofs=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const palette=[0xffe6bc,0xcacdd0,0xf6efde,0xd7ac79,0xd8ded2,0xdfd7bf,0xc4d2da].map(c=>new T.Color(c));
  const tops=[0x724539,0x535960,0x8a5043,0x6a6d69,0x854237].map(c=>new T.Color(c));
  function chunk(index, list) {
    const group=new T.Group();
    const sides=[], caps=[], colours=[], tile=[], uv=[];
    for(const h of list) {
      const [id,measured,...rings]=h.feature;
      if(h.home!==index || special.has(id)) continue;
      const seed=Math.abs(id), width=h.right-h.left, depth=h.bottom-h.top;
      const small=width*depth<60;
      const height=Math.abs(measured);
      const wall=palette[seed%palette.length], roof=tops[seed%tops.length];
      // A low ridge on rectangular houses. Complex outlines retain their surveyed plan.
      const contour=rings[0], ridge=rings.length===1 && contour.length===8 && width*depth<800;
      const eave=ridge?height*.76:height, floors=Math.max(1,Math.round(eave/3.3));
      const points=[];
      for(const path of rings) {
        const shape=[];
        for(let i=0,j=path.length-2;i<path.length;j=i,i+=2){
          const x=path[j],z=path[j+1],a=path[i],b=path[i+1];
          const w=Math.hypot(a-x,b-z);
          sides.push(x,0,z,a,0,b,a,eave,b,x,0,z,a,eave,b,x,eave,z);
          const range=w<2||small||width*depth>2000?0:Math.round(w/3.7);
          uv.push(0,0,range,0,range,floors,0,0,range,floors,0,floors);
          for(let n=0;n<6;n++) colours.push(wall.r,wall.g,wall.b);
          shape.push(new T.Vector2(a,b));
        }
        points.push(shape);
      }
      const start=caps.length;
      if(ridge){
        const p=points[0];
        if(p[0].distanceTo(p[1])>p[1].distanceTo(p[2])) p.push(p.shift());
        const [a,b,c,d]=p;
        const u=(a.x+b.x)/2,v=(a.y+b.y)/2,r=(c.x+d.x)/2,s=(c.y+d.y)/2;
        caps.push(a.x,eave,a.y,b.x,eave,b.y,u,height,v, c.x,eave,c.y,d.x,eave,d.y,r,height,s);
        for(const [m,n] of [[a,d],[b,c]]) caps.push(m.x,eave,m.y,n.x,eave,n.y,r,height,s,m.x,eave,m.y,r,height,s,u,height,v);
      }else{
        const triangles=T.ShapeUtils.triangulateShape(points[0],points.slice(1)), flat=points.flat();
        for(const tri of triangles)for(const n of tri)caps.push(flat[n].x,height,flat[n].y);
      }
      for(let k=start;k<caps.length;k+=3)tile.push(roof.r,roof.g,roof.b);
    }
    function batch(pos,col,mat,tex){
      if(!pos.length)return;
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      geo.setAttribute("color",new T.Float32BufferAttribute(col,3));
      if(tex) geo.setAttribute("uv",new T.Float32BufferAttribute(tex,2));
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,mat);
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
    batch(sides,colours,walls,uv);
    batch(caps,tile,roofs);
    return group;
  }
  let lastI,lastJ;
  function update(x,z) {
    const i=cell(x),j=cell(z);
    if(i===lastI && j===lastJ)return;
    lastI=i;lastJ=j;
    for(const [id,g] of visible)if(Math.abs(g.i-i)>4||Math.abs(g.j-j)>4){
      root.remove(g);
      for(const obj of g.children)obj.geometry.dispose();
      visible.delete(id);
    }
    for(let a=i-4;a<=i+4;a++)for(let b=j-4;b<=j+4;b++){
      const id=key(a,b);
      if(!cells.has(id)||visible.has(id))continue;
      const g=chunk(id,cells.get(id));g.i=a;g.j=b;
      root.add(g);visible.set(id,g);
    }
  }
  // Inspect the first facade straight ahead. Only trace on an explicit request.
  function inspect(x,z,dx,dz) {
    let best=120, hit=null;
    for(let i=cell(x-best);i<=cell(x+120);i++)for(let j=cell(z-120);j<=cell(z+120);j++){
      const list=cells.get(key(i,j));
      if(!list)continue;
      for(const {feature} of list){
        for(const ring of feature.slice(2)){
          for(let a=0,b=ring.length-2;a<ring.length;b=a,a+=2){
            const u=ring[b]-x,v=ring[b+1]-z,w=ring[a]-ring[b],h=ring[a+1]-ring[b+1];
            const det=dx*h-dz*w;
            if(!det)continue;
            const d=(u*h-v*w)/det, t=(u*dz-v*dx)/det;
            if(d>=0&&d<best&&t>=0&&t<=1){best=d;hit=feature;}
          }
        }
      }
    }
    if(!hit)return "Vaata maja poole kuni 120 meetri kauguselt.";
    let area=0;
    for(const ring of hit.slice(2)){
      for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2)
        area+=ring[j]*ring[i+1]-ring[i]*ring[j+1];
    }
    const height=hit[0]===249448393?-36:hit[1];
    return "Hoone "+hit[0]+"   ·   "+Math.round(best)+" m ees   ·   aluspind ≈ "+Math.round(Math.abs(area)/2)+
      " m²   ·   "+(height<0?"hinnanguline kõrgus ":"kaardile märgitud kõrgus ")+Math.abs(height).toFixed(1).replace(".",",")+" m";
  }
  return {update,blockedAt,inspect};
}

// The two iron lighthouses have point locations instead of building polygons.
// Keep the original Kõpu footprint for collision with its stone buttresses.
function realBeacons(root,T,names) {
  function tower(name,x,z,height,r,stone=false) {
    names[name]=[x,z];
    const group=new T.Group(), red=0xb6372b, white=0xf5f2e7, dark=0x293941;
    group.position.set(x,0,z);
    root.add(group);
    const ristna=name.startsWith("Ristna"), base=height-7;
    const wall=ristna?red:white;
    function put(shape,color,y,offset=0,yaw=0) {
      const m=new T.Mesh(shape,new T.MeshLambertMaterial({color}));
      m.position.set(Math.sin(yaw)*offset,y,Math.cos(yaw)*offset);
      m.rotation.y=yaw;
      m.castShadow=m.receiveShadow=true;
      group.add(m);
    }
    function drum(top,bottom,y,h,c){
      put(new T.CylinderGeometry(top,bottom,h,32),c,y+h/2);
    }
    if(stone){
      group.rotation.y=-.073;
      put(new T.BoxGeometry(10.3,base,10.3),white,base/2);
      for(let i=0;i<4;i++){
        const yaw=i*Math.PI/2;
        const brace=new T.BoxGeometry(i===0?7:5,21,5);
        for(let j=0;j<brace.attributes.position.count;j++){
          if(brace.attributes.position.getY(j)>0)brace.attributes.position.setZ(j,-2.5);
        }
        brace.computeVertexNormals();
        put(brace,white,10.5,7.53,yaw);
      }
      put(new T.BoxGeometry(10.7,.6,10.7),dark,base);
    }else{
      drum(ristna?1.46:2,r,0,base,wall);
      if(ristna){
        drum(1.7,3.2,0,3.4,red);
        for(let n=0;n<8;n++)put(new T.BoxGeometry(.23,base,.62),red,base/2,1.58,n*Math.PI/4);
        for(const y of [5,10,15])drum(1.94,1.94,y,.23,red);
      }else{
        for(let i=1;i<16;i++){
          const radius=r+(2-r)*i/16+.04;
          drum(radius,radius,base*i/16,.08,0xd4d7d2);
        }
      }
      for(let n=0;n<4;n++)for(let y=4;y<base-1;y+=5)
        put(new T.BoxGeometry(.52,1.12,.18),dark,y,r+((ristna?1.46:2)-r)*y/base,n*Math.PI/2+.39);
    }
    drum(2.5,1.9,base,.7,wall);
    drum(2.5,2.5,base+.7,2.5,wall);
    for(let i=0;i<16;i++)put(new T.BoxGeometry(.34,.48,.12),dark,base+2,2.5,i*Math.PI/8);
    drum(3.2,3.2,base+3.2,.25,dark);
    drum(1.7,1.7,base+3.45,2.1,0x64879a);
    for(let i=0;i<20;i++)put(new T.BoxGeometry(.07,1,.07),dark,base+3.95,3,i*Math.PI/10);
    put(new T.TorusGeometry(3,.055,6,36).rotateX(Math.PI/2),dark,base+4.4);
    drum(.12,1.95,base+5.55,1.45,ristna?white:red);
  }
  tower("Kõpu tuletorn",-31458,9084,36,5,true);
  tower("Ristna tuletorn",-39755.73,6398.76,27.2,1.7);
  tower("Tahkuna tuletorn",-9241.56,-10460.55,45.2,4.475);
}
