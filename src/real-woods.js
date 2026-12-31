// The map gives forest boundaries and clearings. Individual trees are seeded
// within those boundaries, so leaving an area and returning keeps every tree.
function buildRealWoods(group,T,woods,buildings,roads) {
  const size=144, step=9, band=24, radius=4;
  const rows=new Map(), active=new Map();
  const key=(a,b)=>a*65536+b;

  // Index only edges that can cross a ray in a given horizontal strip.
  // Keep the holes with their own outer ring, even if woods overlap.
  for(const polygon of woods) {
    const strips=new Map();
    for(const ring of polygon) {
      for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2) {
        const x=ring[j],z=ring[j+1],u=ring[i],v=ring[i+1];
        if(z===v)continue;
        const end=Math.floor(Math.max(z,v)/band);
        for(let row=Math.floor(Math.min(z,v)/band);row<=end;row++) {
          if(!strips.has(row))strips.set(row,[]);
          strips.get(row).push(x,z,u,v);
        }
      }
    }
    for(const [row,edges] of strips) {
      if(!rows.has(row))rows.set(row,[]);
      rows.get(row).push(edges);
    }
  }
  function inWoods(x,z) {
    const parts=rows.get(Math.floor(z/band));
    if(!parts)return false;
    for(const edges of parts) {
      let inside=false;
      for(let i=0;i<edges.length;i+=4) {
        const a=edges[i+1],b=edges[i+3];
        if((a>z)!==(b>z) && x<edges[i]+(edges[i+2]-edges[i])*(z-a)/(b-a))inside=!inside;
      }
      if(inside)return true;
    }
    return false;
  }

  // The same mesh carries both bark and foliage. At a distance each stand
  // keeps its silhouette but drops the trunk and separate tiers of branches.
  function model(pine,near) {
    const pos=[],rgb=[],sides=near?7:5;
    function crown(profile) {
      let previous;
      for(const [height,width,tint] of profile) {
        const colour=new T.Color(tint),ring=[];
        for(let i=0;i<sides;i++) {
          const a=2*Math.PI*i/sides,r=width*(1+.09*Math.sin(i*17));
          ring.push([r*Math.cos(a),height,r*Math.sin(a),colour]);
        }
        function triangle(a,b,c) {
          for(const [x,y,z,col] of [a,b,c]) {
            pos.push(x,y,z);
            rgb.push(col.r,col.g,col.b);
          }
        }
        if(previous)for(let i=0;i<sides;i++) {
          const j=(i+1)%sides;
          triangle(previous[i],ring[i],previous[j]);
          if(width)triangle(previous[j],ring[i],ring[j]);
        }
        previous=ring;
      }
    }
    if(near)crown([[0,.27,0x49382b],[7,.14,pine?0x956949:0xd9d3bb]]);
    if(!near)crown([[2.8,2.4,pine?0x224537:0x416035],[13,0,pine?0x67965a:0x9dba57]]);
    else if(pine) {
      crown([[3,.32,0x203525],[3.5,2.6,0x254837],[9.1,.3,0x568453]]);
      crown([[5,.4,0x1d392d],[5.7,2.3,0x2d5942],[11,.27,0x628f52]]);
      crown([[7.3,.28,0x284935],[7.7,1.8,0x3e714c],[13,0,0x82a85d]]);
    } else {
      crown([[3.5,.15,0x394b25],[5.3,2.7,0x466730],[8.6,3,0x658a3b],
        [11.6,1.8,0x91ab4c],[13,0,0xb2c55c]]);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    return geo;
  }
  const shapes=[model(false,false),model(false,true),model(true,false),model(true,true)];
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const matrix=new T.Matrix4(),colour=new T.Color(),scale=new T.Vector3();
  // Address each candidate by its 9 m cell. Collision tests can then
  // check a destination before the first frame after a map search.
  function candidate(i,j) {
    let seed=Math.imul(i,73856093)^Math.imul(j,19349663)^0x596f2d13;
    seed=Math.imul(seed^(seed>>>16),0x7feb352d);
    seed=Math.imul(seed^(seed>>>15),0x846ca68b);
    return seed^(seed>>>16);
  }
  const offset=n=>step*(.1+.8*(n&65535)/65536);
  function allowed(x,z) {
    if(x>=-28&&x<=24&&z>=-36&&z<=85)return false; // Keskväljak and the market
    // Scattered garden trees away from the market and both shop car parks.
    const garden=Math.abs(x)<430&&Math.abs(z)<620&&Math.abs(z+110)>45&&
      (candidate(Math.floor(x/step),Math.floor(z/step))&7)<2;
    return (garden||inWoods(x,z))&&!roads.nearRoad(x,z,2.8)&&!roads.isWater(x,z)&&!buildings.blockedAt(x,z,1.9);
  }
  function blockedAt(x,z,radius=0) {
    const r=radius+.3;
    for(let i=Math.floor((x-r)/step);i<=Math.floor((x+r)/step);i++){
      for(let j=Math.floor((z-r)/step);j<=Math.floor((z+r)/step);j++){
        const seed=candidate(i,j),u=i*step+offset(seed),v=j*step+offset(seed>>>16);
        const dx=x-u,dz=z-v;
        if(dx*dx+dz*dz<r*r&&allowed(u,v))return true;
      }
    }
    return false;
  }
  function plant(a,b) {
    let seed=Math.imul(a,73856093)^Math.imul(b,19349663)^0x62a59f31;
    function random() {
      seed=(Math.imul(seed,1664525)+1013904223)|0;
      return (seed>>>0)/4294967296;
    }
    const kind=random()<.74?2:0;
    const trees=[];
    for(let i=a*size/step;i<(a+1)*size/step;i++)for(let j=b*size/step;j<(b+1)*size/step;j++) {
      const seed=candidate(i,j),x=i*step+offset(seed),z=j*step+offset(seed>>>16);
      if(allowed(x,z))trees.push(x,z);
    }
    if(!trees.length)return {a,b};
    const mesh=new T.InstancedMesh(shapes[kind],material,trees.length/2);
    for(let i=0;i<trees.length;i+=2) {
      const height=.55+random()*.85, width=.6+height*.4;
      matrix.makeRotationY(random()*Math.PI*2);
      matrix.scale(scale.set(width,height,width));
      matrix.setPosition(trees[i],0,trees[i+1]);
      mesh.setMatrixAt(i/2,matrix);
      colour.setRGB(.75+random()*.4,.79+random()*.32,.7+random()*.48);
      mesh.setColorAt(i/2,colour);
    }
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    return {a,b,kind,mesh};
  }
  function remove(chunk) {
    if(!chunk.mesh)return;
    group.remove(chunk.mesh);
    chunk.mesh.dispose();
  }
  let lastA,lastB;
  function update(x,z) {
    const a=Math.floor(x/size),b=Math.floor(z/size);
    if(a===lastA&&b===lastB)return;
    lastA=a;lastB=b;
    for(const [id,chunk] of active) {
      if(Math.abs(chunk.a-a)<=radius&&Math.abs(chunk.b-b)<=radius)continue;
      remove(chunk);
      active.delete(id);
    }
    for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++) {
      const id=key(a+i,b+j);
      if(!active.has(id))active.set(id,plant(a+i,b+j));
      const chunk=active.get(id);
      if(chunk.mesh)chunk.mesh.geometry=shapes[chunk.kind+(Math.max(Math.abs(i),Math.abs(j))<=1?1:0)];
    }
  }
  function dispose() {
    for(const chunk of active.values())remove(chunk);
    for(const shape of shapes)shape.dispose();
    material.dispose();
    active.clear();
    rows.clear();
  }
  return {update,blockedAt,dispose};
}
