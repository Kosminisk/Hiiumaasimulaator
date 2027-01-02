// Shared car details: bodies from Blender, interior, driver and wheel arches. blenderCar in fleet.js puts them together.
let clearGlass, cabinTone;
// Shiny parts of a car reflect a line of forest and the ground, not only the sky. The mirror image follows from the light of the sky, so nights stay dark.
// kind: "paint" with fine metal flakes, "glass" that keeps its reflections however clear it is, "lamp" with ribs moulded into the glass and a bulb behind it: lamps.js sets how bright it burns on the left and right.
function carGloss(material, kind) {
  const takesRain = ["paint", "glass", "chrome", "rubber"].includes(kind);
  const horizon = `
        vec3 mirror=inverseTransformDirection(reflect(-geometryViewDir,FACE),viewMatrix);
        float az=atan(mirror.z,mirror.x),wood=.085+.035*sin(az*3.+1.)+.018*sin(az*17.)+.012*sin(az*41.+2.);
        float trees=(1.-smoothstep(wood-.03,wood+.03,mirror.y))*smoothstep(-.09,-.02,mirror.y);
        RADIANCE*=1.-.84*trees;`;
  const metal = "vec3 grit=floor(vCar*900.);normal=normalize(normal+.1*(1.-smoothstep(2.,7.,vViewPosition.z))*(fract(sin(vec3(dot(grit,vec3(12.9,78.2,37.7)),dot(grit,vec3(39.3,11.1,83.2)),dot(grit,vec3(73.1,52.2,9.1))))*43758.5)-.5));";
  // Ribs lie across the lamp and small prisms sit between them.
  const ribs = "float rib=abs(fract(vCar.y*38.)-.5)*2.,prism=abs(fract((abs(vCar.x)>abs(vCar.z)*.1?vCar.x+vCar.z:vCar.z)*46.)-.5)*2.;float cut=mix(.75,.42+.5*rib*prism+.5*smoothstep(.75,1.,rib*prism),1.-smoothstep(4.,16.,vViewPosition.z));diffuseColor.rgb*=cut;totalEmissiveRadiance*=cut;" +
    "vec2 off=vec2(abs(vCar.x),vCar.y)-bulb.xy;if(vCar.y<bulb.z)totalEmissiveRadiance+=shine*(vCar.x<0.?lit.x:lit.y)*(.35+.65*cut)*(.4+1.6*exp(-dot(off,off)*170.));";
  // bulb: distance from the middle of the car, height, and the roof: a load on top never lights up.
  const lamp = kind === "lamp" ? { lit: { value: new T.Vector2() }, shine: { value: new T.Color() }, bulb: { value: new T.Vector3() } } : null;
  material.userData.lamp = lamp;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lamp);
    if (takesRain) sh.uniforms.carWet = wetness;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCar;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCar=position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCar;" +
        (takesRain ? "uniform float carWet;" : "") + (lamp ? "uniform vec2 lit;uniform vec3 shine,bulb;" : ""))
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + (kind === "paint" ? metal : ""))
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + (kind === "lamp" ? ribs : ""))
      .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\n" +
        (kind === "paint" ? horizon.replace("FACE", "geometryClearcoatNormal").replace("RADIANCE", "clearcoatRadiance") :
          kind === "rubber" ? "" : horizon.replace("FACE", "geometryNormal").replace("RADIANCE", "radiance")))
      .replace("#include <opaque_fragment>", kind === "glass" ?
        "diffuseColor.a=min(.84,diffuseColor.a+dot(totalSpecular,vec3(.32)));\n#include <opaque_fragment>" : "#include <opaque_fragment>");
    if (takesRain) {
      const rough = kind === "rubber" ? 0.58 : kind === "paint" ? 0.17 : 0.095;
      sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,min(roughnessFactor,${rough}),carWet*.8);`);
    }
    if (kind === "paint") {
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <color_fragment>", `#include <color_fragment>
          float roadFilm=(1.-smoothstep(.24,.57,vCar.y))*smoothstep(.29,.64,abs(vCar.x));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.063,.045),roadFilm*(.055+.16*carWet));`)
        .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
          #ifdef USE_CLEARCOAT
            material.clearcoatRoughness=mix(material.clearcoatRoughness,.042,carWet*.8);
          #endif`);
    }
  };
  material.customProgramCacheKey = () => "carGloss" + kind;
  return material;
}
function detailMaterials() {
  // Tinted but see-through, so that seats and driver show behind the reflections.
  clearGlass ??= carGloss(new T.MeshPhysicalMaterial({ color: 0x34494d, roughness: 0.05, metalness: 0.08, transparent: true, opacity: 0.31, envMapIntensity: 1.42, depthWrite: false, side: T.DoubleSide }), "glass");
  cabinTone ??= { cloth: new T.MeshStandardMaterial({ color: 0x34363b, roughness: 0.95 }), plastic: new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.75 }), bulb: new T.MeshStandardMaterial({ color: 0xdfe3e4, roughness: 0.12, metalness: 0.6 }), lens: new T.MeshPhysicalMaterial({ color: 0x6f838c, roughness: 0.02, transparent: true, opacity: 0.13, envMapIntensity: 1.6, depthWrite: false }) };
}
const bodyShapes = new Map(), importedMaterials = new Map();
function sourceCarMaterials(kind) {
  const { at, importMaterials } = carBodies[kind];
  const values = importMaterials || at?.importMaterials;
  if (!values) return {};
  if (!importedMaterials.has(kind)) {
    const slots = {};
    for (const [name, data] of Object.entries(values)) {
      if (name === "paint") continue;
      const transparent = data.opacity < 0.995;
      const material = new T.MeshPhysicalMaterial({
        color: new T.Color().fromArray(data.color), roughness: data.roughness, metalness: data.metalness,
        opacity: data.opacity, transparent, depthWrite: !transparent, side: transparent ? T.DoubleSide : T.FrontSide,
      });
      slots[name] = name === "glass" ? carGloss(material, "glass") : name === "tyre" ? carGloss(material, "rubber") : material;
    }
    importedMaterials.set(kind, slots);
  }
  return importedMaterials.get(kind);
}
// Real makers' logos and lettering that came with downloaded bodies: boxes [x, y, z, half width, half height].
const realBadges = {
  gls: [[0, 1.26, 2.52, 0.07, 0.06], [-0.48, 1.24, 2.5, 0.17, 0.05], [0.48, 1.24, 2.5, 0.17, 0.05], [0, 1.115, -2.34, 0.06, 0.05]],
  passat: [[0, 0.945, 2.14, 0.07, 0.07], [0, 0.625, -2.38, 0.09, 0.08]],
  omega: [[0, 0.8, 2.32, 0.09, 0.07], [-0.46, 0.68, 2.29, 0.06, 0.03], [0.45, 0.68, 2.3, 0.06, 0.03]],
  vito: [[0, 0.715, -2.37, 0.11, 0.1]],
};
// Drop the triangles of one material that lie wholly inside a logo's box.
function withoutBadges(kind, geo) {
  const cuts = realBadges[kind];
  if (!cuts) return geo;
  const pos = geo.attributes.position, idx = geo.index.array, keep = [];
  const inside = (i, [x, y, z, w, h]) => Math.abs(pos.getX(i) - x) < w && Math.abs(pos.getY(i) - y) < h && Math.abs(pos.getZ(i) - z) < 0.07;
  for (let t = 0; t < idx.length; t += 3)
    if (!cuts.some((c) => inside(idx[t], c) && inside(idx[t + 1], c) && inside(idx[t + 2], c))) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  if (keep.length < idx.length) geo.setIndex(keep);
  return geo;
}
// Triangles a download gave the wrong material: [from, to, x, y, z, half width, half height].
const miscoloured = {
  e46: [["trim", "paint", 0.06, 0.775, -2.07, 0.1, 0.03]], // a black chip on the bonnet
  sedan: [["paint", "trim", 0, 0.63, -1.93, 0.52, 0.14]], // the grille panel was half body colour
};
function recolour(kind, parts) {
  for (const [from, to, x, y, z, w, h] of miscoloured[kind] || []) {
    const geo = parts[from], pos = geo.attributes.position, idx = geo.index.array, keep = [], move = [];
    const inside = (i) => Math.abs(pos.getX(i) - x) <= w && Math.abs(pos.getY(i) - y) <= h && Math.abs(pos.getZ(i) - z) <= 0.06;
    for (let t = 0; t < idx.length; t += 3)
      (inside(idx[t]) && inside(idx[t + 1]) && inside(idx[t + 2]) ? move : keep).push(idx[t], idx[t + 1], idx[t + 2]);
    geo.setIndex(keep);
    // The name before the dot picks the material; the corners stay shared.
    const fixed = geo.clone();
    fixed.setIndex(move);
    parts[`${to}.fix`] = fixed;
  }
}
function modelledBody(shell, kind, paint) {
  // A body from Blender (tools/make_cars.py). Cars of one kind share their geometry.
  if (!bodyShapes.has(kind)) {
    const parts = {}, { at, importMaterials, ...pieces } = carBodies[kind];
    for (const [name, [verts, count, text]] of Object.entries(pieces)) {
      const raw = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer, geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(Float32Array.from(new Int16Array(raw, 0, verts * 3), (n) => n / 8000), 3));
      geo.setAttribute("normal", new T.BufferAttribute(Float32Array.from(new Int8Array(raw, verts * 6, verts * 3), (n) => n / 120), 3));
      geo.setIndex(new T.BufferAttribute(new Uint16Array(raw, verts * 9 + (verts % 2), count), 1));
      parts[name] = /^(paint|glass)/.test(name) ? geo : withoutBadges(kind, geo);
    }
    recolour(kind, parts);
    bodyShapes.set(kind, parts);
  }
  detailMaterials();
  const looks = { ...carParts, paint, steel: carParts.chrome, glass: clearGlass, lens: cabinTone.lens, lamp: cabinTone.bulb };
  const imported = sourceCarMaterials(kind);
  for (const [name, geo] of Object.entries(bodyShapes.get(kind))) {
    const tag = name.split(".", 1)[0], material = imported[tag] || looks[tag];
    const m = model(shell, geo, material, 0, 0, 0);
    m.castShadow = tag !== "glass" && tag !== "lens" && !material?.transparent;
    m.receiveShadow = true;
    m.userData.whole = geo;
    if (imported[tag] && tag === "glass") m.userData.originalGlass = true;
    if (imported[tag] && ["red", "amber", "white", "lamp", "lens"].includes(tag))
      m.userData.originalLamp = tag === "lamp" ? "head" : tag;
  }
}
// ---- Badges ----
// The game's own parody names and roundels, never a real logo: [brand, model, roundel colour].
const badgeNames = {
  e36: ["WMB", "E36", "#1d6b4f"], e46: ["WMB", "E46", "#1d6b4f"], e60: ["WMB", "E60", "#1d6b4f"], z3: ["WMB", "Z3", "#1d6b4f"],
  omega: ["OBEL", "OMEGA", "#5b5f66"], passat: ["WOLKSVAGEN", "PASSAT", "#25457a"], ponyche: ["PONYCHE", "911", "#7a2430"],
  gls: ["MERTSEDEES", "GLS 600", "#22252a"], vito: ["MERTSEDEES", "VITO", "#22252a"], superb: ["SKOODA", "SUPERB", "#2f7d46"],
  sedan: ["ŽIGULI", "2101", "#9a2a22"], hatch: ["PEŽOO", "106", "#31507f"], van: ["FOORT", "TRANSIT", "#1f4f9c"],
  pickup: ["TOJOOTA", "HILUX", "#a32a26"], wagon: ["WOLWO", "940", "#2b3f66"], surf: ["WOLWO", "940", "#2b3f66"],
};
const badgeLooks = new Map();
function badgeLook(kind) {
  if (!badgeLooks.has(kind)) {
    const [brand, type, colour] = badgeNames[kind];
    const look = (width, height, paint) => new T.MeshStandardMaterial({
      map: canvasTexture(width, height, paint), transparent: true, roughness: 0.25, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -2,
    });
    badgeLooks.set(kind, [
      look(128, 128, (g) => {
        g.fillStyle = "#d9dde2"; g.beginPath(); g.arc(64, 64, 62, 0, 2 * pi); g.fill();
        g.fillStyle = colour; g.beginPath(); g.arc(64, 64, 50, 0, 2 * pi); g.fill();
        g.fillStyle = "#ffffff"; g.font = "900 66px Arial"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(brand[0], 64, 68);
      }),
      look(512, 72, (g) => {
        g.font = "700 44px Arial"; g.textAlign = "center"; g.textBaseline = "middle";
        g.lineWidth = 7; g.strokeStyle = "#22252a"; g.fillStyle = "#e6e9ee";
        g.strokeText(`${brand}  ${type}`, 256, 38, 500); g.fillText(`${brand}  ${type}`, 256, 38, 500);
      }),
    ]);
  }
  return badgeLooks.get(kind);
}
// Stick a roundel on the nose and the name on the tail, wherever this body's skin is.
function carBadges(shell, kind, { L, plates }) {
  if (!badgeNames[kind]) return;
  shell.updateMatrixWorld(true);
  const skin = shell.children.filter((m) => m.userData.whole), ray = new T.Raycaster(), [emblem, name] = badgeLook(kind);
  for (const [end, plate, material, w, h, lifts] of [
    [-1, plates[0], emblem, 0.11, 0.11, [0.26, 0.2, 0.14, 0.09]],
    [1, plates[1], name, 0.5, 0.07, [0.15, 0.2, 0.11, 0.25]],
  ]) for (const lift of lifts) {
    ray.set(new T.Vector3(0, plate[0] + lift, end * 6), new T.Vector3(0, 0, -end));
    const hit = ray.intersectObjects(skin, false)[0];
    if (!hit || hit.point.z * end < L - 0.7) continue;
    const out = hit.face.normal.clone();
    if (out.z * end < 0) out.negate();
    const badge = model(shell, new T.PlaneGeometry(w, h), material, 0, 0, 0);
    badge.position.copy(hit.point).addScaledVector(out, 0.015);
    badge.lookAt(badge.position.clone().add(out));
    badge.userData.badge = true;
    break;
  }
  // Chrome bars across the flat grille of the old saloon.
  if (kind === "sedan") for (const y of [0.55, 0.59, 0.67, 0.71]) model(shell, cube, carParts.chrome, 0, y, -1.945, 0.98, 0.012, 0.012);
}
// ---- Dents ----
let struck = null; // Direction of the last crash in the car's own frame: [right, forward].
function showDents() {
  // The body follows the damage in s.damage: a crash pushes it in where it hit, a repair straightens it.
  const { shell, size, bent = 0 } = myCar.userData, now = carDamage();
  if (!size || now === bent) return;
  if (now < bent) mendBody(shell);
  dentBody(shell, size, struck || [0, 1], now < bent ? now : now - bent, now);
  myCar.userData.bent = now;
  struck = null;
}
function mendBody(shell) {
  for (const m of shell.children) {
    if (m.userData.home) m.position.copy(m.userData.home);
    if (!m.userData.whole || m.geometry === m.userData.whole) continue;
    m.geometry.dispose();
    m.geometry = m.userData.whole;
  }
}
function dentBody(shell, { L, W, belt }, [right, forward], loss, seed) {
  if (!loss) return;
  const long = Math.hypot(right, forward), a = long ? right / long : 0, b = long ? forward / long : 1,
    reach = 1 / Math.max(Math.abs(a) / W, Math.abs(b) / L), off = sin(seed * 7) * 0.45,
    // Middle of the dent on the edge of the car, a little to one side, so no two crashes look alike.
    cx = a * reach + b * off * W, cy = belt * 0.72, cz = -b * reach + a * off * W,
    depth = Math.min(0.26, 0.05 + loss * 0.005), r = 0.5 + Math.min(0.5, loss * 0.012);
  const push = (x, y, z) => {
    const d = ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r);
    return d >= 1 ? 0 : depth * (1 - d) ** 2 * (1 + 0.45 * sin(x * 13 + seed) * sin(y * 17) * sin(z * 11 + seed * 2));
  };
  for (const m of shell.children) {
    const whole = m.userData.whole;
    if (!whole) {
      // Number plates are stiff: they move only as far as the skin does behind all of the plate.
      const { x, y, z } = m.position;
      if (Math.abs(z) < L * 0.8) continue;
      m.userData.home ??= m.position.clone();
      const f = Math.min(...[-0.25, 0, 0.25].flatMap((k) => [push(x + k, y - 0.06, z), push(x + k, y + 0.06, z)]));
      m.position.x -= a * f;
      m.position.z += b * f;
      continue;
    }
    if (m.geometry === whole) m.geometry = whole.clone();
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, first = whole.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = push(x, y, z);
      if (!f) continue;
      let u = x - a * f - first.getX(i), w = z + b * f - first.getZ(i);
      // Never so deep that the engine or the seats show.
      const k = Math.min(1, 0.3 / (Math.hypot(u, w) || 1));
      p.setX(i, first.getX(i) + u * k);
      p.setZ(i, first.getZ(i) + w * k);
      // Turn the normal with the skin, so that reflections break at the dent.
      const e = 0.01, gx = (push(x + e, y, z) - f) / e, gy = (push(x, y + e, z) - f) / e, gz = (push(x, y, z + e) - f) / e,
        lean = (-a * n.getX(i) + b * n.getZ(i)) / Math.max(0.3, 1 - a * gx + b * gz),
        nx = n.getX(i) - gx * lean, ny = n.getY(i) - gy * lean, nz = n.getZ(i) - gz * lean, q = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(i, nx / q, ny / q, nz / q);
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}
function carInterior(shell, c) {
  // c: belt and roof height, dash, front and rear seat positions, half width; rear is null for two seats.
  detailMaterials();
  const { cloth, plastic } = cabinTone, lift = Math.max(0, (c.roof - c.belt - 0.4) * 0.5), at = c.belt + lift;
  model(shell, cube, plastic, 0, c.belt + 0.02, (c.dash + c.back) / 2, c.w * 2, 0.012, c.back - c.dash);
  model(shell, rounded(c.w * 1.96, 0.13, 0.3, 0.05), plastic, 0, c.belt + 0.035, c.dash + 0.06);
  model(shell, rounded(0.32, 0.09, 0.16, 0.035), plastic, -c.w * 0.5, c.belt + 0.1, c.dash + 0.1);
  model(shell, rounded(0.2, 0.07, 0.03, 0.015), carParts.dark, 0, c.belt + 0.09, c.dash + 0.2);
  // Hood over the dials, door tops and seat belts.
  model(shell, rounded(0.36, 0.035, 0.2, 0.015), plastic, -c.w * 0.5, c.belt + 0.155, c.dash + 0.12).rotation.x = 0.1;
  for (const f of [-1, 1]) {
    model(shell, rounded(0.05, 0.05, c.front - c.dash + 0.2, 0.018), cloth, f * c.w * 1.02, c.belt + 0.03, (c.dash + c.front) / 2 + 0.05);
    if (c.roof - c.belt > 0.35) bone(shell, carParts.dark, [f * c.w * 0.86, c.roof - 0.16, c.front + 0.2], [f * c.w * 0.62, c.belt + 0.04, c.front + 0.02], 0.014);
  }
  c.wheelZ = Math.min(c.dash + 0.36, c.front - 0.32);
  bone(shell, plastic, [-c.w * 0.5, at + 0.045, c.wheelZ], [-c.w * 0.5, c.belt + 0.055, c.dash + 0.12], 0.03);
  for (const z of c.rear ? [c.front, c.rear] : [c.front])
    for (const f of [-1, 1]) {
      const back = model(shell, rounded(0.44, 0.34 + lift, 0.09, 0.09), cloth, f * c.w * 0.5, c.belt + 0.06 + lift / 2, z + 0.06);
      back.rotation.x = 0.16;
      const rest = model(shell, rounded(0.23, 0.13, 0.07, 0.05), cloth, f * c.w * 0.5, at + 0.31, z + 0.12);
      rest.rotation.x = 0.12;
      for (const e of [-0.05, 0.05]) bone(shell, carParts.chrome, [f * c.w * 0.5 + e, at + 0.2, z + 0.1], [f * c.w * 0.5 + e, at + 0.27, z + 0.11], 0.006);
    }
  if (c.roof - c.belt < 0.75) model(shell, rounded(0.2, 0.05, 0.025, 0.02), plastic, 0, c.roof - 0.1, c.dash + 0.52);
}
function steeringWheel(shell, c) {
  // Apart from the merged interior, because it turns.
  const mount = new T.Group(), rim = new T.Group(), { plastic } = cabinTone;
  shell.add(mount);
  mount.add(rim);
  mount.position.set(-c.w * 0.5, c.belt + Math.max(0, (c.roof - c.belt - 0.4) * 0.5) + 0.045, c.wheelZ);
  mount.rotation.x = -0.45;
  model(rim, new T.TorusGeometry(0.175, 0.016, 8, 26), plastic, 0, 0, 0);
  model(rim, cube, plastic, 0, 0, 0, 0.35, 0.032, 0.025);
  model(rim, cube, plastic, 0, -0.09, 0, 0.04, 0.17, 0.025);
  model(rim, round, plastic, 0, 0, 0, 0.078, 0.052, 0.035);
  compact(rim);
  return rim;
}
const driverLooks = [
  { coat: 0x33506b, legs: 0x2b3340, hair: 0x3a2a1e, top: "shirt" },
  { coat: 0x6b3a32, legs: 0x35507a, hair: 0x4e3020, long: true, slim: true, top: "jacket" },
  { coat: 0x4a5a3c, legs: 0x3a3630, hair: 0x9a9590, top: "jacket" },
  { coat: 0x2b2f36, legs: 0x2b3340, hair: 0x1d1a18, beard: 0x1d1a18, top: "tee" },
  { coat: 0xb9b2a2, legs: 0x4f76a8, hair: 0x2a1c14, long: true, slim: true, top: "tee" },
];
function carDriver(shell, seat, look = 0) {
  // Sits and holds the wheel like the player. Hidden while the car is parked.
  const g = new T.Group(), rig = makeFigure(driverLooks[look % driverLooks.length], true);
  shell.add(g);
  g.add(rig.frame);
  sitPose(rig, seat);
  // Too small to see through the glass from further away.
  for (const skin of rig.skins) skin.addLevel(new T.Object3D(), 55);
  g.visible = false;
  return g;
}
function showDrivers() {
  const show = (car, on) => {
    if (car.userData.driver) car.userData.driver.visible = on;
    // New game, a restored backup and a purchase all change the saved build, never the car itself.
    if (car.userData.dressed !== buildOf(car)) dressCar(car, buildOf(car));
  };
  for (const car of parked) show(car, false);
  for (const t of traffic) show(t.car, true);
  for (const cop of cops) show(cop.car, cop.on);
  if (myCar) show(myCar, s.car);
  // In the player's own car the figure of the player sits at the wheel instead of the plain driver.
  for (const car of showDrivers.swapped) car.userData.driver.children[0].visible = true;
  showDrivers.swapped.length = 0;
  if (myCar && carSeat() && myCar.userData.driver) {
    myCar.userData.driver.children[0].visible = false;
    showDrivers.swapped.push(myCar);
    myCar.userData.rim.rotation.z = wheelTurn();
  }
}
showDrivers.swapped = [];
function wheelArch(shell, x, R, z, arch) {
  // Dark liner, so the wheel sits in a real hollow.
  const g = new T.CylinderGeometry(arch, arch, 0.3, 20, 1, true, 0, pi);
  const m = model(shell, g, carParts.dark, x, R, z);
  m.rotation.set(0, 0, pi / 2);
}
