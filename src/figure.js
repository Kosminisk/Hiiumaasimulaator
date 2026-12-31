// People. The pieces in figures.js are MakeHuman bodies, faces, hair and clothes (CC0). One skin covers the
// joints that body.js and pose.js move, so walking, sitting and falling need no changes.
// look: coat, legs, tone, hair, beard, shoes (colours) and
//   top: "jacket", "shirt" striped, "tee", "tank", "print" with flowers, "overalls" with a T-shirt under them
//   shorts: true, glasses: true, cap: colour, slim: true for a narrower build, long and slim together for a woman
//   stripe: colour and band: pattern number for the outfits of Samaaria
const figureParts = new Map(), figureLooks = new Map(), figureTone = new T.Color(0xc98f6b);
let figureMap;
const figureHash = (look, n) => Math.floor(Math.abs(sin((look.coat ?? 0) * 0.37 + (look.hair ?? 0) * 0.11 + (look.legs ?? 0) * 0.23)) * 9973) % n;
const isWoman = (look) => !!(look.long && look.slim);
function figureStyle(look) {
  const woman = isWoman(look), hair = new T.Color(look.hair ?? 0x4a3424), hsl = hair.getHSL({}), old = hsl.s < 0.2 && hsl.l > 0.3;
  const face = look.face || (woman ? (old ? "f2" : "f" + figureHash(look, 2)) : old ? "m3" : "m" + figureHash(look, 3));
  const style = look.cut || (woman ? (look.cap ? "tail" : ["long", "tail", "bob"][figureHash(look, 3)]) : look.long ? "long" : old ? "neat" : ["crop", "neat", "curl"][figureHash(look, 3)]);
  const top = look.top || (look.vest || look.worn || figureHash(look, 2) ? "jacket" : "shirt");
  const body = ["hands", "chest", "shoes", ...{
    jacket: ["jacket", "lining", "collar"], shirt: ["shirt"], tee: ["tee", "forearms"], print: ["tee", "forearms"], tank: ["tank", "forearms", "upperarms"], overalls: ["overalls", "undershirt", "forearms"],
  }[top], ...(top === "overalls" ? [] : look.shorts ? ["shorts", "calves"] : ["jeans"])];
  const head = [...["face", "mouth", "eyes", "lashes", "brows"].map((k) => k + face), ...(look.beard && !woman ? ["beard" + face] : []), style];
  return { sex: woman ? "f" : "m", body, head, cap: look.cap !== undefined };
}
const figureBytes = (text, Kind) => {
  const raw = atob(text), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Kind(bytes.buffer);
};
// Joins pieces into a full mesh and one for a distance, which shares its vertices. Everyone in the same clothes uses the same two.
function figureShape(names, sex, cap) {
  const key = [names, sex, cap].join();
  if (figureParts.has(key)) return figureParts.get(key);
  const list = names.map((name) => figurePieces[name]).map((p) => ({ ...p, index: figureBytes(p.index, Uint16Array), at: figureBytes(p["at" + sex] || p.at, Int16Array) }));
  const count = list.reduce((n, p) => n + p.at.length / 3, 0), moves = list.some((p) => p.moves) && figureMoves.map(() => new Float32Array(count * 3));
  const at = new Float32Array(count * 3), up = new Int8Array(count * 3), uv = new Uint16Array(count * 2), bone = new Uint8Array(count * 4), share = new Uint8Array(count * 4), slot = new Uint8Array(count);
  const index = [];
  let from = 0;
  for (const p of list) {
    const n = p.at.length / 3;
    at.set(Float32Array.from(p.at, (v) => v / 16000), from * 3);
    up.set(figureBytes(p["up" + sex] || p.up, Int8Array), from * 3);
    uv.set(figureBytes(p.uv, Uint16Array), from * 2);
    bone.set(figureBytes(p.bone, Uint8Array), from * 4);
    share.set(figureBytes(p.share, Uint8Array), from * 4);
    slot.fill(p.slot, from, from + n);
    if (p.moves) figureBytes(p.moves, Int8Array).forEach((v, i) => (moves[Math.floor(i / (n * 3))][from * 3 + (i % (n * 3))] = v / 4000));
    // A cap presses the hair flat.
    for (let i = 0; i < p.index.length; i += 3) {
      const tri = [p.index[i], p.index[i + 1], p.index[i + 2]];
      if (cap && p.slot === 4 && tri.some((v) => p.at[v * 3 + 1] > 1.715 * 16000)) continue;
      index.push(...tri.map((v) => v + from));
    }
    from += n;
  }
  const near = new T.BufferGeometry(), far = new T.BufferGeometry();
  near.setAttribute("position", new T.BufferAttribute(at, 3));
  near.setAttribute("normal", new T.BufferAttribute(up, 3, true));
  near.setAttribute("uv", new T.BufferAttribute(uv, 2, true));
  near.setAttribute("skinIndex", new T.BufferAttribute(bone, 4));
  near.setAttribute("skinWeight", new T.BufferAttribute(share, 4, true));
  near.setAttribute("slot", new T.BufferAttribute(slot, 1));
  if (moves) {
    near.morphAttributes.position = moves.map((m) => new T.BufferAttribute(m, 3));
    near.morphTargetsRelative = true;
  }
  Object.assign(far.attributes, near.attributes);
  // Vertices in the same small cell become one, and triangles that shrink to nothing go.
  const cell = moves ? 0.014 : 0.03, first = new Map(), same = Array.from(slot, (kind, v) => {
    const key = [kind, ...[0, 1, 2].map((k) => Math.round(at[v * 3 + k] / cell)), uv[v * 2] >> 11, uv[v * 2 + 1] >> 11].join();
    if (!first.has(key)) first.set(key, v);
    return first.get(key);
  });
  const rough = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [same[index[i]], same[index[i + 1]], same[index[i + 2]]];
    if (a !== b && b !== c && a !== c) rough.push(a, b, c);
  }
  near.setIndex(index);
  far.setIndex(rough);
  const shape = { near, far };
  figureParts.set(key, shape);
  return shape;
}
function figureMaterial(look) {
  const key = JSON.stringify([look.tone, look.coat, look.legs, look.shoes, look.hair, look.beard, look.worn, look.top === "print", look.vest, look.stripe, look.band]);
  if (figureLooks.has(key)) return figureLooks.get(key);
  if (!figureMap) {
    figureMap = new T.Texture(new Image());
    figureMap.colorSpace = T.SRGBColorSpace;
    figureMap.anisotropy = 4;
    figureMap.image.onload = () => (figureMap.needsUpdate = true);
    figureMap.image.src = figureAtlas;
  }
  // The pictures of cloth and hair have half brightness on average, so twice the colour gives the colour itself.
  const dye = (hex) => new T.Color(hex).multiplyScalar(2), skin = new T.Color(look.tone ?? 0xc98f6b);
  const m = new T.MeshStandardMaterial({ map: figureMap, alphaTest: 0.42, side: T.DoubleSide, shadowSide: T.BackSide, envMapIntensity: 0.8 });
  m.userData.dyes = [
    new T.Color(skin.r / figureTone.r, skin.g / figureTone.g, skin.b / figureTone.b), dye(look.coat ?? 0x4a4f55), dye(look.legs ?? 0x2b3340),
    dye(look.shoes ?? (look.worn ? 0x3a2f27 : 0x4a3a2c)), dye(look.hair ?? 0x4a3424), new T.Color(0xffffff), dye(look.beard ?? 0), new T.Color(0xffffff),
  ];
  m.userData.stripe = new T.Color(look.stripe ?? 0);
  m.userData.root = new T.Color(look.hair ?? 0x4a3424);
  m.userData.band = look.vest ? 11 : look.top === "print" ? 9 : look.band ?? 0;
  m.onBeforeCompile = function (sh) {
    sh.uniforms.dyes = { value: this.userData.dyes };
    sh.uniforms.stripe = { value: this.userData.stripe };
    sh.uniforms.root = { value: this.userData.root };
    sh.uniforms.band = { value: this.userData.band };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float slot;uniform vec3 dyes[8];varying vec3 vDye,vBody;varying float vSlot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSlot=slot;vDye=dyes[int(slot+.5)];vBody=position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 stripe,root;uniform float band;varying vec3 vDye,vBody;varying float vSlot;float weave=0.;
        float isSlot(float n){return 1.-step(.5,abs(vSlot-n));}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float coat=isSlot(1.),cloth=max(coat,isSlot(2.));
        weave=dot(diffuseColor.rgb,vec3(.33))*max(cloth,max(isSlot(4.),isSlot(6.)));
        diffuseColor.rgb*=vDye;
        vec3 b=vBody;float edge=9.;
        // Short hair grows on the scalp itself, above a line from the nape to the forehead and around the ears.
        diffuseColor.rgb=mix(diffuseColor.rgb,root*.8,.72*isSlot(0.)*smoothstep(-.008,.012,b.y-1.655-b.z*.95)*(1.-smoothstep(.074,.08,abs(b.x))*step(b.y,1.7)));
        if(band>10.5){
          // High-visibility vest with reflective stripes.
          float vest=coat*(1.-smoothstep(.168,.171,abs(b.x)))*step(1.02,b.y);
          float shine=1.-smoothstep(.019,.021,min(abs(b.y-1.1),abs(b.y-1.24)));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.62,.9,.03),vec3(.8,.83,.85),shine)*(.35+weave*1.1),vest);
        }
        else if(band>8.5){
          // Flowers scattered over the shirt.
          vec2 u=vec2(atan(b.x,b.z)*2.6,b.y*14.),i=floor(u),q=u-i-.5+.22*sin(i.yx*vec2(5.3,3.7)+i*2.1);
          float h=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5),r=length(q),a=atan(q.y,q.x);
          vec3 petal=h<.55?vec3(.95,.75,.42):h<.78?vec3(.85,.22,.2):vec3(.92,.9,.8);
          float flower=(1.-smoothstep(-.02,.02,r-.3-.13*cos(a*5.+h*6.)))*step(.35,h)*coat;
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.9,.6,.1),petal,smoothstep(.09,.12,r)),flower);
        }
        else if(band>4.5) edge=abs(b.y-1.28-sin(b.x*21.)*.042)-.025;
        else if(band>3.5) edge=abs(b.y-1.24-b.x*.58)-.05;
        else if(band>2.5) edge=min(abs(b.y-1.135)-.02,abs(b.y-1.353)-.026);
        else if(band>1.5) edge=abs(b.y-1.355)-.018;
        else if(band>.5) edge=abs(fract(b.y*13.)-.5)/13.-.014;
        diffuseColor.rgb=mix(diffuseColor.rgb,stripe,(1.-smoothstep(-.002,.002,edge))*coat*step(b.y,1.42)*step(1.03,b.y));`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.58,.9,cloth);roughnessFactor=mix(roughnessFactor,.12,isSlot(7.));")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if(vViewPosition.z<9.){
          // Seams, folds and strands stand out a little.
          vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
          float d=dot(px,r1),k=.006;
          normal=normalize(abs(d)*normal-sign(d)*(dFdx(weave*k)*r1+dFdy(weave*k)*r2));
        }`);
  };
  figureLooks.set(key, m);
  return m;
}
// Dresses joints. rig: frame, head, limbs as in setPose. away: the figure faces -z, as the player does.
function wearLook(rig, look) {
  for (const old of rig.skins || []) {
    old.removeFromParent();
    old.levels[0].object.skeleton.dispose();
  }
  const { sex, body, head, cap } = figureStyle(look), material = figureMaterial(look), reach = isWoman(look) ? 0.182 : 0.212;
  const flip = new T.Matrix4().makeRotationY(rig.away ? pi : 0), bones = [rig.frame, rig.head], rest = [[0, 0, 0], [0, 1.66, rig.away ? -0.015 : 0.015]];
  for (const side of [-1, 1]) {
    // Turned around, the left arm of the figure hangs from the joint with the opposite sign.
    const { f, leg, shin, arm, fore } = rig.limbs.find((l) => l.f === (rig.away ? -side : side));
    bones.push(leg, shin, arm, fore);
    rest.push([f * 0.093, 0.94, 0], [f * 0.093, 0.52, 0], [f * reach, 1.4, 0], [f * reach, 1.12, 0]);
  }
  const skeleton = new T.Skeleton(bones, rest.map(([x, y, z]) => new T.Matrix4().makeTranslation(-x, -y, -z).multiply(flip)));
  rig.look = look;
  rig.skins = [[rig.frame, figureShape(body, sex), 0.95], [rig.head, figureShape(head, sex, cap), 0]].map(([parent, { near, far }, y]) => {
    const both = new T.LOD();
    [near, far].forEach((geo, i) => {
      const m = new T.SkinnedMesh(geo, material);
      m.castShadow = m.receiveShadow = true;
      m.boundingSphere = new T.Sphere(new T.Vector3(0, y, 0), 1.4);
      // The joints may be posed already, so the skin is bound to where they rest and not to where they are.
      m.bind(skeleton, new T.Matrix4());
      if (i) m.morphTargetInfluences = both.levels[0].object.morphTargetInfluences;
      both.addLevel(m, i * (lite ? 5 : 13));
    });
    parent.add(both);
    return both;
  });
  rig.mime = rig.skins[1].levels[0].object.morphTargetInfluences;
  return rig;
}
// A dressed figure that stands straight and faces +z, or -z with away.
function makeFigure(look, away = false) {
  const frame = new T.Group(), head = new T.Group(), reach = isWoman(look) ? 0.182 : 0.212;
  head.position.set(0, 1.66, away ? -0.015 : 0.015);
  frame.add(head);
  const limbs = [-1, 1].map((f) => {
    const leg = new T.Group(), shin = new T.Group(), arm = new T.Group(), fore = new T.Group();
    leg.position.set(f * 0.093, 0.94, 0);
    shin.position.y = -0.42;
    arm.position.set(f * reach, 1.4, 0);
    fore.position.y = -0.28;
    leg.add(shin);
    arm.add(fore);
    frame.add(leg, arm);
    return { f, leg, shin, arm, fore };
  });
  const extras = new T.Group();
  extras.rotation.y = away ? pi : 0;
  head.add(extras);
  headExtras(extras, look);
  return wearLook({ frame, head, limbs, away }, look);
}
// Copies of a figure keep the skin of the original. This gives them their own joints.
function rebindFigures(map) {
  for (const [from, to] of map) if (from.isSkinnedMesh) to.bind(new T.Skeleton(from.skeleton.bones.map((b) => map.get(b)), from.skeleton.boneInverses), from.bindMatrix);
}
// Sunglasses and hats are separate, so that they keep sharp edges.
function headExtras(head, look) {
  if (look.glasses) {
    for (const f of [-1, 1]) {
      model(head, round, 0x0c0e10, f * 0.032, 0.002, 0.113, 0.026, 0.019, 0.008).rotation.y = f * 0.2;
      bone(head, 0x15181b, [f * 0.057, 0.009, 0.105], [f * 0.079, 0.004, 0.012], 0.0025);
    }
    bone(head, 0x15181b, [-0.01, 0.007, 0.12], [0.01, 0.007, 0.12], 0.0028);
  }
  if (look.cap) {
    model(head, round, look.cap, 0, 0.065, 0.005, 0.09, 0.07, 0.112);
    if (look.worn) model(head, trunk, look.cap, 0, 0.055, 0.007, 0.094, 0.035, 0.114);
    else {
      const brim = model(head, trunk, look.cap, 0, 0.056, look.back ? -0.105 : 0.115, 0.075, 0.008, 0.075);
      brim.rotation.x = look.back ? -0.12 : 0.12;
    }
  }
}
