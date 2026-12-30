// Landscape: height map, textures, sky, terrain, roads, plants, water and final image.
// Textures and the two embedded coastal assets stay in one offline file.
const SUN = new T.Vector3(-0.74, 0.4, 0.54).normalize();
const windTime = { value: 0 },
  lodCentre = { value: new T.Vector2() },
  viewer = { value: new T.Vector3() };
const SEA = -0.55,
  CELL = 2,
  GW = 561,
  GH = 449,
  TREE_NEAR = 46;
const glsl = (v) => Number(v).toFixed(5);

// One fog for all materials: thicker near the ground and golden towards the sun.
T.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\nvarying vec3 vFogView;\n#endif";
T.ShaderChunk.fog_vertex =
  "#ifdef USE_FOG\nvFogView = mvPosition.xyz;\n#endif";
T.ShaderChunk.fog_pars_fragment =
  "#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogView;\n#endif";
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  vec3 fogDir=(vec4(vFogView,0.)*viewMatrix).xyz;float fogLen=length(fogDir);fogDir/=fogLen;
  float fogY=cameraPosition.y+fogDir.y*fogLen;
  float fogAmount=1.-exp(-pow(fogLen*fogDensity,1.5));
  fogAmount+=(1.-fogAmount)*(1.-exp(-fogLen*.008))*(1.-smoothstep(1.,9.,fogY))*.4;
  float fogSun=pow(max(dot(fogDir,vec3(${SUN.toArray().map(glsl)})),0.),5.);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+vec3(.62,.4,.15)*fogSun,clamp(fogAmount,0.,1.));
#endif`;

// ---- Noise and generated textures ----
let lookSeed = 9127;
function lrnd() {
  lookSeed = (lookSeed * 16807) % 2147483647;
  return lookSeed / 2147483647;
}
const lattice = Float32Array.from({ length: 65536 }, lrnd);
function noise(x, y, period = 256) {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  const a = ((i % period) + period) % period,
    b = ((j % period) + period) % period,
    c = (a + 1) % period,
    d = ((b + 1) % period) * 256,
    e = b * 256;
  const top = lattice[e + a] + (lattice[e + c] - lattice[e + a]) * u,
    low = lattice[d + a] + (lattice[d + c] - lattice[d + a]) * u;
  return top + (low - top) * v;
}
function fbm(x, y, octaves = 4, period = 256) {
  let sum = 0,
    amp = 0.5,
    total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y, period) * amp;
    total += amp;
    x *= 2;
    y *= 2;
    period = Math.min(256, period * 2);
    amp /= 2;
  }
  return sum / total;
}
const smooth = (a, b, x) => {
  x = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
function dataTexture(size, fn, repeat = true) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0, k = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      for (const value of fn(x / size, y / size))
        data[k++] = Math.max(0, Math.min(255, value * 255));
  const tex = new T.DataTexture(data, size, size);
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
function canvasTexture(w, h, paint) {
  const surface = document.createElement("canvas");
  surface.width = w;
  surface.height = h;
  paint(surface.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(surface);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Bake periodic height slopes once, so mipmaps filter fine relief in the distance.
// One sample gives brightness, roughness and both components of the surface slope.
function reliefTexture(size, pattern, strength) {
  const heights = new Float32Array(size * size);
  const map = dataTexture(size, (u, v) => {
    const [tone, height, rough] = pattern(u, v);
    const grit = noise(u * 256, v * 256) - 0.5;
    heights[(v * size) * size + u * size] = height + grit * 0.055;
    return [tone + grit * 0.085, rough - grit * 0.14, 0, 0];
  });
  const data = map.image.data;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        dx = heights[y * size + (x + 1) % size] - heights[y * size + (x + size - 1) % size],
        dy = heights[((y + 1) % size) * size + x] - heights[((y + size - 1) % size) * size + x];
      data[4 * i + 2] = 128 + 127 * T.MathUtils.clamp(dx * strength, -1, 1);
      data[4 * i + 3] = 128 + 127 * T.MathUtils.clamp(dy * strength, -1, 1);
    }
  return map;
}

// Surface detail is projected in world space, so stretched boxes keep even texture.
const surfaces = {};
function makeSurfaces() {
  const grain = (x, y, n) => fbm(x * n, y * n, 4, n);
  const patterns = {
    planks: [
      (u, v) => {
        const row = v * 8,
          f = row % 1,
          tone = lattice[Math.floor(row) * 31 + 7];
        const wood = fbm(u * 6 + tone * 20, v * 96 + 1.5 * grain(u, v, 4), 3, 6);
        const gap = smooth(0, 0.07, f) * smooth(1, 0.97, f);
        return [
          (0.72 + tone * 0.16 + wood * 0.2) * (0.35 + gap * 0.65),
          gap * (0.65 + f * 0.25 + wood * 0.2),
          0.94 - wood * 0.28,
        ];
      },
      0.62,
    ],
    plaster: [
      (u, v) => {
        const a = grain(u, v, 32),
          b = grain(u, v, 4);
        return [0.76 + a * 0.13 + b * 0.18, a * 0.55, 0.98 - a * 0.17];
      },
      0.4,
    ],
    brick: [
      (u, v) => {
        const row = Math.floor(v * 12),
          x = u * 6 + (row % 2) / 2,
          f = x % 1,
          g = (v * 12) % 1;
        const inside =
          smooth(0, 0.05, f) *
          smooth(1, 0.95, f) *
          smooth(0, 0.12, g) *
          smooth(1, 0.88, g);
        const tone = lattice[(Math.floor(x) % 6) + row * 256],
          grit = grain(u, v, 64);
        return [
          0.5 + inside * (0.12 + tone * 0.32) + grit * 0.12,
          inside * 0.7 + grit * 0.3,
          0.98 - inside * (0.08 + grit * 0.14),
        ];
      },
      0.55,
    ],
    metal: [
      (u, v) => {
        const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 24);
        const patina = grain(u, v, 8);
        return [0.76 + wave * 0.12 + patina * 0.12, wave, 0.58 - patina * 0.29];
      },
      0.4,
    ],
    tiles: [
      (u, v) => {
        const f = (v * 8) % 1,
          wave = Math.abs(Math.sin(u * Math.PI * 10));
        const tone = lattice[Math.floor(u * 10) + Math.floor(v * 8) * 256];
        return [
          (0.5 + tone * 0.25 + wave * 0.25) * (0.5 + 0.5 * smooth(0, 0.18, f)),
          wave * 0.6 + (1 - f) * 0.4,
          0.86 - tone * 0.21,
        ];
      },
      0.42,
    ],
    concrete: [
      (u, v) => {
        const a = grain(u, v, 64),
          b = grain(u, v, 4);
        return [0.62 + a * 0.25 + b * 0.22, a * 0.55, 0.98 - a * 0.23];
      },
      0.3,
    ],
    stone: [
      (u, v) => {
        const a = grain(u, v, 8),
          b = grain(u, v, 64);
        return [0.45 + a * 0.5 + b * 0.15, a + b * 0.32, 0.96 - b * 0.22];
      },
      0.55,
    ],
  };
  for (const [name, [fn, scale]] of Object.entries(patterns)) {
    const map = reliefTexture(256, fn, 2.8 * scale);
    const m = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      metalness: name === "metal" ? 0.25 : 0,
    });
    m.name = name;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.surfaceMap = { value: map };
      sh.uniforms.wetness = wetness;
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vSurfP,vSurfN;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec4 sp=vec4(transformed,1.);vec3 sn=objectNormal;
          #ifdef USE_INSTANCING
          sp=instanceMatrix*sp;mat3 si=mat3(instanceMatrix);sn=si*(sn/vec3(dot(si[0],si[0]),dot(si[1],si[1]),dot(si[2],si[2])));
          #endif
          vSurfP=(modelMatrix*sp).xyz;vSurfN=mat3(modelMatrix)*sn;`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform sampler2D surfaceMap;uniform float wetness;varying vec3 vSurfP,vSurfN;",
        )
        .replace(
          "#include <map_fragment>",
          `vec3 sa=abs(vSurfN);bool sx=sa.x>sa.z&&sa.x>sa.y,sy=sa.y>=sa.x&&sa.y>sa.z*1.4;
          vec2 suv=(sx?vSurfP.zy:sy?vSurfP.xz:vSurfP.xy)*${glsl(scale)};
          vec4 sd=texture2D(surfaceMap,suv);
          float damp=wetness*mix(.24,1.,max(0.,normalize(vSurfN).y));
          diffuseColor.rgb*=sd.r*(1.-.24*damp);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=mix(sd.g,.22,damp);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `vec2 slope=sd.ba*2.-1.;
          vec3 grad=sx?vec3(0.,slope.yx):sy?vec3(slope.x,0.,slope.y):vec3(slope,0.);
          grad=mat3(viewMatrix)*grad;
          normal=normalize(normal-(grad-normal*dot(normal,grad)));`,
        );
    };
    m.customProgramCacheKey = () => "surface" + name;
    surfaces[name] = m;
  }
}

// ---- Height map and distance fields ----
let heights, roadGap, shoreGap, forest;
const smoothRoads = roads.map((road) => {
  // Round the corners a little so the asphalt has no sharp kinks.
  const out = [road[0]];
  for (let i = 1; i < road.length - 1; i++) {
    const [x, z] = road[i];
    const cut = ([a, b]) => {
      const L = Math.hypot(a - x, b - z),
        t = Math.min(9, L * 0.35) / L;
      return [x + (a - x) * t, z + (b - z) * t];
    };
    const p = cut(road[i - 1]),
      q = cut(road[i + 1]);
    for (let j = 0; j <= 6; j++) {
      const t = j / 6,
        u = 1 - t;
      out.push([
        u * u * p[0] + 2 * u * t * x + t * t * q[0],
        u * u * p[1] + 2 * u * t * z + t * t * q[1],
      ]);
    }
  }
  out.push(road.at(-1));
  return out;
});
function distanceTo(lines, limit) {
  // Exact distance near the line; the plain limit everywhere else is enough.
  const field = new Float32Array(GW * GH).fill(limit);
  for (const points of lines)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [a, b] = points[i],
        dx = a - x,
        dz = b - z,
        q = dx * dx + dz * dz || 1;
      const i0 = Math.max(0, Math.floor((Math.min(x, a) - limit) / CELL)),
        i1 = Math.min(GW - 1, Math.ceil((Math.max(x, a) + limit) / CELL)),
        j0 = Math.max(0, Math.floor((Math.min(z, b) - limit) / CELL)),
        j1 = Math.min(GH - 1, Math.ceil((Math.max(z, b) + limit) / CELL));
      for (let j = j0; j <= j1; j++)
        for (let k = i0; k <= i1; k++) {
          const px = k * CELL - x,
            pz = j * CELL - z,
            t = Math.max(0, Math.min(1, (px * dx + pz * dz) / q)),
            d = Math.hypot(px - dx * t, pz - dz * t),
            n = j * GW + k;
          if (d < field[n]) field[n] = d;
        }
    }
  return field;
}
function sample(field, x, z) {
  const u = Math.max(0, Math.min(GW - 1.001, x / CELL)),
    v = Math.max(0, Math.min(GH - 1.001, z / CELL)),
    i = Math.floor(u),
    j = Math.floor(v),
    n = j * GW + i,
    a = u - i,
    b = v - j;
  return (
    (field[n] * (1 - a) + field[n + 1] * a) * (1 - b) +
    (field[n + GW] * (1 - a) + field[n + GW + 1] * a) * b
  );
}
const ground = (x, z) => (heights ? sample(heights, x, z) : 0);
const offRoad = (x, z) => (roadGap ? sample(roadGap, x, z) : 0);
// The raised roadbed includes a grass verge where it crosses the coast.
const roadBed = 5;
function dryGround(x, z) {
  return inside(x, z) || (roadGap && offRoad(x, z) <= roadBed && ground(x, z) > SEA);
}
function makeHeights() {
  roadGap = distanceTo(smoothRoads, 40);
  shoreGap = distanceTo([[...coast, coast[0]]], 70);
  heights = new Float32Array(GW * GH);
  forest = new Float32Array(GW * GH);
  for (let j = 0, n = 0; j < GH; j++)
    for (let i = 0; i < GW; i++, n++) {
      const x = i * CELL,
        z = j * CELL;
      if (!inside(x, z)) shoreGap[n] *= -1;
      const c = shoreGap[n],
        r = roadGap[n];
      let near = 1e9;
      for (const [a, b] of places)
        near = Math.min(near, Math.hypot(a - x, b - z));
      for (const [a, b, extra] of flatSpots)
        near = Math.min(near, Math.hypot(a - x, b - z) + 8 - extra * 1.5);
      const flat = smooth(44, 100, near);
      // The hill of crosses keeps its hill, only the trees give way.
      near = Math.min(near, Math.hypot(landmarks[4].at[0] - x, landmarks[4].at[1] - z) + 8);
      let h = c < 0 ? Math.max(-4, SEA + c * 0.12) : Math.min(0, SEA + c * 0.1);
      const hill = Math.max(0, fbm(x / 130 + 3, z / 130 + 8, 3) - 0.36) * 27;
      h += hill * smooth(12, 70, c) * flat;
      h +=
        (noise(x / 9, z / 9) - 0.5) *
        0.5 *
        flat *
        smooth(8, 20, r) *
        smooth(4, 14, c);
      heights[n] = Math.max(h, 0) + (h - Math.max(h, 0)) * smooth(roadBed, 11, r);
      forest[n] =
        smooth(0.47, 0.56, fbm(x / 74 + 40, z / 74 + 11, 4)) *
        smooth(6, 20, c) *
        smooth(17, 42, near);
    }
}

// ---- Sky ----
function makeSky() {
  const cube = new T.WebGLCubeRenderTarget(lite ? 128 : 512, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const panorama = skyPanorama();
  const world = new T.Scene(),
    gain = { value: 0.62 };
  world.add(
    new T.Mesh(
      new T.SphereGeometry(10, 32, 20),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { sun: { value: SUN }, gain, clouds: { value: panorama } },
        vertexShader:
          "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 dir;uniform vec3 sun;uniform float gain;
        uniform sampler2D clouds;
        void main(){
          vec3 d=normalize(dir);float y=max(d.y,0.);float mu=max(dot(d,sun),0.);
          // Match the photographed sun (304.5,59.5) to the directional light.
          vec3 ray=normalize(vec3(d.x,y*2.558214,d.z));
          float u=.59472656+(atan(ray.z,ray.x)-atan(sun.z,sun.x))*.15915494;
          float v=acos(clamp(ray.y,0.,1.))*.63661977;
          vec3 radiance=(exp2(texture2D(clouds,vec2(u,v)).rgb*8.)-1.)/16.;
          vec3 sky=mix(vec3(.62,.6,.58),vec3(.13,.27,.5),pow(y,.45));
          sky=mix(sky,radiance*vec3(1.13,1.04,.94),.84);
          sky+=vec3(.75,.42,.14)*pow(mu,5.)*(1.-y)+vec3(4.,2.7,1.3)*pow(mu,420.);
          vec3 haze=vec3(.5,.5,.49)+vec3(.62,.4,.15)*pow(mu,5.);
          sky=mix(haze,sky,smoothstep(-.01,.17,d.y));
          if(d.y<0.)sky=mix(haze,vec3(.1,.11,.07),smoothstep(0.,.35,-d.y));
          gl_FragColor=vec4(sky*gain,1.);
        }`,
      }),
    ),
  );
  // Light from the sky is dimmer than the visible sky, which keeps contrast.
  const eye = new T.CubeCamera(0.1, 30, cube);
  eye.update(renderer, world);
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromCubemap(cube.texture).texture;
  pmrem.dispose();
  gain.value = 1;
  eye.update(renderer, world);
  panorama.dispose();
  scene.background = cube.texture;
  scene.fog = new T.FogExp2(0xffffff, 0.0042);
  scene.fog.color.setRGB(0.5, 0.5, 0.49);
  const sun = new T.DirectionalLight(0xffd9a0, 4.6);
  scene.add(sun, sun.target);
  scene.userData.sun = sun;
}

// ---- Terrain ----
const chunks = [];
let tintMap, heightMap, grainMap;
function makeTerrain() {
  const tint = new Uint8Array(GW * GH * 4);
  const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let j = 0, n = 0; j < GH; j++)
    for (let i = 0; i < GW; i++, n++) {
      const x = i * CELL,
        z = j * CELL,
        c = shoreGap[n],
        r = roadGap[n];
      const dry = smooth(0.38, 0.62, fbm(x / 34 + 90, z / 34, 4));
      let col = mix3([0.2, 0.26, 0.075], [0.4, 0.34, 0.13], dry);
      col = mix3(col, [0.105, 0.105, 0.045], forest[n] * 0.86);
      col = mix3([0.56, 0.47, 0.32], col, smooth(3, 9, c + dry * 3));
      col = mix3([0.27, 0.24, 0.18], col, smooth(3.6, 5.2, r + dry * 0.8));
      let grass =
        smooth(5, 10, c) * smooth(3.9, 5.2, r) * (1 - forest[n] * 0.55);
      for (const [a, b, w, d] of obstacles)
        if (Math.abs(a - x) < w + 2 && Math.abs(b - z) < d + 2) grass = 0;
      if (paved(x, z) || (Math.abs(x-dealer[0]) < 3.5 && Math.abs(z-dealer[1]+3) < 2.5)) {
        grass = 0;
        col = [0.23, 0.22, 0.2];
      }
      for (let k = 0; k < 3; k++) tint[n * 4 + k] = Math.sqrt(col[k]) * 255;
      tint[n * 4 + 3] = grass * 255;
    }
  tintMap = new T.DataTexture(tint, GW, GH);
  tintMap.magFilter = tintMap.minFilter = T.LinearFilter;
  tintMap.needsUpdate = true;
  heightMap = new T.DataTexture(heights, GW, GH, T.RedFormat, T.FloatType);
  heightMap.needsUpdate = true;
  grainMap = dataTexture(512, (u, v) => [
    fbm(u * 16, v * 16, 5, 16),
    fbm(u * 8 + 3, v * 8, 4, 8),
    fbm(u * 128, v * 128, 2, 128),
    1,
  ]);
  const soilMap = reliefTexture(512, (u, v) => {
    const i = 4 * (v * 512 * 512 + u * 512),
      grain = grainMap.image.data[i + 2] / 255,
      stone = smooth(0.61, 0.82, grain);
    return [grain + stone * 0.12, grain + stone * 0.38, 0.98 - stone * 0.3];
  }, 0.85);
  const material = new T.MeshStandardMaterial();
  material.onBeforeCompile = (sh) => {
    sh.uniforms.tintMap = { value: tintMap };
    sh.uniforms.grainMap = { value: grainMap };
    sh.uniforms.soilMap = { value: soilMap };
    sh.uniforms.wetness = wetness;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLand;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLand=position;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D tintMap,grainMap,soilMap;uniform float wetness;varying vec3 vLand;",
      )
      .replace(
        "#include <map_fragment>",
        `vec4 land=texture2D(tintMap,(vLand.xz/${glsl(CELL)}+.5)/vec2(${glsl(GW)},${glsl(GH)}));
        float g1=texture2D(grainMap,vLand.xz*.21).r,g2=texture2D(grainMap,vLand.xz*.031).g;
        vec4 soil=texture2D(soilMap,vLand.xz*.83);
        float tide=1.-smoothstep(-.55,-.23,vLand.y+.15*(g1-.5));
        float damp=max(tide,wetness*(1.-.6*land.a)*(1.-.48*smoothstep(.28,.72,g1)));
        diffuseColor.rgb=land.rgb*land.rgb*(.35+g1*.75+soil.r*.55)*(.55+g2*.9);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.56,.58),damp);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=mix(soil.g,.19,damp);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec2 grad=(soil.ba*2.-1.)*(1.-.7*damp);
        normal=normalize(normal-mat3(viewMatrix)*vec3(grad.x,0.,grad.y));`,
      );
  };
  const height = (i, j) =>
    heights[
      Math.max(0, Math.min(GH - 1, j)) * GW + Math.max(0, Math.min(GW - 1, i))
    ];
  function patch(ci, cj, step) {
    const n = 28 / step,
      side = n + 3,
      pos = [],
      nor = [],
      idx = [];
    for (let j = -1; j <= n + 1; j++)
      for (let i = -1; i <= n + 1; i++) {
        const a = ci + Math.max(0, Math.min(n, i)) * step,
          b = cj + Math.max(0, Math.min(n, j)) * step;
        const edge = i < 0 || j < 0 || i > n || j > n,
          r = roadGap[Math.min(GH - 1, b) * GW + Math.min(GW - 1, a)];
        // Sink the ground under roads and hide seams between detail levels.
        const sink =
          step === 1
            ? 0.22 * (1 - smooth(2.2, 4.4, r))
            : 0.9 * (1 - smooth(7, 18, r));
        pos.push(
          a * CELL,
          height(a, b) - sink - (edge ? (step === 1 ? 0.6 : 2) : 0),
          b * CELL,
        );
        const v = new T.Vector3(
          height(a - 1, b) - height(a + 1, b),
          4,
          height(a, b - 1) - height(a, b + 1),
        ).normalize();
        nor.push(v.x, v.y, v.z);
      }
    for (let j = 0; j < side - 1; j++)
      for (let i = 0; i < side - 1; i++) {
        const k = j * side + i;
        idx.push(k, k + side, k + 1, k + 1, k + side, k + side + 1);
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    const obj = new T.Mesh(geo, material);
    obj.receiveShadow = true;
    scene.add(obj);
    return obj;
  }
  for (let cj = 0; cj < GH - 1; cj += 28)
    for (let ci = 0; ci < GW - 1; ci += 28) {
      let top = -9;
      for (let j = 0; j <= 28; j += 2)
        for (let i = 0; i <= 28; i += 2)
          top = Math.max(top, height(ci + i, cj + j));
      if (top < -3.5) continue;
      chunks.push({
        x: (ci + 14) * CELL,
        z: (cj + 14) * CELL,
        fine: patch(ci, cj, 1),
        coarse: patch(ci, cj, 4),
      });
    }
}
// Reproject the last mirrored view between captures so camera motion stays smooth.
let reflectSea;
function makeSeaReflection(sea, uniforms) {
  const mirror = new T.PerspectiveCamera(),
    forward = new T.Vector3(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    corner = new T.Vector4(),
    level = sea.position.y;
  let target, sky, last = -Infinity;
  return () => {
    const eye = camera.position,
      coastDistance = sample(shoreGap, eye.x, eye.z);
    uniforms.seaStrength.value = lite || !prefs.reflections || eye.y <= level + 0.1
      ? 0 : 1 - smooth(38, 65, coastDistance);
    if (!uniforms.seaStrength.value) {
      last = -Infinity;
      return;
    }
    const now = performance.now();
    if (now - last < 1000 / 24) return;
    const { width, height } = renderer.domElement,
      scale = Math.min(0.5, 640 / width, 512 / height),
      w = Math.max(1, Math.round(width * scale)),
      h = Math.max(1, Math.round(height * scale));
    if (!target) {
      target = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType });
      uniforms.seaImage.value = target.texture;
    }
    target.setSize(w, h);
    mirror.position.copy(eye);
    mirror.position.y = 2 * level - eye.y;
    camera.getWorldDirection(forward);
    forward.y *= -1;
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mirror.up.y *= -1;
    mirror.lookAt(forward.add(mirror.position));
    mirror.updateMatrixWorld();
    // Leave room for wave displacement around the viewport edges.
    const projection = mirror.projectionMatrix.copy(camera.projectionMatrix),
      p = projection.elements;
    p[0] *= 0.9;
    p[5] *= 0.9;
    mirror.projectionMatrixInverse.copy(projection).invert();
    uniforms.seaProjection.value.multiplyMatrices(projection, mirror.matrixWorldInverse);

    // Oblique near plane at the waterline cuts away the seabed and submerged hulls.
    plane.normal.set(0, 1, 0);
    plane.constant = -level;
    plane.applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1)
      .applyMatrix4(mirror.projectionMatrixInverse);
    const span = clip.dot(corner);
    if (span <= 0.001) {
      uniforms.seaStrength.value = 0;
      return;
    }
    clip.multiplyScalar(2 / span);
    p[2] = clip.x;
    p[6] = clip.y;
    p[10] = clip.z + 1;
    p[14] = clip.w;
    mirror.projectionMatrixInverse.copy(projection).invert();

    // Keep the atmosphere centred on this eye. Reuse the main view's shadows.
    sky ??= scene.children.find((m) => m.material?.uniforms?.clouds);
    const previous = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate;
    try {
      sea.visible = false;
      sky?.position.copy(mirror.position);
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      last = now;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      sky?.position.copy(eye);
      sea.visible = true;
    }
  };
}
function makeWater() {
  const ripples = dataTexture(256, (u, v) => {
    const e = 1 / 256,
      h = (a, b) => fbm(a * 8 + 1, b * 8 + 1, 5, 8);
    return [
      0.5 + (h(u, v) - h(u + e, v)) * 5,
      0.5 + (h(u, v) - h(u, v + e)) * 5,
      1,
      1,
    ];
  });
  const material = new T.MeshStandardMaterial({
    color: 0x16343a,
    roughness: 0.13,
    metalness: 0.1,
    envMapIntensity: 1.1,
  });
  const reflection = {
    seaImage: { value: null },
    seaProjection: { value: new T.Matrix4() },
    seaStrength: { value: 0 },
  };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, reflection);
    sh.uniforms.ripples = { value: ripples };
    sh.uniforms.time = windTime;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSea; varying vec4 seaUV; uniform mat4 seaProjection;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 surface=modelMatrix*vec4(position,1.);
        vSea=surface.xz;
        seaUV=seaProjection*surface;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D ripples,seaImage;
        uniform float time,seaStrength;
        varying vec2 vSea;
        varying vec4 seaUV;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec2 w=texture2D(ripples,vSea*.043+time*vec2(.011,.007)).xy+texture2D(ripples,vSea*.13-time*vec2(.013,.02)).xy-1.;
        normal=normalize(normal+(viewMatrix*vec4(w.x,0.,w.y,0.)).xyz*.55);`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        if(seaStrength>0. && seaUV.w>0.){
          vec2 uv=seaUV.xy/seaUV.w*.5+.5;
          uv+=w*vec2(.024,.043);
          vec2 edge=min(uv,1.-uv);
          float blend=seaStrength*smoothstep(0.,.04,min(edge.x,edge.y));
          float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float fresnel=.055+.86*pow(1.-facing,5.);
          reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,
            texture2D(seaImage,uv).rgb*fresnel,blend);
        }`,
      );
  };
  const sea = new T.Mesh(new T.PlaneGeometry(3000, 3000), material);
  sea.rotation.x = -pi / 2;
  sea.position.set(550, SEA + 0.03, 450);
  sea.receiveShadow = true;
  scene.add(sea);
  reflectSea = makeSeaReflection(sea, reflection);
}

// ---- Roads that follow the hills ----
function ribbon(points, half, lift, material, tag = 0) {
  const pos = [],
    uv = [],
    idx = [];
  let along = 0;
  const line = [];
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      [a, b] = points[i],
      L = Math.hypot(a - x, b - z),
      n = Math.max(1, Math.ceil(L / 3));
    for (let j = i === 1 ? 0 : 1; j <= n; j++)
      line.push([x + ((a - x) * j) / n, z + ((b - z) * j) / n]);
  }
  line.forEach(([x, z], i) => {
    const p = line[Math.max(0, i - 1)],
      q = line[Math.min(line.length - 1, i + 1)],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      nx = -(q[1] - p[1]) / L,
      nz = (q[0] - p[0]) / L;
    if (i) along += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
    for (let k = -2; k <= 2; k++) {
      const a = x + (nx * half * k) / 2,
        b = z + (nz * half * k) / 2;
      // A slight crown lets rain run off, like on a real road.
      pos.push(a, ground(a, b) + lift + tag * 0.004 - k * k * 0.008, b);
      uv.push(k / 4 + 0.5, along / (half * 2));
    }
    if (i)
      for (let k = 0; k < 4; k++) {
        const v = i * 5 + k;
        idx.push(v - 5, v - 4, v, v, v - 4, v + 1);
      }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (geo.attributes.normal.getY(2) < 0) {
    geo.setIndex(idx.reverse());
    geo.computeVertexNormals();
  }
  const obj = new T.Mesh(geo, material);
  obj.receiveShadow = true;
  scene.add(obj);
  return obj;
}
function makeAsphalt() {
  const cracks = canvasTexture(512, 512, (g) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 512, 512);
    g.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      let x = lrnd() * 512,
        y = lrnd() * 512;
      g.strokeStyle = `rgba(0,0,0,${0.12 + lrnd() * 0.22})`;
      g.lineWidth = 0.8 + lrnd() * 1.8;
      g.beginPath();
      g.moveTo(x, y);
      for (let j = 0; j < 12; j++)
        g.lineTo((x += (lrnd() - 0.5) * 34), (y += lrnd() * 26 - 6));
      g.stroke();
    }
    for (let i = 0; i < 2; i++) {
      g.fillStyle = "rgba(0,0,0,.13)";
      g.fillRect(lrnd() * 400, lrnd() * 400, 40 + lrnd() * 70, 50 + lrnd() * 90);
    }
  });
  cracks.wrapS = cracks.wrapT = T.RepeatWrapping;
  const material = new T.MeshStandardMaterial({
    color: 0x63656a,
    roughness: 0.82,
    map: cracks,
  });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.grainMap = { value: grainMap };
    sh.uniforms.wetness = wetness;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLand;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLand=(modelMatrix*vec4(position,1.)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D grainMap;uniform float wetness;varying vec3 vLand;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float a1=texture2D(grainMap,vLand.xz*.9).b,a2=texture2D(grainMap,vLand.xz*.05).g;
        float lane=.5+.25*(smoothstep(.02,.09,abs(abs(vMapUv.x-.5)-.13))+smoothstep(.02,.09,abs(abs(vMapUv.x-.5)-.36)));
        diffuseColor.rgb*=(.5+a1*.75)*(.62+a2*.6)*mix(1.,lane,.5);
        float pool=wetness*smoothstep(.44,.62,a2+.09*(a1-.5));
        diffuseColor.rgb*=1.-wetness*.31-pool*.28;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor-=smoothstep(.52,.72,a2)*.34;
        roughnessFactor=mix(roughnessFactor,.41,wetness);
        roughnessFactor=mix(roughnessFactor,.095,pool);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
        outgoingLight=mix(outgoingLight,fogColor,pool*.48*grazing*grazing);
        #include <opaque_fragment>`,
      );
  };
  return material;
}
let asphalt;
function makeRoads() {
  asphalt = makeAsphalt();
  smoothRoads.forEach((road, i) => ribbon(road, 3.3, 0.07, asphalt, i));
  const paint = new T.MeshStandardMaterial({
    color: 0xe4e2d8,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  // White centre line, longer dashes on straights, as in the reference photo.
  const dash = [],
    index = [];
  smoothRoads.forEach((road, r) => {
    let left = 3;
    for (let i = 1; i < road.length; i++) {
      const [x, z] = road[i - 1],
        [a, b] = road[i],
        L = Math.hypot(a - x, b - z),
        dx = (a - x) / L,
        dz = (b - z) / L;
      for (; left < L - 1; left += 7.5) {
        const cx = x + dx * left,
          cz = z + dz * left;
        if (
          smoothRoads.some(
            (other, o) =>
              o !== r &&
              other.some(([u, v]) => Math.hypot(u - cx, v - cz) < 8),
          )
        )
          continue;
        for (let t = 0; t <= 3; t++)
          for (const side of [-0.075, 0.075]) {
            const u = cx + dx * t * 1.1 - dz * side,
              v = cz + dz * t * 1.1 + dx * side;
            dash.push(u, ground(u, v) + 0.085 + r * 0.004, v);
            if (t && side > 0) {
              const k = dash.length / 3 - 4;
              index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
            }
          }
      }
      left -= L;
      if (left < 0) left = 0;
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(dash, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  if (geo.attributes.normal.getY(0) < 0) {
    geo.setIndex(index.reverse());
    geo.computeVertexNormals();
  }
  const lines = new T.Mesh(geo, paint);
  lines.receiveShadow = true;
  scene.add(lines);
  // Dry stone walls and reflector posts beside the road.
  const stone = new T.IcosahedronGeometry(0.5, 1);
  smoothRoads.forEach((road, r) => {
    let run = 0;
    for (let i = 1; i < road.length; i++) {
      const [x, z] = road[i - 1],
        [a, b] = road[i],
        L = Math.hypot(a - x, b - z),
        dx = (a - x) / L,
        dz = (b - z) / L;
      for (let t = 0; t < L; t += 0.62, run += 0.62) {
        for (const side of [-1, 1]) {
          const wall = noise(run / 46 + side * 9 + r * 21, 3.5);
          const off = side * (6.3 + noise(run / 14, r + side * 3) * 0.8),
            u = x + dx * t - dz * off,
            v = z + dz * t + dx * off;
          if (
            wall < 0.63 ||
            offRoad(u, v) < 5.4 ||
            sample(shoreGap, u, v) < 8 ||
            Math.hypot(u - jailhouse[0], v - jailhouse[1]) < 44 ||
            obstacles.some(([p, q, w, d]) => Math.abs(p - u) < w + 1 && Math.abs(q - v) < d + 1) ||
            places.some(([p, q]) => Math.hypot(p - u, q - v) < 44)
          )
            continue;
          for (let k = 0; k < 2; k++) {
            const w = 0.55 + lrnd() * 0.4,
              g = 0.55 + lrnd() * 0.32;
            fixed(
              stone,
              new T.Color(g, g * 0.98, g * 0.9),
              u + (lrnd() - 0.5) * 0.2,
              0.2 + k * 0.42,
              v + (lrnd() - 0.5) * 0.2,
              w,
              0.55,
              w * 0.8,
              lrnd() * 6,
              surfaces.stone,
            );
          }
        }
      }
      for (let t = 12; t < L; t += 45)
        for (const side of [-4.1, 4.1]) {
          const u = x + dx * t - dz * side,
            v = z + dz * t + dx * side;
          if (offRoad(u, v) < 3.9) continue;
          block(0xe9e7de, u, 0.45, v, 0.11, 0.9, 0.11);
          block(0x23262b, u, 0.74, v, 0.12, 0.16, 0.12);
        }
    }
  });
  for (let i = 0; i < 1500; i++) {
    const x = lrnd() * 1100,
      z = lrnd() * 890,
      w = 0.4 + lrnd() ** 3 * 2.6;
    if (
      sample(shoreGap, x, z) < -3 ||
      offRoad(x, z) < 6 ||
      paved(x, z) ||
      obstacles.some(([p, q, e, f]) => Math.abs(p - x) < e + w && Math.abs(q - z) < f + w) ||
      places.some(([p, q]) => Math.hypot(p - x, q - z) < 30)
    )
      continue;
    const g = 0.45 + lrnd() * 0.3;
    fixed(
      stone,
      new T.Color(g, g * 0.97, g * 0.9),
      x,
      w * 0.12,
      z,
      w,
      w * 0.7,
      w * 0.85,
      lrnd() * 6,
      surfaces.stone,
    );
  }
}

// ---- Trees: full models near the player, baked pictures farther away ----
function leafAtlas() {
  // Four plant pictures in a 2 by 2 grid: pine, spruce, birch, juniper.
  return canvasTexture(1024, 1024, (g) => {
    const tone = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
    const cell = (x, y, fn) => {
      g.save();
      g.beginPath();
      g.rect(x * 512, y * 512, 512, 512);
      g.clip();
      g.translate(x * 512 + 256, y * 512 + 256);
      fn();
      g.restore();
    };
    cell(0, 0, () => {
      for (let k = 0; k < 46; k++) {
        const a = lrnd() * 6.28,
          r = Math.sqrt(lrnd()) * 165,
          x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        for (let i = 0; i < 44; i++) {
          const b = lrnd() * 6.28,
            L = 32 + lrnd() * 42;
          g.strokeStyle = tone(82 + lrnd() * 22, 34, 15 + lrnd() * 21);
          g.lineWidth = 2.2;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(b) * L, y + Math.sin(b) * L * 0.8);
          g.stroke();
        }
      }
    });
    cell(1, 0, () => {
      // A drooping bough, stem at the bottom of the picture.
      for (let k = 0; k < 24; k++) {
        const y = 240 - k * 19,
          w = (1 - k / 25) * 225 + 14;
        for (const side of [-1, 1])
          for (let i = 0; i < 48; i++) {
            const t = lrnd(),
              x = side * t * w,
              yy = y - t * w * 0.42;
            g.strokeStyle = tone(88 + lrnd() * 26, 30, 15 + t * 13 + lrnd() * 12);
            g.lineWidth = 2.6;
            g.beginPath();
            g.moveTo(x, yy);
            g.lineTo(x + side * (8 + lrnd() * 16), yy + (lrnd() - 0.6) * 38);
            g.stroke();
          }
      }
    });
    cell(0, 1, () => {
      for (let k = 0; k < 420; k++) {
        const a = lrnd() * 6.28,
          r = Math.sqrt(lrnd()) * 225;
        g.save();
        g.translate(Math.cos(a) * r, Math.sin(a) * r);
        g.rotate(lrnd() * 6.28);
        g.fillStyle = tone(66 + lrnd() * 26, 42, 21 + lrnd() * 24);
        g.beginPath();
        g.ellipse(0, 0, 13 + lrnd() * 6, 8, 0, 0, 7);
        g.fill();
        g.restore();
      }
    });
    cell(1, 1, () => {
      for (let k = 0; k < 900; k++) {
        const a = lrnd() * 6.28,
          r = Math.sqrt(lrnd()) * 205;
        const x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        g.strokeStyle = tone(96 + lrnd() * 30, 24, 14 + lrnd() * 20);
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (lrnd() - 0.5) * 28, y - 16 - lrnd() * 34);
        g.stroke();
      }
    });
  });
}
function plantMaterial(options, body, key) {
  // Shared leaf shading: soft normals, wind and light shining through leaves.
  const m = new T.MeshStandardMaterial({
    roughness: 0.85,
    side: T.DoubleSide,
    envMapIntensity: 1.25,
    ...options,
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      time: windTime,
      lodCentre,
      viewer,
      heightMap: { value: heightMap },
      tintMap: { value: tintMap },
    });
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float time;uniform vec2 lodCentre;uniform vec3 viewer;uniform sampler2D tintMap;uniform highp sampler2D heightMap;
        float landAt(vec2 p){vec2 q=clamp(p/${glsl(CELL)},vec2(0.),vec2(${glsl(GW - 1.01)},${glsl(GH - 1.01)}));ivec2 i=ivec2(q);vec2 f=fract(q);
          return mix(mix(texelFetch(heightMap,i,0).r,texelFetch(heightMap,i+ivec2(1,0),0).r,f.x),mix(texelFetch(heightMap,i+ivec2(0,1),0).r,texelFetch(heightMap,i+ivec2(1,1),0).r,f.x),f.y);}
        vec4 toneAt(vec2 p){vec4 c=texture2D(tintMap,(p/${glsl(CELL)}+.5)/vec2(${glsl(GW)},${glsl(GH)}));c.rgb*=c.rgb;return c;}
        ${body.head || ""}`,
      )
      .replace("#include <uv_vertex>", `#include <uv_vertex>\n${body.uv || ""}`)
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>\n${body.color || ""}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>\n${body.normal || ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n${body.vertex || ""}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <normal_fragment_begin>",
        T.ShaderChunk.normal_fragment_begin.replace(
          "gl_FrontFacing ? 1.0 : - 1.0",
          "1.0",
        ),
      )
      .replace(
        // The last direct light in Three r160 is our sun, with shadowing applied.
        "#include <lights_fragment_begin>",
        `#include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS > 0
          float facing=dot(normal,directLight.direction);
          float back=max(0.,dot(-geometryViewDir,directLight.direction));
          float scatter=.12*max(-facing,0.)+.24*back*back*back*(1.-.5*abs(facing));
          reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*vec3(.92,1.,.52)*scatter*${glsl(body.glow ?? 0.9)};
        #endif`,
      );
  };
  m.customProgramCacheKey = () => "plant" + key;
  return m;
}
function join(parts) {
  // Merge non-indexed pieces that share a material into one geometry.
  const out = new T.BufferGeometry();
  for (const [name, size] of [
    ["position", 3],
    ["normal", 3],
    ["uv", 2],
    ["color", 3],
  ]) {
    if (!parts.every((p) => p.attributes[name])) continue;
    const all = new Float32Array(
      parts.reduce((n, p) => n + p.attributes[name].array.length, 0),
    );
    let at = 0;
    for (const p of parts) {
      all.set(p.attributes[name].array, at);
      at += p.attributes[name].array.length;
    }
    out.setAttribute(name, new T.BufferAttribute(all, size));
  }
  return out;
}
function limb(a, b, r1, r2, col, sides = 7) {
  const v = new T.Vector3(...a),
    w = new T.Vector3(...b),
    L = v.distanceTo(w);
  const g = new T.CylinderGeometry(r2, r1, L, sides, 1, true).toNonIndexed();
  const q = new T.Quaternion().setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    w.clone().sub(v).normalize(),
  );
  g.applyQuaternion(q);
  g.translate((v.x + w.x) / 2, (v.y + w.y) / 2, (v.z + w.z) / 2);
  const c = [];
  for (let i = 0; i < g.attributes.position.count; i++) c.push(...col);
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  return g;
}
function card(x, y, z, w, h, yaw, tilt, cell, centre, roll = 0, anchor = 0) {
  const g = new T.PlaneGeometry(w, h).toNonIndexed();
  g.translate(0, anchor * h, 0);
  g.rotateZ(roll);
  g.rotateX(tilt);
  g.rotateY(yaw);
  g.translate(x, y, z);
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = g.attributes.uv,
    c = [];
  for (let i = 0; i < p.count; i++) {
    const v = new T.Vector3(
      p.getX(i) - centre[0],
      (p.getY(i) - centre[1]) * 0.8,
      p.getZ(i) - centre[2],
    );
    const deep = Math.min(1, v.length() / centre[3]);
    v.normalize();
    v.y += 0.35;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    uv.setXY(
      i,
      ((cell % 2) + 0.01 + uv.getX(i) * 0.98) / 2,
      (1 - Math.floor(cell / 2) + 0.01 + uv.getY(i) * 0.98) / 2,
    );
    const shade = 0.5 + 0.5 * deep; // Darker towards the trunk.
    c.push(shade, shade, shade);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  return g;
}
function treeModels() {
  const pine = { wood: [], leaf: [] },
    spruce = { wood: [], leaf: [] },
    birch = { wood: [], leaf: [] },
    juniper = { wood: [], leaf: [] };
  const grey = [0.2, 0.15, 0.115],
    rust = [0.52, 0.26, 0.12],
    white = [0.75, 0.73, 0.68];
  // All trees are one unit tall and scaled per instance.
  pine.wood.push(
    limb([0, -0.03, 0], [0.008, 0.4, 0], 0.024, 0.016, grey),
    limb([0.008, 0.4, 0], [0, 0.95, 0.01], 0.016, 0.004, rust),
  );
  for (let i = 0; i < 26; i++) {
    const t = i / 26,
      y = 0.5 + t * 0.44,
      a = i * 2.4,
      r = (0.19 - t * 0.12) * (0.75 + lrnd() * 0.5),
      x = cos(a) * r,
      z = sin(a) * r;
    if (i % 2 === 0)
      pine.wood.push(
        limb([0, y - 0.05, 0], [x, y, z], 0.006, 0.002, rust, 4),
      );
    for (let k = 0; k < 2; k++)
      pine.leaf.push(
        card(x, y, z, 0.24, 0.17, a + k * 1.6, -0.35 + k * 0.5, 0, [0, 0.7, 0, 0.27], lrnd() * 6),
      );
  }
  pine.leaf.push(card(0, 0.95, 0, 0.16, 0.14, 0, 0, 0, [0, 0.7, 0, 0.27]));
  spruce.wood.push(limb([0, -0.03, 0], [0, 0.97, 0], 0.022, 0.002, grey));
  for (let ring = 0; ring < 13; ring++) {
    const t = ring / 13,
      y = 0.1 + t * 0.85,
      r = 0.235 * (1 - t) ** 0.85 + 0.03;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.28 + ring * 0.7 + lrnd() * 0.3;
      spruce.leaf.push(
        card(0, y + lrnd() * 0.02, 0, r * 0.85, r * 1.2, a, 1.95 - t * 0.6 + (lrnd() - 0.5) * 0.5, 1, [0, y - 0.09, 0, r * 0.95], 0, 0.5),
      );
    }
  }
  spruce.leaf.push(
    card(0, 0.93, 0, 0.05, 0.12, 0, 0, 1, [0, 0.9, 0, 0.1]),
    card(0, 0.93, 0, 0.05, 0.12, 1.57, 0, 1, [0, 0.9, 0, 0.1]),
  );
  birch.wood.push(
    limb([0, -0.03, 0], [0.012, 0.5, 0], 0.018, 0.011, white),
    limb([0.012, 0.5, 0], [0, 0.93, 0.01], 0.011, 0.002, white),
  );
  for (let i = 0; i < 9; i++)
    birch.wood.push(limb([0.0, 0.05 + i * 0.05, 0], [0.002, 0.056 + i * 0.05, 0], 0.0185 - i * 0.0008, 0.0185 - i * 0.0008, [0.06, 0.055, 0.05]));
  for (let i = 0; i < 34; i++) {
    const t = i / 34,
      y = 0.3 + t * 0.64,
      a = i * 2.4,
      r = 0.2 * sin(0.35 + t * 2.6) * (0.55 + lrnd() * 0.55),
      x = cos(a) * r,
      z = sin(a) * r;
    if (i % 3 === 0)
      birch.wood.push(limb([0, y - 0.09, 0], [x, y, z], 0.005, 0.001, [0.25, 0.2, 0.17], 4));
    for (let k = 0; k < 2; k++)
      birch.leaf.push(
        card(x, y, z, 0.18, 0.18, a + k * 1.57, 0.2, 2, [0, 0.62, 0, 0.32], lrnd() * 6),
      );
  }
  juniper.wood.push(limb([0, -0.05, 0], [0, 0.4, 0], 0.03, 0.01, grey, 5));
  for (let i = 0; i < 20; i++) {
    const t = i / 20,
      a = i * 2.4,
      r = 0.2 * (1 - t);
    juniper.leaf.push(
      card(cos(a) * r, 0.16 + t * 0.62, sin(a) * r, 0.42 - t * 0.14, 0.4, a, 0, 3, [0, 0.35, 0, 0.5]),
    );
  }
  // Tapered roots join the trunk mesh, keeping the same draw calls and seed.
  if (!lite)
    for (const tree of [pine, spruce, birch])
      for (let i = 0; i < 5; i++) {
        const a = i * 2.45,
          r = 0.059 + 0.018 * sin(i * 5);
        tree.wood.push(limb([0, 0.036, 0], [cos(a) * r, -0.009, sin(a) * r], 0.014, 0.003, grey, 4));
      }
  return [pine, spruce, birch, juniper].map((t) => ({
    wood: join(t.wood),
    leaf: join(t.leaf),
  }));
}
const treeCells = new Map(),
  nearTrees = [];
let treeSpot = null,
  treeTotal = 0;
function makeTrees() {
  const list = [],
    models = treeModels(),
    leaves = leafAtlas();
  for (let j = 0; j < 890 / 4.6; j++)
    for (let i = 0; i < 1100 / 4.6; i++) {
      const x = (i + lrnd()) * 4.6,
        z = (j + lrnd()) * 4.6,
        roll = lrnd(),
        kind = lrnd(),
        size = lrnd();
      const c = sample(shoreGap, x, z);
      if (c < 7 || offRoad(x, z) < 6.6) continue;
      const wood = sample(forest, x, z);
      if (roll > wood * 0.86 + 0.045) continue;
      const near = Math.min(
        ...places.map(([a, b]) => Math.hypot(a - x, b - z)),
      );
      if (
        near < 19 ||
        (Math.abs(x - runway[0]) < runway[2] + 10 && Math.abs(z - runway[1]) < runway[3] + 3) ||
        paved(x, z) ||
        clearing(x, z) ||
        obstacles.some(
          ([a, b, w, d]) => Math.abs(a - x) < w + 3 && Math.abs(b - z) < d + 3,
        )
      )
        continue;
      const patch = noise(x / 60 + 7, z / 60);
      let type = kind < 0.12 ? 3 : patch > 0.56 ? 1 : patch < 0.36 ? 2 : 0;
      if (kind > 0.82) type = Math.floor(size * 2.99);
      if (wood < 0.25 && type === 1) type = 2;
      list.push({
        x,
        z,
        y: ground(x, z),
        type,
        h: [11, 12, 10, 1.7][type] * (0.68 + size * 0.62),
        turn: roll * 40,
      });
    }
  treeTotal = list.length;
  const leafMaterial = plantMaterial(
    { map: leaves, alphaTest: 0.42, vertexColors: true, alphaToCoverage: true },
    {
      vertex: `vec3 tp=vec3(instanceMatrix[3]);float gust=sin(time*1.3+tp.x*.13+tp.z*.09)+.5*sin(time*2.9+tp.x);
      transformed.x+=gust*position.y*position.y*.011+sin(time*4.+position.x*40.+tp.x)*.0016;`,
      glow: 0.7,
    },
    "leaf",
  );
  const woodMaterial = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
  });
  // Photograph each tree once; distant trees reuse the picture.
  const size = 512,
    atlas = new T.WebGLRenderTarget(size * 4, size * 2, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
  atlas.texture.anisotropy = 4;
  const studio = new T.Scene(),
    lens = new T.OrthographicCamera(-0.28, 0.28, 1.06, -0.06, 0.1, 10);
  studio.add(new T.AmbientLight(0xffffff, 3.1));
  lens.position.set(0, 0, 4);
  renderer.setRenderTarget(atlas);
  renderer.setClearColor(0x2c3314, 0);
  renderer.clear();
  renderer.autoClear = false;
  models.forEach((tree, i) => {
    studio.children.splice(1);
    const flat = new T.MeshLambertMaterial({ map: leaves, alphaTest: 0.4, vertexColors: true, side: T.DoubleSide });
    studio.add(
      new T.Mesh(tree.wood, new T.MeshLambertMaterial({ vertexColors: true })),
      new T.Mesh(tree.leaf, flat),
    );
    atlas.viewport.set(i * size, 0, size, size * 2);
    renderer.setRenderTarget(atlas);
    renderer.render(studio, lens);
  });
  renderer.setRenderTarget(null);
  renderer.autoClear = true;
  const quad = new T.InstancedBufferGeometry();
  quad.setAttribute(
    "position",
    new T.Float32BufferAttribute([-0.28, -0.06, 0, 0.28, -0.06, 0, 0.28, 1.06, 0, -0.28, 1.06, 0], 3),
  );
  quad.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  quad.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const farMaterial = plantMaterial(
    { map: atlas.texture, alphaTest: 0.36, alphaToCoverage: true },
    {
      head: "attribute vec3 spot;attribute vec3 kind;",
      uv: "vMapUv.x=(vMapUv.x*(mod(kind.z,2.)<1.?1.:-1.)+(mod(kind.z,2.)<1.?0.:1.)+kind.y)/4.;",
      normal: `vec2 face=normalize(viewer.xz-spot.xz);
      objectNormal=normalize(vec3(face.y*position.x*2.6+face.x*.5,.55+position.y*.35,-face.x*position.x*2.6+face.y*.5));`,
      vertex: `float hide=step(${glsl(TREE_NEAR)},distance(spot.xz,lodCentre));
      transformed=spot+vec3(face.y*position.x,position.y,-face.x*position.x)*kind.x*hide;`,
      glow: 0.7,
    },
    "far",
  );
  // Group distant trees so whole areas behind the camera are skipped.
  const areas = new Map();
  for (const t of list) {
    const key = Math.floor(t.x / 160) + ":" + Math.floor(t.z / 160);
    if (!areas.has(key)) areas.set(key, []);
    areas.get(key).push(t);
    const cell = Math.floor(t.x / 24) + ":" + Math.floor(t.z / 24);
    if (!treeCells.has(cell)) treeCells.set(cell, []);
    treeCells.get(cell).push(t);
  }
  for (const area of areas.values()) {
    const g = new T.InstancedBufferGeometry();
    g.index = quad.index;
    Object.assign(g.attributes, quad.attributes);
    g.setAttribute("spot", new T.InstancedBufferAttribute(new Float32Array(area.flatMap((t) => [t.x, t.y, t.z])), 3));
    g.setAttribute("kind", new T.InstancedBufferAttribute(new Float32Array(area.flatMap((t) => [t.h, t.type, Math.floor(t.turn)])), 3));
    g.instanceCount = area.length;
    const box3 = new T.Box3().setFromPoints(area.map((t) => new T.Vector3(t.x, t.y + 6, t.z)));
    g.boundingSphere = box3.getBoundingSphere(new T.Sphere());
    g.boundingSphere.radius += 12;
    const obj = new T.Mesh(g, farMaterial);
    obj.receiveShadow = false;
    scene.add(obj);
  }
  for (const m of models) {
    const pair = [
      new T.InstancedMesh(m.wood, woodMaterial, 420),
      new T.InstancedMesh(m.leaf, leafMaterial, 420),
    ];
    for (const obj of pair) {
      obj.count = 0;
      obj.frustumCulled = false;
      obj.castShadow = obj.receiveShadow = true;
      scene.add(obj);
    }
    pair[1].customDepthMaterial = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      map: leaves,
      alphaTest: 0.42,
    });
    nearTrees.push(pair);
  }
}
function updateTrees() {
  if (treeSpot && Math.hypot(treeSpot[0] - s.x, treeSpot[1] - s.y) < 4) return;
  treeSpot = [s.x, s.y];
  lodCentre.value.set(s.x, s.y);
  const count = [0, 0, 0, 0],
    a = Math.floor(s.x / 24),
    b = Math.floor(s.y / 24);
  for (let j = b - 2; j <= b + 2; j++)
    for (let i = a - 2; i <= a + 2; i++)
      for (const t of treeCells.get(i + ":" + j) || []) {
        if (Math.hypot(t.x - s.x, t.z - s.y) >= TREE_NEAR || count[t.type] >= 420)
          continue;
        tmp.position.set(t.x, t.y, t.z);
        tmp.rotation.set(0, t.turn, 0);
        tmp.scale.setScalar(t.h);
        tmp.updateMatrix();
        for (const obj of nearTrees[t.type])
          obj.setMatrixAt(count[t.type], tmp.matrix);
        count[t.type]++;
      }
  nearTrees.forEach((pair, i) => {
    for (const obj of pair) {
      obj.count = count[i];
      obj.instanceMatrix.needsUpdate = true;
    }
  });
}

// ---- Grass and flowers wrap around the camera, so the count never grows ----
let grassMesh, flowerMesh;
function makeMeadow() {
  const pos = [],
    tip = [];
  for (let i = 0; i < 12; i++) {
    const a = lrnd() * 6.28,
      r = Math.sqrt(lrnd()) * 0.5,
      x = cos(a) * r,
      z = sin(a) * r,
      h = 0.45 + lrnd() * 0.55,
      b = lrnd() * 6.28,
      w = 0.0095 + lrnd() * 0.007,
      bend = 0.12 + lrnd() * 0.24;
    const at = (t, side) => {
      const wide = w * (1 - t) * side;
      pos.push(x + cos(b) * wide - sin(b) * bend * t * t, h * t, z + sin(b) * wide + cos(b) * bend * t * t);
      tip.push(t, i / 12);
    };
    for (const [t, side] of [[0, -1], [0, 1], [0.55, 1], [0, -1], [0.55, 1], [0.55, -1], [0.55, -1], [0.55, 1], [1, 0]])
      at(t, side);
  }
  const build = (geo, count, span, material) => {
    const spots = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) spots[i] = lrnd();
    geo.setAttribute("spot", new T.InstancedBufferAttribute(spots, 3));
    geo.instanceCount = count;
    const obj = new T.Mesh(geo, material);
    obj.frustumCulled = false;
    obj.receiveShadow = true;
    obj.userData = { count };
    scene.add(obj);
    return obj;
  };
  const wrap = (span) => `
    vec2 base=spot.xy*${glsl(span)};vec2 mid=viewer.xz;
    base=mid+mod(base-mid,vec2(${glsl(span)}))-${glsl(span / 2)};
    vec4 tone=toneAt(base);float away=distance(base,mid)/${glsl(span / 2)};
    float grow=smoothstep(.12,.5,tone.a)*(1.-smoothstep(.72,1.,away));`;
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute("tip", new T.Float32BufferAttribute(tip, 2));
  grassMesh = build(
    geo,
    27000,
    84,
    plantMaterial(
      { color: 0xffffff },
      {
        head: "attribute vec3 spot;attribute vec2 tip;varying vec3 vBlade;",
        vertex: `${wrap(84)}
        float tall=(.3+spot.z*.55)*(.55+.9*fract(sin(floor(base.x*.16)*12.9+floor(base.y*.16)*78.2)*43758.5)*.6)*grow;
        float turn=spot.z*40.;mat2 rot=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
        transformed.xz=rot*transformed.xz*(.8+tall);transformed.y*=tall;
        float gust=sin(time*1.7+base.x*.21+base.y*.13)+.4*sin(time*4.1+base.x*.9);
        transformed.xz+=vec2(.8,.35)*(gust*.12+.07)*tip.x*tip.x*tall*1.6;
        transformed+=vec3(base.x,landAt(base)-.03,base.y);
        if(grow<.02)transformed=vec3(base.x,-20.,base.y);
        vBlade=tone.rgb*(.38+1.35*tip.x)*(.75+.5*fract(spot.z*7.+tip.y))+vec3(.055,.045,.008)*tip.x*tip.x*fract(spot.z*13.);`,
        normal: "objectNormal=normalize(vec3(sin(spot.z*40.)*.35,1.,cos(spot.z*40.)*.35));",
        glow: 1.1,
      },
      "grass",
    ),
  );
  const tintBlade = (m, code) => {
    const patch = m.onBeforeCompile;
    m.onBeforeCompile = (sh) => {
      patch(sh);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBlade;")
        .replace("#include <color_fragment>", code);
    };
  };
  tintBlade(grassMesh.material, "diffuseColor.rgb*=vBlade;");
  // Flower pictures: cow parsley, red clover, lupin and buttercup.
  const flowers = canvasTexture(1024, 256, (g) => {
    const stem = (x, h, bend = 0) => {
      g.strokeStyle = "#50642c";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x, 256);
      g.quadraticCurveTo(x, 256 - h / 2, x + bend, 256 - h);
      g.stroke();
      return [x + bend, 256 - h];
    };
    const bloom = (x, y, n, r, colours, size) => {
      for (let i = 0; i < n; i++) {
        const a = lrnd() * 6.28,
          q = Math.sqrt(lrnd()) * r;
        g.fillStyle = colours[Math.floor(lrnd() * colours.length)];
        g.beginPath();
        g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.45, size * (0.6 + lrnd() * 0.6), 0, 7);
        g.fill();
      }
    };
    const leaf = (x) => {
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = ["#40571f", "#5b702e", "#334719"][i % 3];
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(x + (lrnd() - 0.5) * 60, 256);
        g.lineTo(x + (lrnd() - 0.5) * 190, 256 - lrnd() * 105);
        g.stroke();
      }
    };
    for (let k = 0; k < 4; k++) leaf(128 + k * 256);
    for (const [x, h, b] of [[90, 205, -30], [130, 225, 10], [160, 175, 45]]) {
      const [u, v] = stem(x, h, b);
      bloom(u, v, 130, 38, ["#f4f1e6", "#fffdf4", "#d9d6c0"], 4);
    }
    for (const [x, h, b] of [[350, 150, -35], [385, 200, 5], [420, 165, 40]]) {
      const [u, v] = stem(x, h, b);
      bloom(u, v, 90, 24, ["#d781ad", "#eab0cd", "#b4568d"], 5);
    }
    for (const [x, h, b] of [[600, 215, -10], [640, 235, 5], [685, 190, 15]]) {
      const [u, v] = stem(x, h, b);
      for (let i = 0; i < 13; i++)
        bloom(u - (b * i) / 26, v + i * 9 + 6, 10, 5 + i, ["#6b4cae", "#8f73cf", "#47338b"], 5);
    }
    for (const [x, h, b] of [[850, 140, -35], [900, 185, 0], [945, 150, 38], [880, 110, -5]]) {
      const [u, v] = stem(x, h, b);
      bloom(u, v, 30, 15, ["#f0bd22", "#ffd84d", "#d8741d"], 6);
    }
  });
  const cross = join([
    new T.PlaneGeometry(1, 1).toNonIndexed().translate(0, 0.5, 0),
    new T.PlaneGeometry(1, 1).toNonIndexed().translate(0, 0.5, 0).rotateY(pi / 2),
  ]);
  const fg = new T.InstancedBufferGeometry();
  Object.assign(fg.attributes, cross.attributes);
  flowerMesh = build(
    fg,
    13000,
    96,
    plantMaterial(
      { map: flowers, alphaTest: 0.4, alphaToCoverage: true },
      {
        head: "attribute vec3 spot;",
        uv: `{vec2 b=viewer.xz+mod(spot.xy*96.-viewer.xz,vec2(96.))-48.;
        float bed=sin(b.x*.07)+sin(b.y*.09+1.7)+sin((b.x+b.y)*.043);
        float sort=mod(floor(bed*1.3+4.+fract(spot.z*9.)*1.5),4.);if(sort==2.&&fract(spot.z*31.)>.3)sort=fract(spot.z*7.)>.5?0.:3.;vMapUv=vec2((uv.x*.98+.01+sort)/4.,uv.y);}`,
        vertex: `${wrap(96)}
        float bed2=sin(base.x*.051+.6)+sin(base.y*.063)+.7*sin(base.x*.19+base.y*.15);
        float size=(.36+spot.z*.42)*grow*smoothstep(-.5,.7,bed2+fract(spot.z*17.)*.8);
        float turn=spot.z*50.;transformed.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*transformed.xz;
        transformed*=size;transformed.xz+=vec2(.8,.3)*sin(time*1.6+base.x*.2+base.y*.13)*.07*position.y*size;
        transformed+=vec3(base.x,landAt(base)-.04,base.y);
        if(size<.08)transformed=vec3(base.x,-20.,base.y);`,
        normal: "objectNormal=vec3(0.,1.,0.);",
        glow: 0.6,
      },
      "flower",
    ),
  );
}

// ---- Gulls ----
const gulls = [];
function makeGulls() {
  const wing = new T.BufferGeometry();
  wing.setAttribute("position", new T.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.18, 0.62, 0.08, 0, 0.62, 0.08, 0, 0, 0, 0.18, 1.15, 0, 0.16], 3));
  wing.computeVertexNormals();
  const white = new T.MeshStandardMaterial({ color: 0xf0efe9, side: T.DoubleSide });
  for (let i = 0; i < 13; i++) {
    const bird = new T.Group(),
      left = new T.Mesh(wing, white),
      right = new T.Mesh(wing, white);
    right.rotation.y = pi;
    const body = model(bird, round, white, 0, 0, 0, 0.09, 0.08, 0.3);
    body.castShadow = false;
    const mirror = new T.Group();
    mirror.scale.x = -1;
    right.rotation.y = 0;
    mirror.add(right);
    bird.add(left, mirror);
    bird.userData = { left, right, phase: lrnd() * 6, r: 24 + lrnd() * 22, y: 15 + lrnd() * 10 };
    scene.add(bird);
    gulls.push(bird);
  }
}
function updateGulls() {
  for (const g of gulls) {
    const { left, right, phase, r, y } = g.userData,
      a = clock * 0.13 + phase * 0.35;
    g.position.set(s.x + cos(a) * r + phase * 3, ground(s.x, s.y) + y + sin(clock * 0.5 + phase) * 1.5, s.y + sin(a) * r - 26);
    g.rotation.y = -a;
    left.rotation.z = right.rotation.z = sin(clock * 5 + phase) * 0.45;
  }
}

// ---- Final image: glow, sun rays, film-like tone and slight vignette ----
let frameTarget, glowA, glowB, passes, lastView;
const clipFromWorld = new T.Matrix4();
function makePost() {
  const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (uniforms, fragmentShader) => {
    const material = new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: "varying vec2 vUv;" + fragmentShader,
    });
    const world = new T.Scene();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    world.add(quad);
    return {
      uniforms,
      draw(target) {
        renderer.setRenderTarget(target);
        renderer.render(world, eye);
      },
    };
  };
  glowA = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
  glowB = glowA.clone();
  passes = {
    bright: pass(
      { src: { value: null } },
      "uniform sampler2D src;void main(){vec3 c=min(texture2D(src,vUv).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.6,l),1.);}",
    ),
    blur: pass(
      { src: { value: null }, stride: { value: new T.Vector2() } },
      "uniform sampler2D src;uniform vec2 stride;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)*.07);c+=texture2D(src,vUv+stride*float(i)).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}",
    ),
    final: pass(
      {
        src: { value: null },
        glow: { value: null },
        bloom: { value: false },
        sunSpot: { value: new T.Vector3() },
        extra: { value: 1 },
        time: windTime,
        depths: { value: null },
        sunDepth: { value: null },
        fromClip: { value: new T.Matrix4() },
        previous: { value: new T.Matrix4() },
        shadowView: { value: new T.Matrix4() },
        lightTint: { value: new T.Color() },
        mist: { value: scene.fog.color },
        density: { value: 0 },
        aspectInv: { value: 1 },
        shutter: { value: 0 },
        viewerPos: { value: camera.position },
        rain: rainAmount,
      },
      `
      #include <packing>
      uniform sampler2D depths,sunDepth;
      uniform mat4 fromClip,previous,shadowView;
      uniform vec3 lightTint,mist;
      uniform float density,shutter,rain,aspectInv,time;uniform vec3 viewerPos;
      vec3 atPoint(vec2 uv){
        vec4 p=fromClip*vec4(vec3(uv,texture2D(depths,uv).r)*2.-1.,1.);
        return p.xyz/p.w;
      }
      // Opposite horizon samples cancel on flat or sloping ground.
      float contact(vec3 p,float seed){
        vec2 axis=vec2(cos(seed),sin(seed));
        float shade=0.;
        for(int i=0;i<4;i++){
          vec2 offset=axis*vec2(aspectInv,1.)*
            min(.024,(.035+float(i)*.047)/length(p));
          vec3 a=atPoint(vUv+offset)-p,b=atPoint(vUv-offset)-p;
          float range=max(length(a),length(b));
          float edge=dot(a/max(length(a),.001)+b/max(length(b),.001),normalize(-p));
          shade+=max(0.,edge-.08)*(1.-smoothstep(.35,1.65,range));
          axis=mat2(.707,.707,-.707,.707)*axis;
        }
        return 1.-min(.42,shade*.135);
      }
      // Integrate light through a shallow layer of mist, testing the sun's
      // shadow map along the camera ray, including gaps in tree canopies.
      vec3 scatter(vec3 c,vec3 p,float jitter){
        float reach=min(length(p),67.),lit=0.,mass=0.;
        vec3 ray=normalize(p);
        for(int i=0;i<8;i++){
          vec3 pos=viewerPos+ray*((float(i)+jitter)*reach*.125);
          vec3 uvw=(shadowView*vec4(pos,1.)).xyz;
          float visibility=1.;
          float border=max(abs(uvw.x-.5),abs(uvw.y-.5));
          if(border<.5){
            float z=unpackRGBAToDepth(texture2D(sunDepth,uvw.xy));
            visibility=mix(step(uvw.z-.0005,z),1.,smoothstep(.41,.5,border));
          }
          float amount=exp(-.12*max(0.,pos.y))*(.8+.2*sin(dot(pos.xz,vec2(.13,.21))+time*.26));
          mass+=amount;
          lit+=amount*visibility;
        }
        float forward=pow(max(0.,dot(ray,vec3(${SUN.toArray().map(glsl)}))),6.);
        float weight=reach*density*.125;
        return mix(c,mist,clamp(mass*weight*.27,0.,.26))
          +lightTint*(lit*weight*(.11+.56*forward));
      }
      uniform sampler2D src,glow;uniform vec3 sunSpot;uniform float extra;uniform bool bloom;void main(){
        vec3 c=texture2D(src,vUv).rgb;
        if(extra>.5){
          vec3 p=atPoint(vUv);
          vec3 worldPos=p+viewerPos;
          float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if(shutter>0.){
            vec4 old=previous*vec4(worldPos,1.);
            vec2 delta=(old.xy/max(.01,old.w)*.5+.5-vUv)*shutter;
            delta*=min(1.,.017/max(.0001,length(delta)));
            float samples=1.;
            for(int i=1;i<=4;i++){
              vec2 uv=vUv+delta*(float(i)*.25);
              if(abs(length(atPoint(uv))-length(p))<length(p)*.18){
                c+=texture2D(src,uv).rgb;
                samples+=1.;
              }
            }
            c/=samples;
          }
          if(length(p)<65.)c*=contact(p,seed*.78);
          if(density>0.)c=scatter(c,p,seed);
          if(bloom)c+=texture2D(glow,vUv).rgb*(.23+.065*rain);
          if(bloom && sunSpot.z>0.){vec2 d=(sunSpot.xy-vUv)/20.;vec2 p=vUv;vec3 ray=vec3(0.);
            for(int i=0;i<20;i++){p+=d;ray+=texture2D(glow,p).rgb*(1.-float(i)/20.);}
            c+=ray*vec3(1.,.8,.5)*.03*sunSpot.z;}}
        vec2 q=vUv-.5;c*=1.-dot(q,q)*.62;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        vec3 k=gl_FragColor.rgb;float l=dot(k,vec3(.21,.72,.07));
        k=mix(vec3(l),k,1.14);k=mix(k*vec3(.95,1.,1.05),k*vec3(1.05,1.01,.93),smoothstep(.05,.6,l));
        k=mix(k,vec3(l)*.17+k*vec3(.76,.815,.9),rain);
        gl_FragColor.rgb=max(k,0.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(sin(dot(vUv+fract(time),vec2(12.9,78.2)))*43758.5)-.5)*.012;
      }`,
    ),
  };
}
function resizePost(w, h) {
  frameTarget?.dispose();
  lastView = null;
  frameTarget = new T.WebGLRenderTarget(w, h, {
    type: T.HalfFloatType,
    samples: lite ? 0 : 4,
    depthTexture: lite ? null : new T.DepthTexture(w, h),
  });
  glowA.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
  glowB.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
}
function present() {
  renderer.toneMappingExposure = 0.95 * prefs.brightness;
  renderer.setRenderTarget(frameTarget);
  renderer.render(scene, camera);
  const { bright, blur, final } = passes;
  const bloom = !lite && prefs.bloom;
  final.uniforms.depths.value = frameTarget.depthTexture;
  if (!lite) {
    const u = final.uniforms, sun = scene.userData.sun;
    u.aspectInv.value = 1 / camera.aspect;
    u.sunDepth.value = sun.shadow.map?.texture;
    u.shadowView.value.copy(sun.shadow.matrix);
    u.lightTint.value.copy(sun.color).multiplyScalar(sun.intensity * .24);
    // Keep the distance fade that hides scenery culling even without volumetric fog.
    u.density.value = prefs.fog ? scene.fog.density : 0;
    // Unproject relative to the camera for precise contact shadows.
    u.fromClip.value.copy(camera.matrixWorld).setPosition(0, 0, 0)
      .multiply(camera.projectionMatrixInverse);
    u.previous.value.copy(clipFromWorld);
    clipFromWorld.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const continuous = lastView && lastView.distanceTo(camera.position) < 3;
    u.shutter.value = prefs.blur && continuous && s.car ? .38 * smooth(10, 28, Math.abs(velocity)) : 0;
    lastView = (lastView || new T.Vector3()).copy(camera.position);
  }
  if (bloom) {
    bright.uniforms.src.value = frameTarget.texture;
    bright.draw(glowA);
    for (const spread of [1, 2.2]) {
      blur.uniforms.src.value = glowA.texture;
      blur.uniforms.stride.value.set(spread / glowA.width, 0);
      blur.draw(glowB);
      blur.uniforms.src.value = glowB.texture;
      blur.uniforms.stride.value.set(0, spread / glowA.height);
      blur.draw(glowA);
    }
    const p = SUN.clone().multiplyScalar(200).add(camera.position),
      ahead = p.clone().sub(camera.position).dot(camera.getWorldDirection(new T.Vector3())) > 0;
    p.project(camera);
    final.uniforms.sunSpot.value.set(
      p.x / 2 + 0.5,
      p.y / 2 + 0.5,
      ahead ? Math.max(0, 1 - Math.max(Math.abs(p.x), Math.abs(p.y)) / 1.8) : 0,
    );
  }
  final.uniforms.src.value = frameTarget.texture;
  final.uniforms.bloom.value = bloom;
  final.uniforms.glow.value = bloom ? glowA.texture : null;
  final.uniforms.extra.value = lite ? 0 : 1;
  final.draw(null);
}
function updateLook() {
  windTime.value = clock;
  viewer.value.copy(camera.position);
  updateTrees();
  updateGulls();
  for (const c of chunks) {
    const d = Math.hypot(c.x - s.x, c.z - s.y);
    c.fine.visible = d < (lite ? 85 : 125);
    c.coarse.visible = !c.fine.visible && d < (craft?.air && !lite ? 760 : 470);
  }
}
