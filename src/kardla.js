// Kärdla is drawn at a larger local scale than the open countryside.
// Approximate anchors, street alignments and data licences in docs/kaart.md.
// The bus corridor is simplified from GTFS. Side streets connect playable yards.
const townStreets = [
  ["Heltermaa mnt", [698,238],[675,218],[642,193],[631,189]],
  ["Käina mnt", [679,247.7],[651,231],[640,219],[631,189]],
  ["Kõrgessaare mnt", [631,189],[616,187],[596,192],[544,195],[523,188],[493,184],[465,200],[450,232],[468,272],[483,303]],
  ["Keskväljak", [631,189],[628,172],[604,152],[604,129],[628,113],[638,96]],
  ["Uus", [604,152],[648,154],[659,146],[690,146],[714,149]],
  ["Sadama", [638,96],[643,83],[646,68],[647,41],[662,33],[674,9]],
  ["Vabaduse", [628,113],[640,120],[688,120],[714,112]],
  ["Posti", [616,187],[595,161],[580,132],[588,112],[628,113]],
  ["Vabrikuväljak", [588,112],[603,96],[606,64],[616,38],[647,41]],
  ["Ranna", [616,38],[645,32],[662,33],[684,42],[711,47]],
  ["Hausma tee", [711,47],[716,75],[714,112],[714,149],[727,194],[757,220]],
  ["Aia", [690,146],[687,174],[675,218]],
  ["Põllu", [628,172],[650,178],[687,174],[720,171]],
  ["Valli", [646,68],[680,54],[711,47]],
  ["Pikk", [603,96],[638,96],[653,80],[690,80],[716,75]],
  ["Tiigi", [580,132],[555,149],[544,195]],
  ["Linnu", [690,80],[688,120],[690,146]],
  ["Allika", [555,149],[525,141],[505,168],[493,184]],
  ["Veski", [588,112],[553,108],[525,141]],
];
const townPins = [
  ["Kärdla sadam",674,9,"Transport","Sadama tänava lõpus on jahisadam ja kaks muuli."],
  ["Kärdla bussijaam",628,94,"Transport","Siit lähevad bussid üle saare."],
  ["Pikk maja",630,60,"Vaatamist","Hiiumaa muuseum endise kalevivabriku direktorite elamus."],
  ["Kärdla kirik",672,78,"Vaatamist","Püha Ristija Johannese kirik linnapargi servas."],
  ["Kärdla laululava",663,109,"Vaatamist","Lauluväljak linnapargis."],
  ["Kärdla linnapark",670,95,"Loodus","Jalgsi laululava ja kiriku vahelt läbi pargi."],
  ["Kärdla kultuurikeskus",618,143,"Vaatamist","Raamatukogu ja kultuurikeskus Keskväljaku kõrval."],
  ["Kärdla turg",641,162,"Poed","Kohalikud köögiviljad ja marjad."],
  ["Rannapaargu",618,30,"Vaatamist","Mereäärne söögikoht ja rand."],
  ["Hausma rand",702,34,"Loodus","Ujumiskoht sadamast ida pool."],
  ["Kärdla jalgpalliväljak",706,207,"Vaatamist","Kunstmuruväljak Heltermaa maantee lähedal."],
  ["Hiiu Konsum",634,132,"Poed","Vello, Kalju ja Uudo ootavad poe ees."],
];
function makeKardla() {
  makeKardlaHouses();
  makeKardlaPort();
  hall(618,24,12,6,3.2,0xdfb57b,"planks",0x63544a,"metal");
  board(618,2.76,27.15,6,.68,lettering("RANNAPAARGU","#38484d","#fff9da"));
  // Produce stalls, with striped canvas and shallow crates.
  pavements.push([641,163,10,5]);
  block(0xb2a693,641,.015,163,20,.05,10);
  for (const [x,tone] of [[635,0xa93429],[641,0x236453],[647,0xb57926]]) {
    obstacles.push([x,165,2.1,1.1]);
    for (const f of [-1,1]) for (const k of [-1,1]) block(0x794729,x+1.85*f,1.2,165+k*.86,.09,2.4,.09);
    for (let i=-5;i<=5;i++) {
      const col=i%2?tone:0xfff1da;
      block(col,x+i*.4,2.44,165,.4,.12,2.6);
      block(col,x+i*.4,2.3,163.7,.4,.28,.05);
    }
    block(0xab7346,x,.43,164.5,4,.86,.86);
    for (let i=0;i<4;i++) {
      const a=x-1.47+.98*i;
      block(0xe4b481,a,.92,164.5,.9,.13,.74);
      for (let j=0;j<12;j++) fixed(round,[0xc43827,0xd78b28,0x659443,0x603048][i],a+(j%4-1.5)*.2,1.04,164.3+Math.floor(j/4)*.2,.105,.1,.11);
    }
  }
  // Football pitch with cut stripes, halfway circle and open goal mouths.
  pavements.push([706,195,11,15]);
  for(let n=-4;n<=4;n++) block(n%2?0x468d50:0x52985b,706,.035,195+n*3,19,.07,3);
  const chalk=0xf5f1d8;
  block(chalk,706,.078,195,18,.024,.1);
  fixed(new T.RingGeometry(2.87,3,36).rotateX(-pi/2),chalk,706,.091,195,1,1,1);
  for(const f of [-1,1]) {
    block(chalk,706+f*9,.078,195,.1,.024,26);
    block(chalk,706,.078,195+f*13,18,.024,.1);
    block(chalk,706,1.9,195+f*13,5,.11,.11);
    for(const k of [-1,1]) block(chalk,706+k*2.45,.95,195+f*13,.11,1.9,.11);
  }
  // Low wooden houses in the residential blocks, with fenced front gardens.
  let n=0;
  for (const z of [62,82,103,127,148,169,184,210,226]) for (let x=504;x<751;x+=14) {
    if (x>596 && z<170 && x<697 || x>621 && z>200 || x>682 && z>168 ||
        Math.abs(ground(x,z))>.04 || offRoad(x,z)>22 || !roomFor(x,z,5,4,3)) continue;
    const wall=[0xdcb875,0xe3ded1,0x95b5ae,0xad5944,0xb9c59e][n%5];
    hall(x,z,8.2,5.6,3.1,wall,"planks",n%3?0x783732:0x434d52,"metal");
    block(0x874936,x+2,4.52,z,.58,1.7,.54);
    for (const f of [-1,1]) {
      block(0x9c835c,x+f*3.1,.5,z+4,3.7,.1,.12);
      for(let j=0;j<14;j++) {
        block(0xc9b184,x+f*(1.4+j*.25),.42,z+4,.18,.84,.075);
        solidStone(x+f*(1.4+j*.25),z+4,.1);
      }
    }
    n++;
  }
  // Painted zebra crossings and street plates face approaching traffic.
  for(const [x,z,turn] of [[660,146,0],[616,140,1],[638,85,1],[632,154,0]]) {
    for(let i=-3;i<=3;i++) block(chalk,x+(turn?i*.8:0),.198,z+(turn?0:i*.8),turn?.4:2.6,.01,turn?2.6:.4);
  }
  for(const [name,[x,z],[a,b]] of townStreets) {
    const dir=Math.atan2(a-x,b-z);
    for(const side of [1,-1]) {
      const u=x+6*sin(dir)+side*4.35*cos(dir), v=z+6*cos(dir)-side*4.35*sin(dir);
      if (offRoad(u,v)<3.75 || blocked(u,v)) continue;
      fixed(trunk,0x52636c,u,1.25,v,.045,2.5,.045);
      board(u,2.35,v,2.2,.45,lettering(name.toUpperCase(),"#155580","#ffffff"),.22,dir+pi);
      break;
    }
  }
}
