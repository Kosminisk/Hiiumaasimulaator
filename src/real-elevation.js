// Official DTM samples in the same east/south metre grid as the road extract.
function makeRealElevation(grid, bytes) {
  const {x, z, step, width, height} = grid;
  if (bytes.byteLength !== width * height * 2) throw Error("Invalid Hiiumaa elevation raster");
  const values = new DataView(bytes);
  function at(east, south) {
    const u = (east-x)/step, v = (south-z)/step, col = Math.floor(u), row = Math.floor(v);
    if (col<0 || row<0 || col>=width-1 || row>=height-1) return null;
    const a=u-col, b=v-row;
    let sum=0, coverage=0;
    for(const [dx,dz,weight] of [[0,0,(1-a)*(1-b)],[1,0,a*(1-b)],[0,1,(1-a)*b],[1,1,a*b]]){
      const elevation=values.getInt16(2*((row+dz)*width+col+dx),true);
      if(elevation===-32768)continue;
      sum+=elevation*weight;
      coverage+=weight;
    }
    return coverage<.5 ? null : sum/(10*coverage);
  }
  function profile(trip) {
    const {points,cumulative,metres}=trip;
    if (points.length<2) return [];
    const count=Math.max(1,Math.min(400,Math.ceil(metres/80))), samples=[];
    let i=1;
    for(let n=0;n<=count;n++){
      const d=metres*n/count;
      while(i<points.length-1 && cumulative[i]<d)i++;
      const a=points[i-1],b=points[i], length=cumulative[i]-cumulative[i-1];
      const t=(d-cumulative[i-1])/length;
      samples.push(at(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));
    }
    return samples;
  }
  return {at,profile};
}
