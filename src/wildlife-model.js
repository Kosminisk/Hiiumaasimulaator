// Cache the merged anatomy and clone just the articulated scene graph per animal.
const wildModels = new Map();
function makeWildAnimal(moose) {
  const size = moose ? 1 : .44;
  if (!wildModels.has(moose)) {
    const base = new T.Group();
    const fur = moose ? 0x50382d : 0xad5d2f, dark = moose ? 0x342622 : 0x754127;
    const light = moose ? 0x947c62 : 0xe9c796, ivory = 0xe6d4af, black = 0x211c1a;
    const oval = new T.SphereGeometry(1, 12, 9);
    const taper = new T.CylinderGeometry(.12, 1, 1, 7);
    function joint(parent, name, x, y, z) {
      const g = new T.Group();
      parent.add(g);
      g.name = name;
      g.position.set(x, y, z);
      return g;
    }
    const ball = (g, color, ...args) => model(g, oval, color, ...args);
    function tine(g, a, b, radius) {
      const branch = rod(g, ivory, a, b, radius);
      branch.geometry = taper;
    }
    const body = joint(base, "body", 0, 0, 0);
    ball(body, fur, 0, 1.32, -.1, .34, .43, 1.01);
    ball(body, fur, 0, 1.38, -.7, .35, .39, .42);
    ball(body, fur, 0, 1.39, .53, .36, .46, .45);
    if (moose) {
      ball(body, dark, 0, 1.66, .35, .29, .29, .64).rotation.x = -.19;
      ball(body, dark, 0, 1.47, -.99, .079, .16, .12);
    } else {
      ball(body, light, 0, 1.09, -.12, .29, .23, .73);
      ball(body, ivory, 0, 1.34, -.99, .26, .28, .16);
      ball(body, dark, 0, 1.56, -1.02, .074, .1, .07);
    }
    const skullY = moose ? 1.77 : 2.11, skullZ = moose ? 1.2 : 1.04;
    ball(body, moose ? dark : fur, 0, moose ? 1.6 : 1.77, .87, .245, .29, .58).rotation.x = moose ? -.32 : -1;
    if (moose) ball(body, dark, 0, 1.29, 1.08, .069, .25, .099).rotation.x = .33;
    else ball(body, light, 0, 1.8, 1.03, .15, .29, .09).rotation.x = .48;
    compact(body);
    const head = joint(body, "head", 0, skullY, skullZ);
    ball(head, fur, 0, 0, 0, .195, .23, .276);
    const noseZ = moose ? .52 : .386;
    ball(head, moose ? dark : fur, 0, -.089, .23, .155, .159, noseZ * .62).rotation.x = .39;
    ball(head, light, 0, -.226, noseZ * .77, .129, .066, noseZ * .43);
    ball(head, moose ? 0x705344 : black, 0, -.165, noseZ, moose ? .18 : .103, moose ? .146 : .077, moose ? .135 : .065);
    for (const f of [-1, 1]) {
      ball(head, black, f * .159, .05, .134, .036, .038, .034);
      ball(head, ivory, f * .184, .064, .147, .009, .009, .009);
      if (moose) ball(head, black, f * .121, -.16, noseZ + .086, .036, .023, .019);
      const ear = ball(head, fur, f * .237, .208, -.09, .09, .206, .065);
      ear.rotation.z = -f * .75;
      ball(head, light, f * .25, .23, -.05, .06, .146, .036).rotation.z = ear.rotation.z;
      const root = [f * .108, .153, .034];
      if (moose) {
        rod(head, ivory, root, [f * .486, .31, .073], .042);
        // Flattened palms and spreading fingers distinguish a bull moose.
        const palm = ball(head, ivory, f * .529, .396, .031, .153, .056, .367);
        palm.rotation.z = f * .96;
        for (let j = -2; j <= 2; j++)
          tine(head, [f * .52, .389, .03 + j * .129],
            [f * (.706 - .01 * j * j), .71 - .046 * j * j, .017 + j * .206], .041);
        tine(head, [f * .32, .24, .061], [f * .391, .38, .36], .035);
      } else {
        const fork = [f * .186, .457, -.047];
        rod(head, ivory, root, fork, .03);
        tine(head, fork, [f * .194, .716, .015], .032);
        tine(head, fork, [f * .254, .613, -.164], .026);
        tine(head, [f * .158, .339, -.02], [f * .177, .49, .111], .025);
      }
    }
    compact(head);
    for (let i = 0; i < 4; i++) {
      const leg = joint(base, "leg" + i, i % 2 ? .208 : -.208, 1.31, i < 2 ? .61 : -.693);
      ball(leg, fur, 0, -.12, 0, .155, .372, i < 2 ? .173 : .221);
      rod(leg, fur, [0, -.19, 0], [0, -.63, 0], .081);
      ball(leg, light, 0, -.621, 0, .082, .113, .09);
      compact(leg);
      const shin = joint(leg, "shin" + i, 0, -.63, 0);
      rod(shin, light, [0, 0, 0], [0, -.59, 0], .052);
      ball(shin, black, 0, -.623, .027, .075, .071, .115);
      compact(shin);
    }
    base.scale.setScalar(size);
    contact(base, 1.67, 3.24, .58);
    wildModels.set(moose, base);
  }
  const animal = wildModels.get(moose).clone();
  const body = animal.getObjectByName("body"), head = animal.getObjectByName("head");
  const legs = Array.from({ length: 4 }, (_, i) => [animal.getObjectByName("leg" + i), animal.getObjectByName("shin" + i)]);
  let phase = 0, lastDistance = 0;
  animal.userData.stride = (distance, speed, time) => {
    const pace = Math.min(1, Math.abs(speed) / size / 2);
    const run = T.MathUtils.clamp((Math.abs(speed) - 2) / 4, 0, 1);
    phase += (distance - lastDistance) * 2 * pi / (size * (1.86 + run * 1.7));
    lastDistance = distance;
    const bounce = pace * (.035 + run * .095) * sin(phase * 2);
    body.position.y = bounce + .01 * sin(time * 2);
    head.rotation.y = .32 * (1 - pace) * sin(time * .81);
    head.rotation.x = .085 * pace * sin(phase * 2 + .6) + .048 * sin(time * 1.58);
    legs.forEach(([leg, shin], i) => {
      // Diagonal pairs trot together. Solve two equal segments to plant the
      // supporting hooves while the opposite legs fold under the chest.
      const t = phase + (i === 1 || i === 2 ? pi : 0);
      const reach = sin(t) * (.287 + .24 * run) * pace;
      const drop = 1.205 + bounce - Math.max(0, cos(t)) * pace * (.19 + run * .195);
      const bend = Math.acos(Math.min(1, Math.hypot(reach, drop) / 1.26)) * (i < 2 ? 1 : -1);
      leg.position.y = 1.29 + bounce;
      leg.rotation.x = -Math.atan2(reach, drop) - bend;
      shin.rotation.x = 2 * bend;
    });
  };
  animal.userData.stride(0, 0, 0);
  return animal;
}

// A separate performer, outside the road encounter pool.
function raveDeer(stage) {
  const deer = makeWildAnimal(false), head = deer.getObjectByName("head");
  deer.name = "Metsareivi metskits";
  deer.scale.setScalar(.54);
  stage.add(deer);
  const cyan = new T.MeshBasicMaterial({color:0x42ffef});
  const pink = new T.MeshBasicMaterial({color:0xff57ce});
  for (const f of [-1,1]) {
    model(head,round,0x151723,f*.218,.027,-.03,.095,.15,.13);
    model(head,round,cyan,f*.295,.027,-.03,.027,.1,.09);
    model(head,round,pink,f*.123,.061,.224,.132,.066,.059);
  }
  model(head,cube,pink,0,.061,.224,.2,.04,.034);
  const dance = beat => {
    const phase=beat*pi, lift=Math.max(0,sin(phase));
    deer.position.set(2.40+.31*sin(phase*.5),.61+.23*lift,-4.26);
    deer.rotation.set(-.12*lift,-.4+.42*sin(phase*.5),.055*sin(phase));
    deer.userData.stride(beat*.41,1.3,clock);
    head.rotation.x=.22*sin(phase*2);
    head.rotation.y=.35*cos(phase);
    cyan.color.setHex(sin(phase)>0 ? 0x42ffef : 0xffc040);
  };
  dance(0);
  return dance;
}
