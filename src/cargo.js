// Story props are decorative. Keep their meshes outside the collision and pickup lists.
const { updateStoryProps, storyProp } = (() => {
  const cache = new Map();
  let active, lastX, lastZ, flame;
  const ink = 0x182b39, cream = 0xfff0cc, red = 0xc53528, gold = 0xf9af27;
  const steel = 0xa2b4bc, pine = 0xb7773e, teal = 0x24766d;
  function build(kind) {
    const group = new T.Group();
    group.name = "story-" + kind;
    const block = (color,x,y,z,w,h,d) => model(group,cube,color,x,y,z,w,h,d);
    const tube = (color,x,y,z,r,h) => model(group,trunk,color,x,y,z,r,h,r);
    const line = (color,a,b,r=.018) => rod(group,color,a,b,r);
    const ring = (color,y,r,t=.025,z=0) =>
      model(group,new T.TorusGeometry(r,t,8,32),color,0,y,z);
    if (kind === "ball") {
      model(group,round,0xf5c626,0,.18,0,.18,.18,.18);
      ring(cream,.18,.177,.012);
    } else if (kind === "terminal" || kind === "cafe") {
      block(pine,0,.89,0,2.16,.11,.84);
      for(const f of [-1,1]) block(teal,f*.91,.42,0,.077,.84,.72);
      if (kind === "terminal") {
        block(ink,0,1.21,-.19,.78,.51,.067);
        block(0x164460,0,1.22,-.15,.72,.44,.02);
        for(let i=0;i<5;i++) block(i===4?red:0x56f693,-.09,1.37-.069*i,-.133,.47-.07*(i%3),.018,.02);
        block(ink,0,.973,.13,.69,.061,.32);
        block(steel,.68,1.04,0,.32,.2,.29);
        for(let i=0;i<3;i++) block(gold,.6+i*.07,1.05,.15,.03,.027,.01);
      } else {
        for(const f of [-1,1]) block(pine,f*.99,1.19,-.32,.055,2.38,.06);
        for(let i=-5;i<=5;i++){
          const c=i%2 ? cream : red;
          block(c,.21*i,2.34,0,.212,.077,1.29).rotation.x=.12;
          block(c,.21*i,2.19,.64,.212,.175,.057);
        }
        block(teal,-.41,1.28,-.05,.62,.65,.48);
        block(steel,-.41,1.41,.2,.56,.14,.08);
        for(const x of [-.54,-.27,.1,.36]) {
          tube(cream,x,1.025,.214,.066,.16);
          tube(0x512d1d,x,1.107,.214,.054,.008);
        }
        for(let i=0;i<3;i++)model(group,round,gold,.72,.98+.078*i,.04,.192,.054,.181);
      }
    } else if (kind === "radio") {
      model(group,rounded(.48,.75,.22,.07),ink,0,.39,0);
      block(gold,0,.53,.115,.41,.35,.035);
      block(ink,0,.575,.14,.348,.145,.024);
      block(0x86deb9,0,.575,.158,.295,.095,.014);
      for(let j=0;j<5;j++){
        block(ink,j*.032-.105,.552+j*.006,.17,.018,.02+j*.012,.01);
        block(steel,0,.12+j*.043,.125,.31,.014,.025);
      }
      tube(ink,-.14,.99,0,.019,.53);
      tube(gold,-.14,1.255,0,.026,.043);
      tube(red,.126,.802,0,.06,.105);
    } else if (kind === "box") {
      block(0x78472b,0,.38,0,1.04,.74,.85);
      for (let j=0;j<5;j++)
        block(pine,0,.085+j*.148,0,1.06,.139,.87);
      for(const f of [-1,1]){
        for(const y of [.054,.73])block(0xe4b978,0,y,.45*f,1.12,.1,.047);
        block(0xe4b978,0,.39,.45*f,.98,.097,.043).rotation.z=f*.6;
        block(steel,.42*f,.39,0,.065,.785,.96);
      }
    } else if (kind === "lamp") {
      const glow=flame=new T.MeshStandardMaterial({color:cream,emissive:0xff9a18,emissiveIntensity:2});
      tube(teal,0,.093,0,.281,.186);
      tube(gold,0,.19,0,.23,.04);
      model(group,round,glow,0,.432,0,.21,.277,.21);
      for(const f of [-1,1]){
        line(teal,[f*.245,.13,0],[f*.259,.645,0],.029);
        line(teal,[f*.259,.645,0],[f*.11,.761,0],.029);
        line(ink,[f*.145,.235,.144],[-f*.14,.616,.151],.009);
      }
      model(group,new T.CylinderGeometry(.13,.272,.136,16),teal,0,.698,0);
      tube(gold,0,.774,0,.119,.047);
      ring(ink,.818,.189,.014);
    } else if (kind === "buoy") {
      tube(ink,0,.066,0,.371,.132);
      for(let i=0;i<4;i++)
        model(group,new T.CylinderGeometry(.325-.055*i,.38-.055*i,.196,16),
          i%2?cream:red,0,.23+.196*i,0);
      tube(red,0,.967,0,.16,.114);
      ring(red,1.1,.105,.032);
    } else if (kind === "wheel") {
      ring(ink,.57,.51,.06);
      ring(steel,.57,.456,.025);
      for(let i=0;i<24;i++){
        const a=i*pi/12;
        line(steel,[0,.57,i%2?.052:-.052],[.446*cos(a),.57+.446*sin(a),0],.006);
      }
      tube(gold,0,.57,0,.07,.155).rotation.x=pi/2;
      block(red,.321,.57,0,.128,.045,.02);
      line(ink,[0,.57,-.06],[0,.02,-.25],.021);
    } else if (kind === "bag") {
      model(group,rounded(.97,.492,.48,.133),teal,0,.264,0);
      model(group,rounded(.451,.224,.082,.054),ink,0,.234,.25);
      block(cream,0,.238,.302,.145,.086,.01);
      for(const f of [-1,1]){
        block(gold,.285*f,.263,0,.064,.528,.52);
        line(ink,[f*.276,.5,0],[f*.128,.715,0],.028);
      }
      line(ink,[-.14,.715,0],[.14,.715,0],.043);
    } else if (kind === "sign") {
      block(pine,0,.829,0,.111,1.658,.111);
      for(const f of [-1,1]){
        const y=1.255+f*.195;
        block(f>0?teal:pine,.045*f,y,.071,1.22,.304,.086);
        for(const face of [-1,1]){
          const z=.071+face*.05;
          block(cream,0,y,z,.87,.045,.014);
          for(const d of [-1,1])
            block(cream,.394*f,y+d*.052,z,.157,.046,.017).rotation.z=-f*d*.78;
        }
      }
    } else if (kind === "battery") {
      block(ink,0,.305,0,.85,.61,.45);
      block(teal,0,.354,0,.866,.444,.462);
      block(gold,0,.6,0,.902,.066,.489);
      for(const f of [-1,1])tube(f>0?red:steel,.291*f,.69,0,.074,.134);
      line(gold,[-.072,.152,.246],[.072,.352,.246],.032);
      line(gold,[-.072,.352,.246],[.072,.552,.246],.032);
      block(gold,0,.352,.244,.157,.051,.035);
      model(group,trunk,steel,0,.737,0,.113,.296,.113).rotation.z=pi/2;
      line(ink,[-.229,.737,0],[.229,.737,0],.035);
    } else if (kind === "flag") {
      tube(ink,0,.058,0,.232,.116);
      tube(steel,0,1.217,0,.03,2.434);
      model(group,round,gold,0,2.463,0,.07,.07,.07);
      for(let i=0;i<7;i++)
        for(let j=0;j<4;j++)
          block((i+j)%2?cream:ink,.102+i*.198,2.298-j*.198,.115*sin(i*.88),.202,.2,.028)
            .rotation.y=-.45*cos(i*.88);
    } else return null;
    compact(group);
    group.visible=false;
    scene.add(group);
    cache.set(kind,group);
    return group;
  }
  const storyProp = () => active?.visible ? active.position : null;
  return { storyProp, updateStoryProps };
  function updateStoryProps(){
    const step = drive?.steps[drive.step];
    const kind = !intro && !step?.shop && step?.prop;
    const target = kind && (drive.spot || driveTarget());
    if (!target || dist(...target)>110) {
      if(active)active.visible=false;
      return;
    }
    const [x,z]=target;
    const obj=cache.get(kind)||build(kind);
    obj?.scale.setScalar(step.load?.5:1);
    if(drive.carry){
      const turn=avatar.rotation.y;
      obj.position.set(s.x-sin(turn)*.42,avatar.position.y+.86,s.y-cos(turn)*.42);
      obj.rotation.y=turn;
      obj.visible=true;
      active=obj;lastX=null;
      return;
    }
    // The flame grows with every well-timed press.
    if(kind==="lamp")flame.emissiveIntensity=.7*(drive.ring?.hits||0);
    if(active!==obj || !obj?.visible || lastX!==x || lastZ!==z){
      if(active)active.visible=false;
      active=obj;
      if(!obj)return;
      lastX=x;lastZ=z;
      // Try both sides of the goal before the diagonals at the shore.
      for(const radius of drive.spot ? [0,2] : [2,3.5,5]) for(const angle of [-pi/2,0,pi,pi/2,pi/4,-pi/4,3*pi/4,-3*pi/4]){
        const a=x+radius*cos(angle),b=z+radius*sin(angle);
        if ((kind==="terminal" || kind==="cafe") && offRoad(a,b)<4.5) continue;
        if(!inside(a,b)||blocked(a,b))continue;
        obj.position.set(a,ground(a,b)+(offRoad(a,b)<3.5 ? .09 : .015),b);
        obj.rotation.y=Math.atan2(s.x-a,s.y-b);
        obj.visible=true;
        return;
      }
    }
  }
})();
