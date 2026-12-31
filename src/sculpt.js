// People and horses. A body is a list of tapered capsules that melt together into
// one smooth skin (a distance field turned into a mesh with surface nets).
// Part: [colour, [x,y,z], [x,y,z], radius A, radius B, melt, flatten z, flatten x]
const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255].map((v) => v ** 2.2);
const sculptures = new Map();
let fleshMaterial;
// A colour with a fourth number is cloth: it gets folds, 1 for a jacket and less for thinner fabric.
const woven = (hex, folds = 0.7) => [...rgb(hex), folds];
function sculpt(key, cell, parts) {
  if (sculptures.has(key)) return sculptures.get(key);
  const P = parts().map(([tone, a, b, ra, rb, melt = 0.03, fz = 1, fx = 1]) => ({
    tone: typeof tone === "function" ? tone : ((c) => () => c)(rgb(tone)),
    ax: a[0] / fx, ay: a[1], az: a[2] / fz, dx: (b[0] - a[0]) / fx, dy: b[1] - a[1], dz: (b[2] - a[2]) / fz, ra, rb, melt, fz, fx, a, b,
  }));
  for (const p of P) p.len = p.dx * p.dx + p.dy * p.dy + p.dz * p.dz || 1e-9;
  const one = (p, x, y, z) => {
    const u = x / p.fx - p.ax, v = y - p.ay, w = z / p.fz - p.az;
    const t = Math.max(0, Math.min(1, (u * p.dx + v * p.dy + w * p.dz) / p.len));
    const dx = u - p.dx * t, dy = v - p.dy * t, dz = w - p.dz * t;
    return (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.ra - (p.rb - p.ra) * t) * Math.min(1, p.fx, p.fz);
  };
  const field = (x, y, z, list = P) => {
    let d = 9;
    for (const p of list) {
      const e = one(p, x, y, z), h = Math.max(0, p.melt - Math.abs(d - e));
      d = Math.min(d, e) - (p.melt ? (h * h) / p.melt / 4 : 0);
    }
    return d;
  };
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const p of P)
    for (const q of [p.a, p.b])
      for (let i = 0; i < 3; i++) {
        const r = Math.max(p.ra, p.rb) * [p.fx, 1, p.fz][i] + cell * 3;
        lo[i] = Math.min(lo[i], q[i] - r);
        hi[i] = Math.max(hi[i], q[i] + r);
      }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), sx = 1, sy = n[0], sz = n[0] * n[1];
  const f = new Float32Array(sz * n[2]), id = new Int32Array(sz * n[2]).fill(-1);
  // Work in blocks: far from the skin one value will do, near it only the closest parts count.
  const B = 6, far = B * cell * 0.9, m = n.map((v) => Math.ceil(v / B)), near = [];
  for (let c = 0; c < m[2]; c++) for (let b = 0; b < m[1]; b++) for (let a = 0; a < m[0]; a++) {
    const X = lo[0] + (a + 0.5) * B * cell, Y = lo[1] + (b + 0.5) * B * cell, Z = lo[2] + (c + 0.5) * B * cell;
    const d = field(X, Y, Z), skip = Math.abs(d) > far + cell * 2, list = skip ? P : P.filter((p) => one(p, X, Y, Z) < Math.max(d, 0) + far * 2 + p.melt + 0.05);
    near.push(list);
    for (let k = c * B; k < Math.min(n[2], c * B + B); k++) for (let j = b * B; j < Math.min(n[1], b * B + B); j++) for (let i = a * B; i < Math.min(n[0], a * B + B); i++)
      f[i + j * sy + k * sz] = skip ? d : field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, list);
  }
  const pos = [], nor = [], col = [], folds = [], index = [];
  const corners = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const q = i + j * sy + k * sz;
    let mask = 0;
    for (let c = 0; c < 8; c++) if (f[q + corners[c]] < 0) mask |= 1 << c;
    if (!mask || mask === 255) continue;
    let x = 0, y = 0, z = 0, hits = 0;
    for (const [a, b] of edges) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const va = f[q + corners[a]], t = va / (va - f[q + corners[b]]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      hits++;
    }
    const X = lo[0] + (i + x / hits) * cell, Y = lo[1] + (j + y / hits) * cell, Z = lo[2] + (k + z / hits) * cell, e = cell * 0.6;
    const list = near[Math.floor(i / B) + m[0] * (Math.floor(j / B) + m[1] * Math.floor(k / B))];
    const g = [field(X + e, Y, Z, list) - field(X - e, Y, Z, list), field(X, Y + e, Z, list) - field(X, Y - e, Z, list), field(X, Y, Z + e, list) - field(X, Y, Z - e, list)], L = Math.hypot(...g) || 1;
    id[q] = pos.length / 3;
    pos.push(X, Y, Z);
    nor.push(g[0] / L, g[1] / L, g[2] / L);
    // The nearest part gives the colour, with a narrow blend at the seams.
    let least = 9, sum = 0;
    const c = [0, 0, 0, 0], ds = list.map((p) => one(p, X, Y, Z));
    for (const d of ds) least = Math.min(least, d);
    ds.forEach((d, at) => {
      const w = Math.exp((least - d) * 700);
      if (w < 0.02) return;
      const t = list[at].tone(X, Y, Z);
      for (let h = 0; h < 4; h++) c[h] += (t[h] || 0) * w;
      sum += w;
    });
    col.push(c[0] / sum, c[1] / sum, c[2] / sum);
    folds.push(c[3] / sum);
  }
  const faces = [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const q = i + j * sy + k * sz, inn = f[q] < 0;
    for (const [d, u, v] of faces) {
      if (inn === f[q + d] < 0) continue;
      const a = id[q], b = id[q - u], c = id[q - u - v], e = id[q - v];
      inn ? index.push(a, b, c, a, c, e) : index.push(a, c, b, a, e, c);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setAttribute("folds", new T.Float32BufferAttribute(folds, 1));
  geo.setIndex(index);
  sculptures.set(key, geo);
  return geo;
}
// Creases gather at the elbows, knees, armpits and waist. They are only light, the body keeps its shape.
function foldCloth(sh) {
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float folds; varying float vFolds; varying vec3 vBody;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFolds=folds; vBody=position;");
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>
      varying float vFolds; varying vec3 vBody;
      float lump(vec3 p){
        vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        vec4 h=fract(sin(vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.)))*43758.5453),k=fract(sin(vec4(0.,1.,57.,58.)+113.+dot(i,vec3(1.,57.,113.)))*43758.5453);
        vec4 m=mix(h,k,f.z); vec2 n=mix(m.xz,m.yw,f.x); return mix(n.x,n.y,f.y);
      }
      float crease=0.,seam=0.;`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      float near=1.-smoothstep(9.,22.,length(vViewPosition));
      if(vFolds>.3 && near>0.){
        vec3 b=vBody; bool torso=b.y>.7;
        float bend=torso ? max(1.-smoothstep(.0,.13,abs(b.y-1.09)),smoothstep(.1,.17,abs(b.x))*(1.-smoothstep(.0,.16,abs(b.y-1.3))))
          : max(smoothstep(-.12,.0,b.y),max(1.-smoothstep(.0,.09,abs(b.y+.27)),1.-smoothstep(.0,.08,abs(b.y+.4))));
        b.y+=abs(b.x)*(torso?.55:.9)+b.z*.35;
        float a=lump(b*vec3(6.,21.,6.)+lump(b*8.)*1.3),c=lump(b*vec3(11.,38.,11.)+7.);
        crease=(pow(1.-abs(a*2.-1.),2.5)+.35*pow(1.-abs(c*2.-1.),2.))*(.22+.78*bend)*smoothstep(.3,.7,vFolds)*near;
        // The zip of a jacket.
        if(torso && vFolds>.9 && vBody.z>0. && vBody.y<1.44) seam=(1.-smoothstep(.004,.007,abs(vBody.x)))*near;
        diffuseColor.rgb*=(1.-.34*(1.-crease)*bend*near)*(1.+.1*crease)*(1.-.6*seam)*(.94+.12*lump(vBody*vec3(420.,420.,420.)));
      }`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      if(crease>0.){
        vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
        float d=dot(px,r1),height=crease*.0075*vFolds;
        normal=normalize(abs(d)*normal-sign(d)*(dFdx(height)*r1+dFdy(height)*r2));
      }`);
}
function flesh(parent, geo) {
  if (!fleshMaterial) {
    fleshMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.8 });
    fleshMaterial.onBeforeCompile = foldCloth;
  }
  const m = new T.Mesh(geo, fleshMaterial);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---- People ----
// look: coat, legs, tone, hair, beard, shoes and
//   top: "jacket" long sleeves, "tee" short sleeves, "tank" bare arms, "print" patterned short sleeves
//   shorts: true, glasses: true, long: true for long hair, slim: true for a narrower build
function cloth(look) {
  const base = woven(look.coat, look.top === undefined || look.top === "jacket" ? 1 : 0.7), skinTone = rgb(look.tone ?? 0xc98f6b);
  const petals = [[0.95, 0.75, 0.42, 0.7], [0.85, 0.22, 0.2, 0.7], [0.92, 0.9, 0.8, 0.7]];
  const fabric = look.top !== "print" ? () => base : (x, y, z) => {
    // Flowers scattered over the shirt.
    const u = Math.atan2(x, z) * 1.9, v = y * 9.5, i = Math.floor(u), j = Math.floor(v), h = Math.abs(sin(i * 12.9 + j * 78.2) * 43758.5) % 1;
    const r = Math.hypot(u - i - 0.5, v - j - 0.5), a = Math.atan2(v - j - 0.5, u - i - 0.5);
    return h > 0.35 && r < 0.3 + 0.13 * cos(a * 5 + h * 6) ? (r < 0.11 ? [0.9, 0.6, 0.1, 0.7] : petals[Math.floor(h * 29) % 3]) : base;
  };
  return { fabric, skinTone };
}
function bodyGeo(part, look) {
  const { coat, legs: trousers = 0x2b3340, tone = 0xc98f6b, hair = 0x4a3424, beard, shoes = 0xd8d3c8, top = "jacket", shorts, long, slim } = look;
  // Only what this part shows goes into the key, so that people share limbs.
  const key = [part, ...{
    torso: [coat, trousers, tone, top, slim], thigh: [trousers, shorts], shin: [trousers, tone, shoes, shorts],
    arm: [coat, tone, top], fore: [top === "jacket" && coat, tone], head: [tone, hair, beard, long],
  }[part]].join();
  const { fabric, skinTone } = cloth(look), S = slim ? 0.88 : 1;
  const jean = woven(trousers), leg = () => jean;
  if (part === "torso")
    return sculpt(key, 0.0185, () => {
      const chest = (x, y, z) => {
        // Neckline: round for shirts, deep with straps for a tank top.
        if (top === "tank" && (y > 1.44 || (y > 1.3 && Math.abs(x) > 0.135) || (y > 1.37 && Math.abs(x) < 0.07))) return skinTone;
        if ((y > 1.445 && Math.abs(x) < 0.074) || (top === "print" && z > 0 && Math.abs(x) < (y - 1.27) * 0.24)) return skinTone;
        return fabric(x, y, z);
      };
      return [
        [chest, [-0.085 * S, 1.31, 0.015], [0.085 * S, 1.31, 0.015], 0.125, 0.125, 0.05, 0.86],
        [chest, [-0.13 * S, 1.405, -0.01], [0.13 * S, 1.405, -0.01], 0.072, 0.072, 0.07],
        [chest, [0, 1.2, 0.005], [0, 1.08, 0.005], 0.15 * S, 0.142 * S, 0.06, 0.78],
        [chest, [-0.05, 1.0, 0], [0.05, 1.0, 0], 0.125, 0.125, 0.05, 0.86],
        // The hem hangs loose over the belt.
        [chest, [-0.052, 0.985, 0], [0.052, 0.985, 0], 0.137, 0.137, 0.012, 0.9],
        [chest, [-0.17 * S, 1.41, -0.01], [-0.19 * S, 1.39, -0.01], 0.07, 0.066, 0.03],
        [chest, [0.17 * S, 1.41, -0.01], [0.19 * S, 1.39, -0.01], 0.07, 0.066, 0.03],
        [tone, [0, 1.42, -0.012], [0, 1.57, 0.008], 0.066, 0.054, 0.035],
        [0x2b1d14, [-0.05, 0.955, 0], [0.05, 0.955, 0], 0.123, 0.123, 0, 0.87],
        [leg, [-0.055, 0.9, -0.005], [0.055, 0.9, -0.005], 0.118, 0.118, 0.02, 0.95],
      ];
    });
  if (part === "thigh")
    return sculpt(key, 0.0155, () => [
      [leg, [0, 0.01, -0.005], [0, -0.2, 0.004], 0.098, 0.086, 0.02],
      [leg, [0, -0.2, 0.004], [0, -0.42, 0.006], 0.086, shorts ? 0.078 : 0.066, 0.02],
    ]);
  if (part === "shin")
    return sculpt(key, 0.0145, () => {
      const calf = shorts ? tone : leg;
      return [
        [calf, [0, 0.01, 0.006], [0, -0.14, -0.012], 0.064, 0.064, 0.02],
        [calf, [0, -0.14, -0.012], [0, -0.385, 0], 0.064, shorts ? 0.038 : 0.057, 0.02],
        [shoes, [0, -0.435, -0.03], [0, -0.445, 0.13], 0.052, 0.043, 0.03],
        [0xf0ede4, [0, -0.482, -0.03], [0, -0.482, 0.135], 0.043, 0.04, 0.005, 1, 1.05],
      ];
    });
  if (part === "arm")
    return sculpt(key, 0.0135, () => {
      const sleeve = top === "tank" ? () => skinTone : top === "jacket" ? fabric : (x, y, z) => (y > -0.17 ? fabric(x, y, z) : skinTone);
      const loose = top === "jacket" ? 0.008 : 0;
      return [
        [sleeve, [0, 0.005, 0], [0, -0.13, 0], 0.062, 0.056 + loose, 0.02],
        [sleeve, [0, -0.13, 0], [0, -0.28, 0.004], 0.054 + loose, 0.042 + loose, 0.02],
        ...(top === "tee" || top === "print" ? [[fabric, [0, -0.1, 0], [0, -0.165, 0], 0.063, 0.068, 0.012]] : []),
      ];
    });
  if (part === "fore")
    return sculpt(key, 0.0115, () => {
      const cuff = top === "jacket" ? fabric : tone;
      return [
        [cuff, [0, 0.01, 0], [0, -0.09, 0.012], 0.045, 0.045, 0.02],
        [cuff, [0, -0.09, 0.012], [0, -0.215, 0.03], 0.044, top === "jacket" ? 0.037 : 0.028, 0.02],
        [tone, [0, -0.245, 0.036], [0, -0.285, 0.05], 0.036, 0.034, 0.025, 1, 0.68],
        [tone, [0, -0.3, 0.05], [0, -0.35, 0.072], 0.029, 0.02, 0.02, 1.1, 0.62],
        [tone, [0, -0.26, 0.062], [0, -0.305, 0.095], 0.014, 0.011, 0.015],
      ];
    });
  // Head, origin at its centre, face towards +z.
  return sculpt(key, 0.0092, () => {
    const lip = tone === 0 ? tone : rgb(tone).map((v, i) => v * [0.8, 0.52, 0.5][i]);
    const list = [
      [tone, [0, 0.035, -0.02], [0, 0.03, 0.005], 0.094, 0.092, 0.03, 1, 0.9],
      [tone, [0, -0.045, 0.03], [0, -0.075, 0.05], 0.066, 0.045, 0.05, 1, 0.95],
      [tone, [-0.034, -0.02, 0.062], [0.034, -0.02, 0.062], 0.034, 0.034, 0.03],
      [tone, [-0.034, 0.036, 0.074], [0.034, 0.036, 0.074], 0.019, 0.019, 0.025],
      [tone, [0, 0.022, 0.09], [0, -0.018, 0.112], 0.01, 0.015, 0.014],
      [tone, [-0.012, -0.022, 0.098], [0.012, -0.022, 0.098], 0.011, 0.011, 0.01],
      [() => lip, [-0.016, -0.05, 0.09], [0.016, -0.05, 0.09], 0.009, 0.009, 0.01],
      [() => lip, [-0.013, -0.06, 0.089], [0.013, -0.06, 0.089], 0.009, 0.009, 0.01],
      [tone, [0, -0.093, 0.076], [0, -0.093, 0.078], 0.021, 0.021, 0.03],
      [tone, [0, -0.06, -0.01], [0, -0.13, -0.012], 0.058, 0.055, 0.03],
    ];
    for (const f of [-1, 1])
      list.push(
        [tone, [f * 0.086, 0.012, -0.004], [f * 0.088, -0.02, 0.002], 0.017, 0.011, 0.008, 1, 0.6],
        // The ridge only. The hair of the brows is a separate part, because it moves.
        [tone, [f * 0.018, 0.043, 0.095], [f * 0.052, 0.045, 0.079], 0.0068, 0.0055, 0.004],
        [hair, [f * 0.07, 0.06, -0.01], [f * 0.075, 0.02, -0.01], 0.034, 0.018, 0.01, 1, 0.75],
      );
    list.push(
      [hair, [0, 0.065, -0.03], [0, 0.082, 0.03], 0.092, 0.066, 0.02, 1.05, 1.04],
      [hair, [0, 0.03, -0.06], [0, -0.03, -0.06], 0.077, 0.05, 0.02, 1, 1.06],
    );
    if (long)
      for (const f of [-1, 0, 1]) list.push([hair, [f * 0.06, 0.02, -0.05], [f * 0.075, -0.19, -0.05 + Math.abs(f) * 0.03], 0.052, 0.024, 0.03]);
    if (beard)
      for (const f of [-1, 1])
        list.push(
          [beard, [f * 0.06, -0.035, 0.03], [f * 0.03, -0.09, 0.074], 0.026, 0.028, 0.02],
          [beard, [0, -0.095, 0.084], [f * 0.02, -0.1, 0.07], 0.027, 0.025, 0.02],
          [beard, [f * 0.004, -0.036, 0.104], [f * 0.028, -0.046, 0.093], 0.0075, 0.007, 0.006],
        );
    return list;
  });
}
function addBrows(head, look) {
  return [-1, 1].map((f) => {
    const brow = model(head, round, look.hair ?? 0x4a3424, f * 0.035, 0.0435, 0.0935, 0.0195, 0.0042, 0.008);
    brow.rotation.y = f * 0.36;
    return brow;
  });
}
// Pass brows: false when addLids follows. It adds brows that move.
function headExtras(head, look, brows = true) {
  if (brows) addBrows(head, look);
  const lid = new T.Color(look.tone ?? 0xc98f6b).multiplyScalar(0.62).getHex();
  // Eyes, sunglasses and hats stay separate so that they keep sharp edges.
  for (const f of [-1, 1]) {
    // The skin is about 0.0985 deep here, so the eyes have to reach a little further.
    const eye = (color, y, z, w, h, d) => (model(head, round, color, f * 0.034, y, z, w, h, d).rotation.y = f * 0.28);
    eye(0xe4ded4, 0.0165, 0.0925, 0.0142, 0.0088, 0.0092);
    eye(0x2a1c14, 0.0166, 0.0985, 0.006, 0.0064, 0.0042);
    eye(lid, 0.0252, 0.0922, 0.0152, 0.0052, 0.0104);
    eye(0x2a1c14, 0.0222, 0.0934, 0.0146, 0.0019, 0.0099);
  }
  if (look.glasses) {
    for (const f of [-1, 1]) {
      model(head, round, 0x0c0e10, f * 0.034, 0.017, 0.103, 0.028, 0.02, 0.008);
      bone(head, 0x15181b, [f * 0.06, 0.024, 0.099], [f * 0.092, 0.018, -0.005], 0.0035);
    }
    bone(head, 0x15181b, [-0.012, 0.024, 0.111], [0.012, 0.024, 0.111], 0.0035);
  }
  if (look.cap) {
    model(head, round, look.cap, 0, 0.085, -0.012, 0.106, 0.078, 0.117);
    if (look.worn) model(head, trunk, look.cap, 0, 0.066, -0.01, 0.109, 0.035, 0.118);
    else {
      const brim = model(head, trunk, look.cap, 0, 0.074, look.back ? -0.12 : 0.105, 0.082, 0.009, 0.082);
      brim.rotation.x = look.back ? -0.12 : 0.12;
    }
  }
}

// ---- Horses ----
const horseCoats = {
  bay: { body: 0x7a4425, points: 0x17110e, mane: 0x120d0b, blaze: true },
  chestnut: { body: 0x96552c, points: 0x8a4a26, mane: 0xc08a56, blaze: true, socks: true },
  grey: { body: 0x8d8b88, points: 0x3a3837, mane: 0x45413f },
};
function horseModel(g, moving, coat = "bay") {
  const { body, points, mane, blaze, socks } = horseCoats[coat], main = rgb(body), low = rgb(points), white = [0.8, 0.77, 0.72];
  const hide = (x, y, z) => {
    // Lighter belly and flanks, dappled a little, with a white blaze on the face.
    if (blaze && z < -1.12 && Math.abs(x) < 0.03 + 0.012 * sin(z * 24) && y > 2.02 + (z + 1.2) * 0.95) return white;
    const k = 0.86 + 0.2 * noise(x * 5 + 40, y * 5 + z * 6 + 40) + (y < 1.05 ? 0.12 : 0) - (y > 1.45 ? 0.1 : 0);
    return main.map((v) => v * k);
  };
  const muzzle = (x, y, z) => (z < -1.585 ? low.map((v) => v * 1.6) : hide(x, y, z));
  const geo = sculpt("horse" + coat, 0.027, () => {
    const list = [
      [hide, [0, 1.2, -0.38], [0, 1.18, 0.12], 0.335, 0.35, 0.12, 1, 0.8],
      [hide, [0, 1.18, 0.12], [0, 1.24, 0.5], 0.35, 0.31, 0.12, 1, 0.8],
      [hide, [0, 1.13, -0.62], [0, 1.02, -0.6], 0.235, 0.19, 0.12, 1, 0.92],
      [hide, [0, 1.47, -0.48], [0, 1.46, -0.2], 0.1, 0.09, 0.12, 1, 0.7],
      [hide, [0, 1.42, 0.5], [0, 1.36, 0.72], 0.17, 0.17, 0.12],
      [hide, [0, 1.36, -0.62], [0, 1.72, -0.93], 0.25, 0.185, 0.12, 1, 0.58],
      [hide, [0, 1.72, -0.93], [0, 2.0, -1.13], 0.18, 0.13, 0.08, 1, 0.6],
      [hide, [0, 2.0, -1.17], [0, 1.88, -1.36], 0.115, 0.092, 0.06, 1, 0.82],
      [hide, [0, 1.9, -1.2], [0, 1.87, -1.24], 0.115, 0.1, 0.05, 1, 0.66],
      [muzzle, [0, 1.88, -1.36], [0, 1.72, -1.58], 0.085, 0.062, 0.04, 1, 0.84],
      [muzzle, [0, 1.71, -1.6], [0, 1.68, -1.62], 0.068, 0.058, 0.03],
      [muzzle, [0, 1.655, -1.56], [0, 1.68, -1.5], 0.04, 0.04, 0.03],
    ];
    for (const f of [-1, 1])
      list.push(
        [hide, [f * 0.13, 1.2, -0.52], [f * 0.17, 1.02, -0.6], 0.185, 0.13, 0.08, 1.1, 0.8],
        [hide, [f * 0.13, 1.28, 0.56], [f * 0.16, 1.04, 0.62], 0.235, 0.165, 0.09, 1.1, 0.8],
        [hide, [f * 0.058, 2.09, -1.1], [f * 0.075, 2.235, -1.13], 0.036, 0.012, 0.02, 0.6],
        [points, [f * 0.043, 1.725, -1.625], [f * 0.045, 1.715, -1.63], 0.014, 0.012, 0.004],
      );
    // Mane falls to one side; the forelock hangs between the ears.
    for (let i = 0; i < 9; i++) {
      const t = i / 8, y = 1.56 + t * 0.53, z = -0.62 - t * 0.5;
      list.push([mane, [0.03, y + 0.02, z + 0.05], [0.15 - t * 0.03 + 0.015 * sin(i * 2.3), y - 0.2 - 0.05 * sin(i * 1.7), z + 0.035], 0.05, 0.02, 0.02, 1, 0.75]);
    }
    list.push([mane, [0, 2.12, -1.13], [0.02, 1.98, -1.29], 0.034, 0.012, 0.015]);
    list.push([mane, [0, 1.42, 0.84], [0, 1.22, 1.02], 0.05, 0.075, 0.03], [mane, [0, 1.22, 1.02], [0, 0.62, 1.06], 0.078, 0.03, 0.04]);
    return list;
  });
  flesh(g, geo);
  const tack = sculpt("saddle", 0.017, () => [
    [0x7c2f22, [-0.02, 1.525, -0.22], [-0.02, 1.525, 0.26], 0.05, 0.05, 0.05, 1, 5.2],
    [0x4a2614, [0, 1.57, -0.16], [0, 1.555, 0.2], 0.07, 0.085, 0.05, 1, 2.1],
    [0x4a2614, [0, 1.6, -0.2], [0, 1.68, -0.23], 0.06, 0.035, 0.04],
    [0x4a2614, [-0.14, 1.62, 0.25], [0.14, 1.62, 0.25], 0.05, 0.05, 0.05],
    ...[-1, 1].flatMap((f) => [
      [0x7c2f22, [f * 0.2, 1.46, 0.02], [f * 0.29, 1.2, 0.02], 0.035, 0.03, 0.03, 7],
      [0x55301a, [f * 0.24, 1.46, -0.02], [f * 0.315, 1.05, -0.04], 0.03, 0.025, 0.03, 4.5],
    ]),
  ]);
  flesh(g, tack);
  const leather = new T.Group();
  g.add(leather);
  for (const f of [-1, 1]) {
    bone(leather, 0x2a170e, [f * 0.095, 1.98, -1.17], [f * 0.07, 1.76, -1.5], 0.009);
    bone(leather, 0x2a170e, [f * 0.085, 1.84, -1.4], [0, 1.95, -1.42], 0.009);
    bone(leather, 0x2a170e, [f * 0.066, 1.74, -1.52], [f * 0.2, 1.66, -0.62], 0.008);
    bone(leather, 0x2a170e, [f * 0.3, 1.1, -0.04], [f * 0.33, 0.86, -0.04], 0.012);
    bone(leather, 0x8f9498, [f * 0.29, 0.83, -0.04], [f * 0.37, 0.83, -0.04], 0.014);
    model(leather, round, 0x120c09, f * 0.078, 1.955, -1.245, 0.016, 0.019, 0.022);
  }
  compact(leather);
  for (const f of [-1, 1])
    for (const z of [-0.61, 0.61]) {
      const joint = new T.Group(), back = z > 0;
      g.add(joint);
      joint.position.set(f * 0.17, 1.08, z);
      const sock = socks && back ? white : low;
      const lower = (x, y) => (y < -0.62 ? sock : y < -0.3 ? low.map((v, i) => v + (main[i] - v) * Math.max(0, (y + 0.62) / 0.32)) : main);
      flesh(joint, sculpt("leg" + coat + back, 0.0165, () => back
        ? [
            [lower, [0, 0.02, -0.02], [0, -0.3, -0.05], 0.15, 0.1, 0.05, 1.1, 0.75],
            [lower, [0, -0.3, -0.05], [0, -0.5, 0.1], 0.09, 0.055, 0.04],
            [lower, [0, -0.5, 0.1], [0, -0.84, 0.05], 0.052, 0.04, 0.02],
            [lower, [0, -0.86, 0.045], [0, -0.93, -0.01], 0.05, 0.043, 0.02],
            [0x1c1613, [0, -0.985, -0.02], [0, -1.02, -0.035], 0.056, 0.067, 0.01],
          ]
        : [
            [lower, [0, 0.02, 0], [0, -0.42, 0], 0.115, 0.066, 0.04, 1.15, 0.85],
            [lower, [0, -0.45, -0.005], [0, -0.51, 0], 0.062, 0.052, 0.025],
            [lower, [0, -0.51, 0], [0, -0.83, 0.005], 0.046, 0.039, 0.02],
            [lower, [0, -0.86, 0.005], [0, -0.93, -0.035], 0.048, 0.043, 0.02],
            [0x1c1613, [0, -0.985, -0.045], [0, -1.02, -0.06], 0.056, 0.067, 0.01],
          ]));
      if (moving) legs.push([joint, Math.sign(f * z)]);
    }
}
