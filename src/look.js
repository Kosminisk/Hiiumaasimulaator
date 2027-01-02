// Landscape: height map, textures, sky, terrain, roads, plants, water and final image.
// Textures and the two embedded coastal assets stay in one offline file.
const SUN = new T.Vector3(-0.74, 0.4, 0.54).normalize();
const windTime = { value: 0 },
  lodCentre = { value: new T.Vector2() },
  viewer = { value: new T.Vector3() };
const SEA = -0.55,
  CELL = 2,
  GW = 560 * WORLD_SCALE + 1,
  GH = 448 * WORLD_SCALE + 1,
  TREE_NEAR = 46;
const glsl = (v) => Number(v).toFixed(5);

// [0] is 1 in winter, then two rooms (x, z, half width, half depth, ceiling) that stay free of snow.
// Every copy of a material shares this one array, so no shader has to be rebuilt.
const snowNow = new Float32Array(16);
// Only lit surfaces take snow: rings, GPS line, lamp patches and shadows are unlit and stay as they are.
for (const name of ["lambert", "phong", "standard", "physical"]) T.ShaderLib[name].uniforms.snowNow = { value: snowNow };

// One fog for all materials: thicker near the ground and golden towards the sun.
// In winter it also lays snow on whatever faces up and frosts everything green, except
// within a few metres of the eye, so the inside of a car stays as it is.
T.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\nvarying vec3 vFogView;\n#endif";
T.ShaderChunk.fog_vertex =
  "#ifdef USE_FOG\nvFogView = mvPosition.xyz;\n#endif";
T.ShaderChunk.fog_pars_fragment =
  "#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity,snowNow[16];varying vec3 vFogView;\n#endif";
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  vec3 fogDir=(vec4(vFogView,0.)*viewMatrix).xyz;float fogLen=length(fogDir);fogDir/=fogLen;
  float fogY=cameraPosition.y+fogDir.y*fogLen;
  vec3 here=cameraPosition+fogDir*fogLen;
  bool indoors=(abs(here.x-snowNow[1])<snowNow[3]&&abs(here.z-snowNow[2])<snowNow[4]&&here.y<snowNow[5])||
    (abs(here.x-snowNow[6])<snowNow[8]&&abs(here.z-snowNow[7])<snowNow[9]&&here.y<snowNow[10])||
    (abs(here.x-snowNow[11])<snowNow[13]&&abs(here.z-snowNow[12])<snowNow[14]&&here.y<snowNow[15]);
  if(snowNow[0]>0.&&!indoors){
    vec3 c=gl_FragColor.rgb,face=normalize(cross(dFdx(vFogView),dFdy(vFogView)));
    float cover=max(smoothstep(.45,.8,dot(face,viewMatrix[1].xyz)),smoothstep(0.,.015,c.g-max(c.r,c.b))*.6);
    float white=min(max(sqrt(dot(c,vec3(.3,.55,.15)))*1.35,dot(fogColor,vec3(.3,.55,.15))*.7),.72);
    gl_FragColor.rgb=mix(c,white*vec3(.94,.98,1.05),cover*snowNow[0]*smoothstep(2.2,3.,fogLen));
  }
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

// A repeating photograph. It is even grey until the browser has unpacked it.
function photoTexture(source) {
  const tex = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, w, h);
    const img = new Image();
    img.onload = () => {
      g.drawImage(img, 0, 0, w, h);
      tex.needsUpdate = true;
    };
    img.src = source;
  });
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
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
    // Bundles of reed: thin stalks down the slope and a faint edge where each layer ends.
    thatch: [
      (u, v) => {
        const stalk = fbm(u * 64, v * 4, 3, 64), layer = (v * 4 + grain(u, v, 8) * 0.25) % 1, patch = grain(u, v, 4);
        return [(0.42 + stalk * 0.5 + patch * 0.24) * (0.7 + 0.3 * smooth(0, 0.14, layer)), stalk * 0.9 + (1 - layer) * 0.3, 1];
      },
      0.42,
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
const smoothRoads = roads; // Already rounded and stretched by scale.js.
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
      const i0 = Math.max(0, Math.floor((Math.min(x, a) - limit - MAP.x) / CELL)),
        i1 = Math.min(GW - 1, Math.ceil((Math.max(x, a) + limit - MAP.x) / CELL)),
        j0 = Math.max(0, Math.floor((Math.min(z, b) - limit - MAP.z) / CELL)),
        j1 = Math.min(GH - 1, Math.ceil((Math.max(z, b) + limit - MAP.z) / CELL));
      for (let j = j0; j <= j1; j++)
        for (let k = i0; k <= i1; k++) {
          const px = MAP.x + k * CELL - x,
            pz = MAP.z + j * CELL - z,
            t = Math.max(0, Math.min(1, (px * dx + pz * dz) / q)),
            d = Math.hypot(px - dx * t, pz - dz * t),
            n = j * GW + k;
          if (d < field[n]) field[n] = d;
        }
    }
  return field;
}
function sample(field, x, z) {
  const u = Math.max(0, Math.min(GW - 1.001, (x - MAP.x) / CELL)),
    v = Math.max(0, Math.min(GH - 1.001, (z - MAP.z) / CELL)),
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
const ground = (x, z) => (heights ? (onQuay(x, z) ? QUAY_TOP : sample(heights, x, z)) : 0);
const offRoad = (x, z) => (roadGap ? sample(roadGap, x, z) : 0);
// The raised roadbed includes a grass verge where it crosses the coast.
const roadBed = 5;
function dryGround(x, z) {
  return inside(x, z) || (roadGap && offRoad(x, z) <= roadBed && ground(x, z) > SEA);
}
// Knee-deep water at the shore carries walkers and vehicles, slowly.
const shallow = (x, z) => dryGround(x, z) || (!!renderer && ground(x, z) > SEA - 0.65);
function makeHeights() {
  roadGap = distanceTo(smoothRoads, 40);
  shoreGap = distanceTo([[...coast, coast[0]]], 70);
  heights = new Float32Array(GW * GH);
  forest = new Float32Array(GW * GH);
  const shore = [...coast, coast[0]], flats = flatSpots.map(([a, b, extra]) => [a, b, 8 - extra * 1.5]);
  for (let j = 0, n = 0; j < GH; j++) {
    const z = MAP.z + j * CELL, cuts = [];
    // Land lies between every other crossing of the shoreline with this row.
    for (let i = 1; i < shore.length; i++) {
      const [a, b] = shore[i - 1], [p, q] = shore[i];
      if (b > z !== q > z) cuts.push(a + ((z - b) / (q - b)) * (p - a));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0, k = 0; i < GW; i++, n++) {
      const x = MAP.x + i * CELL;
      while (k < cuts.length && cuts[k] < x) k++;
      if (!(k % 2) && !(roadGap[n] < 14 && ctxMap.isPointInPath(dams, x, z))) shoreGap[n] *= -1;
      const c = shoreGap[n],
        r = roadGap[n];
      if (c < 0) {
        // The sea floor has no hills or forest.
        const h = Math.max(-4, SEA + c * 0.12);
        heights[n] = h * smooth(roadBed, 11, r);
        continue;
      }
      let near = 1e9;
      for (const [a, b] of places)
        near = Math.min(near, Math.hypot(a - x, b - z));
      for (const [a, b, more] of flats)
        near = Math.min(near, Math.hypot(a - x, b - z) + more);
      const flat = smooth(44, 100, near);
      // The hill of crosses keeps its hill, only the trees give way.
      near = Math.min(near, Math.hypot(landmarks[4].at[0] - x, landmarks[4].at[1] - z) + 8);
      let h = Math.min(0, SEA + c * 0.1);
      const hill = Math.max(0, fbm(x / 130 + 3, z / 130 + 8, 3) - 0.36) * 27;
      h += hill * smooth(12, 70, c) * flat;
      h +=
        (noise(x / 9, z / 9) - 0.5) *
        0.5 *
        flat *
        smooth(8, 20, r) *
        smooth(4, 14, c);
      heights[n] = Math.max(h, 0) + (h - Math.max(h, 0)) * smooth(roadBed, 11, r);
      if (x>=654 && x<=686 && z>=-25 && z<=8) heights[n]=0;
      heights[n] *= smooth(1, 14, Math.hypot(Math.max(0, Math.abs(x - runway[0]) - runway[2]), Math.max(0, Math.abs(z - runway[1]) - runway[3])));
      forest[n] =
        smooth(0.47, 0.56, fbm(x / 74 + 40, z / 74 + 11, 4)) *
        smooth(6, 20, c) *
        smooth(17, 42, near);
      // Planes leave the runway to the east, over open ground.
      if (x > takeOff[0] && x < takeOff[1]) forest[n] *= smooth(14, 24, Math.abs(z - runway[1]));
    }
  }
  levelByways();
  for (let k = 0; k < safe.length; k++) {
    const [x, z] = navAt(k);
    safe[k] = sample(shoreGap, x, z) > 3.6 || (offRoad(x, z) < 14 && ctxMap.isPointInPath(dams, x, z)) ? 1 : 0;
  }
}

// ---- Sky ----
function makeSky() {
  const cubeOf = (size) => new T.WebGLCubeRenderTarget(size, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const cube = cubeOf(lite ? 128 : 512), view = cubeOf(lite ? 512 : 1024);
  const panorama = skyPanorama(), clouds = { value: panorama };
  const world = new T.Scene(),
    gain = { value: 0.62 };
  world.add(
    new T.Mesh(
      new T.SphereGeometry(10, 32, 20),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { sun: { value: SUN }, gain, clouds },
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
  cube.dispose();
  gain.value = 1;
  eye.renderTarget = view;
  eye.update(renderer, world);
  scene.background = view.texture;
  // The small picture lights the first frames, the sharp one replaces it once unpacked.
  new T.TextureLoader().load(skyPhoto, (sharp) => {
    sharp.flipY = sharp.generateMipmaps = false;
    sharp.wrapS = T.RepeatWrapping;
    sharp.minFilter = T.LinearFilter;
    clouds.value = sharp;
    eye.update(renderer, world);
    sharp.dispose();
    panorama.dispose();
  });
  scene.fog = new T.FogExp2(0xffffff, 0.0042);
  scene.fog.color.setRGB(0.5, 0.5, 0.49);
  const sun = new T.DirectionalLight(0xffd9a0, 4.6);
  scene.add(sun, sun.target);
  scene.userData.sun = sun;
}

// A second, wide shadow map of the sun (light 1, no light of its own) takes over
// where the sharp one around the player ends, so far houses and trees still stand on the ground.
{
  const near = "directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]";
  const chunk = T.ShaderChunk.lights_fragment_begin, at = chunk.indexOf(near), end = chunk.indexOf(";", at) + 1;
  if (at >= 0)
    T.ShaderChunk.lights_fragment_begin = chunk.slice(0, at) + `
    #if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS == 2
    if ( directLight.visible && receiveShadow ) {
      vec3 sc = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
      float out0 = smoothstep( .41, .5, max( abs( sc.x - .5 ), abs( sc.y - .5 ) ) );
      float lit = out0 < 1. ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.;
      if ( out0 > 0. ) lit = mix( lit, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), out0 );
      directLight.color *= lit;
    }
    #elif UNROLLED_LOOP_INDEX == 0 || NUM_DIR_LIGHT_SHADOWS != 2
    ` + chunk.slice(at, end) + `
    #endif` + chunk.slice(end);
}

// ---- Terrain ----
const chunks = [];
let tintMap, heightMap, grainMap;
const sandMap = { value: null };
function makeTerrain() {
  const tint = new Uint8Array(GW * GH * 4);
  const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const deepTint = [...[0.56, 0.47, 0.32].map((v) => Math.sqrt(v) * 255), 0];
  for (let j = 0, n = 0; j < GH; j++)
    for (let i = 0; i < GW; i++, n++) {
      const x = MAP.x + i * CELL,
        z = MAP.z + j * CELL,
        c = shoreGap[n],
        r = roadGap[n];
      if (c < -8) {
        tint.set(deepTint, n * 4);
        continue;
      }
      const dry = smooth(0.38, 0.62, fbm(x / 34 + 90, z / 34, 4));
      let col = mix3([0.2, 0.26, 0.075], [0.4, 0.34, 0.13], dry);
      // Needles with patches of moss.
      const moss = smooth(0.42, 0.6, fbm(x / 7 + 30, z / 7, 3));
      col = mix3(col, mix3([0.115, 0.1, 0.05], [0.082, 0.112, 0.034], moss), forest[n] * 0.9);
      col = mix3([0.56, 0.47, 0.32], col, smooth(3, 9, c + dry * 3));
      col = mix3([0.27, 0.24, 0.18], col, smooth(3.6, 5.2, r + dry * 0.8));
      let grass =
        smooth(5, 10, c) * smooth(3.9, 5.2, r) * (1 - forest[n] * 0.74);
      if (paved(x, z)) {
        grass = 0;
        col = [0.23, 0.22, 0.2];
      }
      for (let k = 0; k < 3; k++) tint[n * 4 + k] = Math.sqrt(col[k]) * 255;
      tint[n * 4 + 3] = grass * 255;
    }
  // No grass inside or right beside a building, and short grass along the walls and fences of yards.
  for (const box of obstacles) {
    const [a, b, w, d] = box, most = yardWalls.has(box) ? 76 : 0;
    for (let j = Math.max(0, Math.floor((b - d - 2 - MAP.z) / CELL) + 1); j < GH && MAP.z + j * CELL < b + d + 2; j++)
      for (let i = Math.max(0, Math.floor((a - w - 2 - MAP.x) / CELL) + 1); i < GW && MAP.x + i * CELL < a + w + 2; i++)
        tint[(j * GW + i) * 4 + 3] = Math.min(tint[(j * GW + i) * 4 + 3], most);
  }
  tintByways(tint);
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
  const material = new T.MeshStandardMaterial(), turfMap = { value: photoTexture(turfPhoto) };
  sandMap.value = photoTexture(sandPhoto);
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { turfMap, sandMap });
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
        "#include <common>\nuniform sampler2D tintMap,grainMap,soilMap,turfMap,sandMap;uniform float wetness;varying vec3 vLand;",
      )
      .replace(
        "#include <map_fragment>",
        `vec4 land=texture2D(tintMap,((vLand.xz-vec2(${glsl(MAP.x)},${glsl(MAP.z)}))/${glsl(CELL)}+.5)/vec2(${glsl(GW)},${glsl(GH)}));
        float g1=texture2D(grainMap,vLand.xz*.21).r,g2=texture2D(grainMap,vLand.xz*.031).g;
        vec4 soil=texture2D(soilMap,vLand.xz*.83);
        float tide=1.-smoothstep(-.55,-.23,vLand.y+.15*(g1-.5));
        float damp=max(tide,wetness*(1.-.6*land.a)*(1.-.48*smoothstep(.28,.72,g1)));
        // Two sizes and angles of the same photograph in patches, so that no pattern repeats.
        vec2 turned=mat2(.8,.6,-.6,.8)*vLand.xz;
        vec3 turf=mix(texture2D(turfMap,vLand.xz*.41).rgb,texture2D(turfMap,turned*.27).rgb,smoothstep(.42,.58,g2));
        vec3 bare=mix(texture2D(sandMap,vLand.xz*.45).rgb,texture2D(sandMap,turned*.31).rgb,smoothstep(.42,.58,g2));
        vec3 photo=2.*mix(bare,turf,smoothstep(.05,.4,land.a+(g1-.5)*.3));
        diffuseColor.rgb=land.rgb*land.rgb*photo*photo*(.76+g1*.34)*(.55+g2*.9);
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
  // Pieces are built when the player comes near and their buffers are used again.
  const spare = { 1: [], 4: [] }, indexes = {};
  function patch(ci, cj, step) {
    const n = 28 / step,
      side = n + 3;
    if (!indexes[step]) {
      const idx = [];
      for (let j = 0; j < side - 1; j++)
        for (let i = 0; i < side - 1; i++) {
          const k = j * side + i;
          idx.push(k, k + side, k + 1, k + 1, k + side, k + side + 1);
        }
      indexes[step] = new T.Uint16BufferAttribute(idx, 1);
    }
    let obj = spare[step].pop();
    if (!obj) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(side * side * 3), 3));
      geo.setAttribute("normal", new T.BufferAttribute(new Float32Array(side * side * 3), 3));
      geo.setIndex(indexes[step]);
      obj = new T.Mesh(geo, material);
      obj.receiveShadow = true;
      scene.add(obj);
    }
    const { position, normal } = obj.geometry.attributes, pos = position.array, nor = normal.array;
    let low = 1e9, high = -1e9;
    for (let j = -1, k = 0; j <= n + 1; j++)
      for (let i = -1; i <= n + 1; i++, k += 3) {
        const a = ci + Math.max(0, Math.min(n, i)) * step,
          b = cj + Math.max(0, Math.min(n, j)) * step;
        const edge = i < 0 || j < 0 || i > n || j > n,
          r = roadGap[Math.min(GH - 1, b) * GW + Math.min(GW - 1, a)];
        // Sink the ground under roads and hide seams between detail levels.
        const sink =
          step === 1
            ? 0.22 * (1 - smooth(2.2, 4.4, r))
            : 0.9 * (1 - smooth(7, 18, r));
        const y = height(a, b) - sink - (edge ? (step === 1 ? 0.6 : 2) : 0);
        pos[k] = MAP.x + a * CELL;
        pos[k + 1] = y;
        pos[k + 2] = MAP.z + b * CELL;
        low = Math.min(low, y);
        high = Math.max(high, y);
        const u = height(a - 1, b) - height(a + 1, b), v = height(a, b - 1) - height(a, b + 1), L = Math.hypot(u, 4, v);
        nor[k] = u / L;
        nor[k + 1] = 4 / L;
        nor[k + 2] = v / L;
      }
    position.needsUpdate = normal.needsUpdate = true;
    const half = 14 * CELL, ball = (obj.geometry.boundingSphere ??= new T.Sphere());
    ball.center.set(MAP.x + (ci + 14) * CELL, (low + high) / 2, MAP.z + (cj + 14) * CELL);
    ball.radius = Math.hypot(half, half, (high - low) / 2);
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
        x: MAP.x + (ci + 14) * CELL,
        z: MAP.z + (cj + 14) * CELL,
        fine: null,
        coarse: null,
        build(step) { return patch(ci, cj, step); },
        drop(kind) {
          this[kind].visible = false;
          spare[kind === "fine" ? 1 : 4].push(this[kind]);
          this[kind] = null;
        },
      });
    }
}
// Show the ground around a point. Pieces far outside give their buffers back,
// and up to `ahead` pieces per call are prepared before they come into view.
function showGround(x, z, near, far, ahead = 1) {
  for (const c of chunks) {
    const d = Math.hypot(c.x - x, c.z - z), close = d < near;
    if (c.fine && d > near + 70) c.drop("fine");
    if (c.coarse && d > far + 140) c.drop("coarse");
    if (close && !c.fine) c.fine = c.build(1);
    if (!close && d < far && !c.coarse) c.coarse = c.build(4);
    if (ahead > 0 && !close && !c.fine && d < near + 35) {
      c.fine = c.build(1);
      ahead--;
    } else if (ahead > 0 && !c.coarse && d < far + 70) {
      c.coarse = c.build(4);
      ahead--;
    }
    if (c.fine) c.fine.visible = close;
    if (c.coarse) c.coarse.visible = !close && d < far;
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
      shadows = renderer.shadowMap.autoUpdate,
      meadow = [grassMesh, lawnMesh, flowerMesh].filter((m) => m?.visible);
    try {
      sea.visible = false;
      // Blades are too small to see in the water and cost a million triangles there.
      for (const m of meadow) m.visible = false;
      sky?.position.copy(mirror.position);
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      last = now;
    } finally {
      for (const m of meadow) m.visible = true;
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      sky?.position.copy(eye);
      sea.visible = true;
    }
  };
}
function seaReflectionUniforms() {
  return {
    seaImage: { value: null },
    seaProjection: { value: new T.Matrix4() },
    seaStrength: { value: 0 },
  };
}

// Share only the immutable normal texture. Each map has its own metre-space
// depth grid, water level and clock, and only the campaign renders a mirror.
let seaRipples;
function makeWaterMaterial(depths,origin,span,time,reflection=seaReflectionUniforms()) {
  const ripples = seaRipples ??= dataTexture(256, (u, v) => {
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
    transparent: true,
  });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, reflection);
    sh.uniforms.snowNow = { value: new Float32Array(1) }; // The sea stays open.
    sh.uniforms.ripples = { value: ripples };
    sh.uniforms.depths = { value: depths };
    sh.uniforms.time = time;
    sh.uniforms.depthOrigin = {value:origin};
    sh.uniforms.depthSpan = {value:span};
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
        uniform sampler2D ripples,seaImage,depths;
        uniform float time,seaStrength;
        uniform vec3 depthOrigin;
        uniform vec2 depthSpan;
        varying vec2 vSea;
        varying vec4 seaUV;`,
      )
      .replace(
        "#include <color_fragment>",
        `vec2 cell=(vSea-depthOrigin.xz)/depthSpan;
        float deep=texture2D(depths,cell).r*4.5-.5;
        vec2 slow=texture2D(ripples,vSea*.021+time*vec2(.004,-.003)).xy-.5;
        vec2 fine=texture2D(ripples,vSea*.31+time*.02).xy-.5;
        float away=length(vViewPosition),down=clamp((cameraPosition.y-depthOrigin.y)/away,.0,1.);
        // The bottom shows through clear shallows. Far off it is not drawn, so the water closes.
        float murk=max(1.-exp(-max(deep,0.)*1.5/max(.22,down)),smoothstep(120.,260.,away));
        diffuseColor.rgb=mix(vec3(.075,.17,.15),diffuseColor.rgb,smoothstep(.2,2.2,deep));
        // The last wave runs up the sand in tongues and drains back, over ground that stays wet.
        float swash=clamp(.075+.3*(texture2D(ripples,vSea*.083).x-.5)+.18*slow.y+.04*sin(time*.75+slow.x*26.),0.,.2)*(1.-smoothstep(60.,130.,away));
        deep-=swash;
        // Small waves roll in and break into foam that thins out behind them.
        float roll=fract(deep*2.6+time*.11+slow.x*2.4);
        float foam=smoothstep(.62,.98,roll)*smoothstep(1.,.985,roll)*smoothstep(.75,.08,deep);
        foam=max(foam,smoothstep(.1,.0,deep+slow.y*.12));
        foam*=smoothstep(-.12,.16,fine.x+fine.y+slow.x*.5)*(1.-smoothstep(90.,200.,away));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.84),foam);
        diffuseColor.a=max(mix(.12+.88*pow(1.-down,5.),1.,murk),foam*.9)*(swash>0.?smoothstep(-.012,.012,deep):1.);`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,.9,foam);")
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
  return material;
}

function makeWater() {
  // Depth of the water in every ground cell, from -0.5 to 4 m.
  const depths = new T.DataTexture(
    Uint8Array.from(heights, (h) => Math.max(0, Math.min(255, ((SEA + 0.03 - h + 0.5) / 4.5) * 255))),
    GW, GH, T.RedFormat);
  depths.unpackAlignment = 1;
  depths.magFilter = depths.minFilter = T.LinearFilter;
  depths.needsUpdate = true;
  const reflection = seaReflectionUniforms();
  const material = makeWaterMaterial(depths,
    new T.Vector3(MAP.x-CELL*.5,SEA+.03,MAP.z-CELL*.5),
    new T.Vector2(GW*CELL,GH*CELL),windTime,reflection);
  const sea = new T.Mesh(new T.PlaneGeometry(9000, 9000), material);
  sea.rotation.x = -pi / 2;
  sea.position.set(MAP.x + MAP.w / 2, SEA + 0.03, MAP.z + MAP.h / 2);
  sea.receiveShadow = true;
  // Before foam, wakes and windows, which are drawn over the water.
  sea.renderOrder = -1;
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
  const roadMap = { value: photoTexture(asphaltPhoto) };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { roadMap, sandMap });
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
        "#include <common>\nuniform sampler2D grainMap,roadMap,sandMap;uniform float wetness;varying vec3 vLand;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float a1=texture2D(grainMap,vLand.xz*.9).b,a2=texture2D(grainMap,vLand.xz*.05).g;
        float lane=.5+.25*(smoothstep(.02,.09,abs(abs(vMapUv.x-.5)-.13))+smoothstep(.02,.09,abs(abs(vMapUv.x-.5)-.36)));
        // Cracks run along the road, but only in worn stretches. Elsewhere the same picture gives the grain.
        float worn=smoothstep(.42,.6,texture2D(grainMap,vLand.xz*.017).g);
        vec3 tar=2.*mix(max(texture2D(roadMap,vLand.xz*.53+.31).rgb,vec3(.43)),texture2D(roadMap,vMapUv*vec2(1.7,1.9)).rgb,worn);
        diffuseColor.rgb*=tar*sqrt(tar)*(.72+a2*.6)*mix(1.,lane,.5);
        // Gravel eats into the edges.
        float rim=smoothstep(.462,.492,abs(vMapUv.x-.5)+(a1-.5)*.07+(a2-.5)*.05);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.23,.17)*1.7*texture2D(sandMap,vLand.xz*.45).rgb,rim);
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
// A driveway or track that leads from (x, z) to a road at (a, b) ends along its edge, also at an angle.
function meetRoad(geo, [x, z], [a, b], first = false) {
  const pos = geo.attributes.position,
    end = first ? 0 : pos.count - 5,
    row = first ? 5 : -5,
    L = Math.hypot(a - x, b - z),
    dx = (a - x) / L,
    dz = (b - z) / L;
  for (let i = end; i < end + 5; i++) {
    const u = pos.getX(i),
      v = pos.getZ(i);
    let t = -5;
    while (t < 5 && offRoad(u + dx * t, v + dz * t) > 3.25) t += 0.1;
    pos.setXYZ(i, u + dx * t, ground(u + dx * t, v + dz * t) + 0.045, v + dz * t);
    if (pos.count < 15) continue;
    // Keep the row before it between its neighbours.
    const p = (pos.getX(i) + pos.getX(i + row * 2)) / 2,
      q = (pos.getZ(i) + pos.getZ(i + row * 2)) / 2;
    pos.setXYZ(i + row, p, ground(p, q) + 0.09, q);
  }
  geo.computeVertexNormals();
}
let asphalt;
// A boulder left by the ice: a ball with flat faces split off it.
function fieldStone(detail) {
  const geo = new T.IcosahedronGeometry(0.5, detail), at = geo.attributes.position, v = new T.Vector3();
  const faces = Array.from({ length: 13 }, (_, i) => {
    const y = 1 - (2 * i + 1) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4;
    return [new T.Vector3(r * cos(a), y, r * sin(a)), 0.37 + lattice[i * 7] * 0.09];
  });
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).normalize();
    const r = Math.min(0.5, ...faces.map(([n, d]) => (n.dot(v) > 0.2 ? d / n.dot(v) : 1)));
    at.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  geo.computeVertexNormals();
  return geo;
}
function makeRoads() {
  asphalt = makeAsphalt();
  const gravel = looseMaterial(false);
  smoothRoads.forEach((road, i) => ribbon(road, 3.3, 0.07, gravelRoads.has(i) ? gravel : asphalt, i));
  if (selverAccess) {
    const { from, to, width } = selverAccess;
    const [x, z, halfWidth, halfDepth] = lot;
    const lotAsphalt = asphalt.clone();
    lotAsphalt.vertexColors = true;
    lotAsphalt.onBeforeCompile = asphalt.onBeforeCompile;
    const parking = ribbon([[x, z - halfDepth], [x, z + halfDepth]], halfWidth, 0.075, lotAsphalt);
    parking.name = "Selveri parkla";
    const strip = ribbon([from, to], width, 0.075, lotAsphalt);
    strip.name = "Selveri sissesõit";
    meetRoad(strip.geometry, from, to);
    // Keep the entire joint flush, including where the driveway lands between parking vertices.
    const edge = parking.geometry.attributes.position, join = strip.geometry.attributes.position, start = edge.count - 5;
    for (let i = 0; i < 5; i++) {
      const along = Math.max(0, Math.min(4, 2 * (edge.getX(start) - join.getX(i)) / halfWidth));
      const left = Math.min(3, Math.floor(along));
      join.setY(i, T.MathUtils.lerp(edge.getY(start + left), edge.getY(start + left + 1), along - left));
    }
    strip.geometry.computeVertexNormals();
    // Fade the darker lot asphalt into the street without a hard patch across the junction.
    for (const mesh of [parking, strip]) {
      const pos = mesh.geometry.attributes.position, color = [];
      for (let i = 0; i < pos.count; i++) {
        const shade = mesh === parking ? 0.28 : 0.28 + 0.72 * smooth(from[1] + 1, to[1] - 1.7, pos.getZ(i));
        color.push(shade, shade, shade);
      }
      mesh.geometry.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    }
  }
  drawTracks();
  for (const line of yardLanes) {
    const strip = ribbon(line.slice(0, 2), line[2], 0.1, gravel);
    if (offRoad(...line[1]) < 4.5) meetRoad(strip.geometry, line[0], line[1]);
  }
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
    if (gravelRoads.has(r)) return;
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
    // Edge lines, open wherever another road joins.
    const side = road.map(([x, z], i) => {
      const [a, b] = road[Math.max(0, i - 1)], [p, q] = road[Math.min(road.length - 1, i + 1)], L = Math.hypot(p - a, q - b) || 1;
      return [x, z, -(q - b) / L, (p - a) / L];
    });
    for (let i = 1; i < side.length; i++) {
      const [a, b] = [side[i - 1], side[i]], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, room = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 6;
      if (smoothRoads.some((other, o) => o !== r && other.some(([u, v]) => Math.hypot(u - mx, v - mz) < room))) continue;
      const n = Math.ceil(room - 6);
      for (const f of [-2.86, 2.74])
        for (let t = 0; t <= n; t++)
          for (const off of [f, f + 0.12]) {
            const at = (k) => a[k] + ((b[k] - a[k]) * t) / n, u = at(0) + at(2) * off, v = at(1) + at(3) * off;
            dash.push(u, ground(u, v) + 0.07 + r * 0.004, v);
            if (t && off > f) {
              const k = dash.length / 3 - 4;
              const [x, z] = selverAccess?.to ?? [Infinity, Infinity];
              const atDriveway = Math.abs(u - x) < (selverAccess?.width ?? 0) + 0.5 && v < z && v > z - 4;
              if (!atDriveway) index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
            }
          }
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
  const stone = fieldStone(1);
  smoothRoads.forEach((road, r) => {
    let run = 0;
    const previous = {};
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
          // The skipped stones still take their random numbers, so that nothing else moves.
          const gate = onTrack(u, v) < 3 || paved(u, v) || lots.some((one) => Math.hypot(one.x - u, one.z - v) < 24);
          previous[side] = gate ? null : wallStone(u, v, previous[side]);
          const luck = Array.from({ length: 10 }, lrnd);
          if (gate) continue;
          // Seat all three courses on one footing even on a slope. Keep the
          // stagger within the lower stone's shoulder at the end of a run.
          const footing = ground(u, v);
          for (let k = 0; k < 3; k++) {
            const a = luck[k], b = luck[k + 3], c = luck[k + 6], g = 0.42 + a * 0.3, along = (k % 2) * 0.18 + (b - 0.5) * 0.08, out = (c - 0.5) * 0.1;
            const px = u + dx * along - dz * out, pz = v + dz * along + dx * out;
            fixed(stone, new T.Color(g * (1 + 0.1 * c), g * (0.96 + (c < 0.25 ? 0.1 : 0)), g * (0.92 - 0.12 * b)),
              px, footing - ground(px, pz) + 0.12 + k * 0.285, pz, 0.76 + b * 0.22, 0.47 + a * 0.09, 0.62 - k * 0.07 + c * 0.16,
              -Math.atan2(dz, dx) + (a - 0.5) * 0.7 + (b < 0.5 ? pi : 0), surfaces.stone);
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
  for (let i = 0; i < 1500 * WORLD_SCALE ** 2; i++) {
    const x = MAP.x + lrnd() * MAP.w,
      z = MAP.z + lrnd() * MAP.h,
      w = 0.4 + lrnd() ** 3 * 2.6;
    if (
      sample(shoreGap, x, z) < -3 ||
      offRoad(x, z) < 6 ||
      paved(x, z) ||
      obstacles.some(([p, q, e, f]) => Math.abs(p - x) < e + w && Math.abs(q - z) < f + w) ||
      places.some(([p, q]) => Math.hypot(p - x, q - z) < 30)
    )
      continue;
    const onWay = onTrack(x, z) < 1.8 + w;
    // Pebbles roll away under the wheels.
    if (w > 0.7 && !onWay) solidStone(x, z, w * 0.42);
    const g = 0.45 + lrnd() * 0.3;
    (onWay ? () => {} : fixed)(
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
function ownRandom(n) {
  // A separate sequence, so new branches never move the trees themselves.
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
function leafAtlas() {
  // Four plant pictures in a 2 by 2 grid: pine, spruce, birch, juniper.
  const rand = ownRandom(4711), size = lite ? 1024 : 2048;
  return canvasTexture(size, size, (g) => {
    g.scale(size / 1024, size / 1024);
    g.lineCap = "round";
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
    const stroke = (x, y, u, v, width, colour) => {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.stroke();
    };
    cell(0, 0, () => {
      // Pine: twigs spread from the middle, long needles point forward along each.
      for (let k = 0; k < 17; k++) {
        const a = k * 2.4 + rand() * 0.5, long = 80 + rand() * 140, bend = (rand() - 0.5) * 0.7;
        let x = 0, y = 0;
        for (let i = 0; i < 26; i++) {
          const d = a + (bend * i) / 26, u = x + (cos(d) * long) / 26, v = y + (sin(d) * long) / 26, f = i / 26;
          stroke(x, y, u, v, 3 - f * 1.6, tone(24, 30, 17));
          for (let n = 0; n < 4; n++) {
            const side = d + (rand() < 0.5 ? -1 : 1) * (0.2 + rand() * 0.6), L = 20 + rand() * 24;
            stroke(u, v, u + cos(side) * L, v + sin(side) * L, 1.5, tone(78 + rand() * 26, 26 + rand() * 12, 12 + f * 9 + rand() * 17));
          }
          x = u;
          y = v;
        }
      }
    });
    cell(1, 0, () => {
      // Spruce: a bough with its stem at the bottom and side twigs that thin out.
      stroke(0, 252, 0, -235, 4, tone(26, 26, 15));
      for (let k = 0; k < 19; k++) {
        const y = 232 - k * 24.5, w = (1 - k / 20) ** 0.8 * (150 + rand() * 90) + 14;
        for (const side of [-1, 1]) {
          const rise = 0.55 + rand() * 0.35, n = Math.ceil(w / 4.2);
          for (let i = 0; i < n; i++) {
            const f = i / n, x = side * f * w, v = y - f * w * rise + f * f * w * 0.16;
            if (i % 3 === 0) stroke(x, v, side * (f + 3 / n) * w, v - (3 * w * rise) / n, 1.8, tone(27, 28, 16));
            for (let j = 0; j < 6; j++)
              stroke(x, v, x + side * (3 + rand() * 12), v + (j % 2 ? 1 : -1) * (4 + rand() * 10), 1.8,
                tone(92 + rand() * 26, 24 + rand() * 12, 10 + f * 11 + rand() * 13));
          }
        }
      }
    });
    cell(0, 1, () => {
      // Birch: thin twigs hang down with small leaves along them.
      for (let k = 0; k < 46; k++) {
        let x = (rand() - 0.5) * 380, y = -225 + rand() * 330;
        const long = 60 + rand() * 90, sway = (rand() - 0.5) * 2.2, n = Math.ceil(long / 9);
        for (let i = 0; i < n; i++) {
          const u = x + sway * 9 + (rand() - 0.5) * 2, v = y + 9;
          stroke(x, y, u, v, 1.3, tone(20, 22, 20));
          for (let j = 0; j < 2; j++) {
            g.save();
            g.translate(u + (rand() - 0.5) * 24, v + (rand() - 0.3) * 12);
            g.rotate(rand() * 6.28);
            g.fillStyle = tone(66 + rand() * 24, 36 + rand() * 12, 17 + rand() * 25);
            g.beginPath();
            g.moveTo(-10, 0);
            g.quadraticCurveTo(-3, -9, 11, 0);
            g.quadraticCurveTo(-3, 9, -10, 0);
            g.fill();
            g.restore();
          }
          x = u;
          y = v;
        }
      }
    });
    cell(1, 1, () => {
      for (let k = 0; k < 2200; k++) {
        const a = rand() * 6.28, r = Math.sqrt(rand()) * 205, x = cos(a) * r, y = sin(a) * r;
        stroke(x, y, x + (rand() - 0.5) * 22, y - 12 - rand() * 26, 2.2, tone(96 + rand() * 30, 22, 11 + rand() * 21));
      }
    });
  });
}
function barkTexture() {
  // Birch: grey tone for both colour and bumps, with thin dark lines.
  const map = dataTexture(256, (u, v) => {
    const grit = noise(u * 64, v * 64, 64) * 0.16,
      line = smooth(0.7, 0.8, noise(u * 8, v * 64, 64)) * smooth(0.45, 0.6, noise(u * 16 + 3, v * 8, 16)),
      scar = smooth(0.74, 0.86, noise(u * 8 + 40, v * 6 + 9, 64)),
      tone = 0.86 + grit - Math.max(line * 0.6, scar * 0.74);
    return [tone, tone, tone, 1];
  });
  map.wrapT = T.MirroredRepeatWrapping;
  return map;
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
        float landAt(vec2 p){vec2 q=clamp((p-vec2(${glsl(MAP.x)},${glsl(MAP.z)}))/${glsl(CELL)},vec2(0.),vec2(${glsl(GW - 1.01)},${glsl(GH - 1.01)}));ivec2 i=ivec2(q);vec2 f=fract(q);
          return mix(mix(texelFetch(heightMap,i,0).r,texelFetch(heightMap,i+ivec2(1,0),0).r,f.x),mix(texelFetch(heightMap,i+ivec2(0,1),0).r,texelFetch(heightMap,i+ivec2(1,1),0).r,f.x),f.y);}
        vec4 toneAt(vec2 p){vec4 c=texture2D(tintMap,((p-vec2(${glsl(MAP.x)},${glsl(MAP.z)}))/${glsl(CELL)}+.5)/vec2(${glsl(GW)},${glsl(GH)}));c.rgb*=c.rgb;return c;}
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
        "#include <map_fragment>",
        `#include <map_fragment>
        #ifdef USE_MAP
          // Thin needles fade out in the small versions of the picture. This keeps far crowns full.
          vec2 dots=vec2(textureSize(map,0)),dx=dFdx(vMapUv)*dots,dy=dFdy(vMapUv)*dots;
          diffuseColor.a*=1.+.22*clamp(.5*log2(max(dot(dx,dx),dot(dy,dy))),0.,6.);
        #endif`,
      )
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
          // The soft normals would turn whole branches white against the sun.
          reflectedLight.directSpecular*=.1;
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
  const c = [], uv = g.attributes.uv;
  for (let i = 0; i < g.attributes.position.count; i++) {
    c.push(...col);
    uv.setY(i, uv.getY(i) * L * 9);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  return g;
}
function stem(path, sides, turns, up = 9) {
  // A smooth round trunk through [x, y, z, radius, colour] points. The bark repeats every metre or so.
  const at = [], n = [], uv = [], c = [];
  const corner = ([x, y, z, r, tone], i) => {
    const a = (i / sides) * 6.283185;
    at.push(x + cos(a) * r, y, z + sin(a) * r);
    n.push(cos(a), 0.05, sin(a));
    uv.push((i / sides) * turns, y * up);
    c.push(...tone);
  };
  for (let k = 0; k + 1 < path.length; k++)
    for (let i = 0; i < sides; i++)
      for (const [p, j] of [[k, i], [k + 1, i], [k + 1, i + 1], [k, i], [k + 1, i + 1], [k, i + 1]]) corner(path[p], j);
  const g = new T.BufferGeometry();
  for (const [name, list, size] of [["position", at, 3], ["normal", n, 3], ["uv", uv, 2], ["color", c, 3]])
    g.setAttribute(name, new T.Float32BufferAttribute(list, size));
  return g;
}
function bough(y, a, long, wide, droop, lift, dark, parts = 2) {
  // A spruce branch: it sinks under its weight, turns up at the tip and hangs down at the sides.
  const g = new T.PlaneGeometry(1, 1, lite ? 1 : 2, parts).toNonIndexed(), c = [], out = [cos(a), sin(a)];
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const side = p.getX(i), f = p.getY(i) + 0.5, w = side * wide, d = f * long;
    p.setXYZ(i, out[0] * d - out[1] * w, y - droop * f + lift * f * f - Math.abs(w) * 0.7, out[1] * d + out[0] * w);
    const v = new T.Vector3(out[0] * 0.55 - out[1] * side * 0.9, 0.75, out[1] * 0.55 + out[0] * side * 0.9).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    uv.setXY(i, (1.01 + uv.getX(i) * 0.98) / 2, (1.01 + uv.getY(i) * 0.98) / 2);
    const shade = dark * (0.42 + 0.58 * f);
    c.push(shade, shade, shade);
  }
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
  const rand = ownRandom(1931);
  const grey = [0.3, 0.235, 0.185],
    rust = [0.72, 0.36, 0.17],
    white = [0.86, 0.84, 0.79],
    twig = [0.3, 0.23, 0.2];
  const blend = (p, q, f) => p.map((v, i) => v + (q[i] - v) * f);
  const trunk = (bend, thick, top, colour, sides = 10, turns = 1, up = 5.5) => {
    // Wider at the root, thin at the top, and never quite straight.
    const path = [];
    for (const y of [-0.03, 0, 0.018, 0.05, 0.14, 0.26, 0.38, 0.5, 0.62, 0.75, 0.87, top])
      path.push([sin(y * 5.2) * bend, y, sin(y * 3.7 + 1) * bend - 0.84 * bend,
        thick * (1 - (y / top) * 0.9) * (1 + 0.55 * Math.max(0, 1 - Math.max(0, y) / 0.05) ** 2), colour(y)]);
    return { path, geometry: stem(path, sides, turns, up) };
  };
  const on = (path, y) => {
    const k = Math.max(1, path.findIndex((q) => q[1] >= y)), p = path[k - 1], q = path[k], f = (y - p[1]) / (q[1] - p[1]);
    return [p[0] + (q[0] - p[0]) * f, y, p[2] + (q[2] - p[2]) * f];
  };
  // All trees are one unit tall and scaled per instance.
  // Pine: grey plates below, red bark above, and needles in separate clouds at the branch ends.
  const pineTrunk = trunk(0.013, 0.0195, 0.95, (y) => blend(grey, rust, smooth(0.3, 0.56, y)));
  pine.wood.push(pineTrunk.geometry);
  const cloud = (x, y, z, r, n, dark) => {
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + rand(), d = r * 0.5 * Math.sqrt((k + 0.4) / n);
      const g = card(x + cos(a) * d, y + (rand() - 0.4) * r * 0.45, z + sin(a) * d, r * 1.75, r * 1.5, a, -1.15 + rand() * 0.95, 0,
        [x, y - r * 0.45, z, r * 1.15], rand() * 6);
      const c = g.attributes.color;
      for (let i = 0; i < c.array.length; i++) c.array[i] *= dark;
      pine.leaf.push(g);
    }
  };
  for (let i = 0; i < 13; i++) {
    const t = i / 13, y = 0.53 + t * 0.4, a = i * 2.4 + rand() * 0.5, r = (0.205 - t * 0.125) * (0.7 + rand() * 0.45);
    const from = on(pineTrunk.path, y - 0.03), mid = [from[0] + cos(a) * r * 0.55, y + 0.004, from[2] + sin(a) * r * 0.55],
      end = [from[0] + cos(a + 0.25) * r, y + 0.035 + rand() * 0.015, from[2] + sin(a + 0.25) * r];
    pine.wood.push(limb(from, mid, 0.0062 - t * 0.003, 0.0042 - t * 0.002, rust, 5), limb(mid, end, 0.0042 - t * 0.002, 0.0014, rust, 4));
    cloud(...end, 0.062 + (1 - t) * 0.018, 5, 0.86 + t * 0.14);
    if (i % 3 !== 1) cloud(mid[0] + sin(a) * 0.03, mid[1] + 0.026, mid[2] - cos(a) * 0.03, 0.056, 4, 0.74 + t * 0.2);
  }
  cloud(...on(pineTrunk.path, 0.94), 0.062, 5, 1);
  // Dead branches stay on the shaded part of the trunk.
  for (let i = 0; i < 7; i++) {
    const y = 0.22 + i * 0.045, a = i * 2.1 + 1, L = 0.02 + rand() * 0.055, from = on(pineTrunk.path, y);
    pine.wood.push(limb(from, [from[0] + cos(a) * L, y - 0.004 + rand() * 0.012, from[2] + sin(a) * L], 0.0028, 0.0008, twig, 4));
  }
  const spruceTrunk = trunk(0.003, 0.019, 0.985, () => blend(grey, rust, 0.12), 8);
  spruce.wood.push(spruceTrunk.geometry);
  for (let ring = 0; ring < 19; ring++) {
    const t = ring / 19, base = 0.1 + t * 0.85, n = ring < 14 ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const long = (0.2 * (1 - t) ** 0.82 + 0.024) * (0.74 + rand() * 0.42);
      spruce.leaf.push(
        bough(base + (rand() - 0.5) * 0.026, (i / n) * 6.283 + ring * 0.8 + rand() * 0.45, long, long * 0.86 + 0.012,
          long * (0.62 - t * 0.75), long * 0.22, 0.72 + 0.28 * t),
      );
    }
  }
  for (const turn of [0, 1.57]) spruce.leaf.push(card(0, 0.955, 0, 0.045, 0.1, turn, 0, 1, [0, 0.9, 0, 0.1]));
  // Bare dead twigs under the lowest boughs.
  for (let i = 0; i < 6; i++) {
    const y = 0.035 + i * 0.013, a = i * 2.3;
    spruce.wood.push(limb([0, y, 0], [cos(a) * 0.06, y - 0.006, sin(a) * 0.06], 0.0022, 0.0006, twig, 4));
  }
  // Birch: branches climb, then their thin twigs hang.
  const birchTrunk = trunk(0.016, 0.0145, 0.95, (y) => blend([0.4, 0.37, 0.34], white, smooth(0.0, 0.07, y)), 10, 2, 9);
  birch.wood.push(birchTrunk.geometry);
  for (let i = 0; i < 19; i++) {
    const t = i / 19, y = 0.3 + t * 0.62, a = i * 2.4 + rand() * 0.6, r = 0.19 * sin(0.5 + t * 2.35) * (0.62 + rand() * 0.5);
    const from = on(birchTrunk.path, y - 0.05), end = [from[0] + cos(a) * r, y + 0.03, from[2] + sin(a) * r];
    birch.wood.push(limb(from, end, 0.0046 - t * 0.0022, 0.0008, t < 0.5 ? [0.5, 0.45, 0.4] : twig, 4));
    for (const f of [0.52, 0.98])
      for (let k = 0; k < 3; k++)
        birch.leaf.push(
          card(from[0] + (end[0] - from[0]) * f + (rand() - 0.5) * 0.035, from[1] + (end[1] - from[1]) * f - 0.042, from[2] + (end[2] - from[2]) * f + (rand() - 0.5) * 0.035,
            0.13 + rand() * 0.05, 0.13 + rand() * 0.05, a + k * 1.05, (rand() - 0.5) * 0.7, 2, [0, 0.6, 0, 0.26], (rand() - 0.5) * 2),
        );
  }
  for (const turn of [0, 1.05, 2.1]) birch.leaf.push(card(0, 0.93, 0, 0.12, 0.14, turn, 0, 2, [0, 0.62, 0, 0.3]));
  juniper.wood.push(limb([0, -0.05, 0], [0, 0.4, 0], 0.03, 0.01, grey, 5));
  for (let i = 0; i < 24; i++) {
    const t = i / 24, a = i * 2.4, r = 0.19 * (1 - t) * (0.7 + rand() * 0.6);
    juniper.leaf.push(card(cos(a) * r, 0.16 + t * 0.64, sin(a) * r, 0.36 - t * 0.17, 0.42, a, (rand() - 0.5) * 0.3, 3, [0, 0.35, 0, 0.5]));
  }
  // Tapered roots join the trunk mesh, keeping the same draw calls.
  if (!lite)
    for (const tree of [pine, spruce, birch])
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3, r = 0.05 + 0.016 * sin(i * 5);
        tree.wood.push(limb([cos(a) * 0.01, 0.026, sin(a) * 0.01], [cos(a) * r, -0.007, sin(a) * r], 0.0115, 0.0025, tree === birch ? [0.4, 0.37, 0.34] : grey, 5));
      }
  return [pine, spruce, birch, juniper].map((t) => ({
    wood: join(t.wood),
    leaf: join(t.leaf),
  }));
}
// Ferns and berry plants at the foot of nearby forest trees.
const underPlants = [], UNDER = 27;
function makeUnderPlants() {
  const rand = ownRandom(77);
  const pictures = canvasTexture(1024, 1024, (g) => {
    g.lineCap = "round";
    // Fern frond, stem at the bottom.
    g.save();
    g.translate(256, 508);
    // Leaflets with gaps between them: long in the middle, short at the foot and the tip.
    for (let k = 0; k < 25; k++) {
      const f = k / 25, y = -40 - k * 17.4, long = 215 * Math.min(1, 0.45 + f * 2.4) * (1 - f) ** 0.8 + 8, thick = 8.5 - f * 4;
      for (const side of [-1, 1]) {
        g.fillStyle = `hsl(${84 + rand() * 16},${38 + rand() * 10}%,${20 + rand() * 11}%)`;
        g.beginPath();
        g.moveTo(0, y + thick);
        const n = Math.max(3, Math.round(long / 13));
        // Toothed on both edges, bent towards the tip.
        for (const edge of [1, -1])
          for (let i = 0; i <= n; i++) {
            const u = edge > 0 ? i / n : 1 - i / n, half = thick * (1 - u * 0.8);
            for (const tooth of edge > 0 ? [1.25, 0.55] : [0.55, 1.25]) g.lineTo(side * long * Math.min(1, u + 0.4 / n), y - long * 0.3 * u * u + edge * half * tooth);
          }
        g.fill();
      }
    }
    g.strokeStyle = "hsl(70,30%,24%)";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -480);
    g.stroke();
    g.restore();
    // Blueberry twigs.
    g.save();
    g.translate(768, 508);
    for (let k = 0; k < 34; k++) {
      let x = (rand() - 0.5) * 300, y = 0;
      const lean = (rand() - 0.5) * 5, high = 26 + rand() * 24;
      for (let i = 0; i < high; i++) {
        const u = x + lean + (rand() - 0.5) * 5, v = y - 9;
        g.strokeStyle = "hsl(60,28%,22%)";
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(u, v);
        g.stroke();
        if (i > 5) {
          g.save();
          g.translate(u + (rand() - 0.5) * 34, v);
          g.rotate(rand() * 6.28);
          g.fillStyle = rand() < 0.035 ? "hsl(232,34%,27%)" : `hsl(${78 + rand() * 26},${34 + rand() * 12}%,${17 + rand() * 17}%)`;
          g.beginPath();
          g.ellipse(0, 0, 12, 7, 0, 0, 7);
          g.fill();
          g.restore();
        }
        x = u;
        y = v;
      }
    }
    g.restore();
  });
  const fern = [], berry = [];
  for (let i = 0; i < 11; i++) {
    const g = bough(0, i * 0.571 + rand() * 0.4, 0.6 + rand() * 0.35, 0.3, -1.05 - rand() * 0.5, -0.95 - rand() * 0.4, 1, 5), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) - 0.5);
    fern.push(g);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = 0.3 * Math.sqrt(i / 8);
    berry.push(card(cos(a) * r, 0.16, sin(a) * r, 0.52, 0.38, a, (rand() - 0.5) * 0.4, 1, [0, -0.2, 0, 0.6]));
  }
  const material = plantMaterial(
    { map: pictures, alphaTest: 0.42, vertexColors: true, alphaToCoverage: true },
    {
      vertex: `vec3 up=vec3(instanceMatrix[3]);transformed*=1.-smoothstep(${glsl(UNDER - 8)},${glsl(UNDER - 1)},distance(up.xz,viewer.xz));
      transformed.x+=sin(time*1.7+up.x+up.z*2.)*.035*position.y;`,
      glow: 0.8,
    },
    "under",
  );
  // What lies on the ground: cushions of moss, fallen branches and old stumps.
  const lump = (g, tone, spread = 0.25) => {
    g = g.toNonIndexed();
    const c = [];
    for (let i = 0; i < g.attributes.position.count; i++) c.push(...tone.map((v) => v * (1 - spread + rand() * 2 * spread)));
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    return g;
  };
  const stick = (r, long, x, z, turn, tone) => {
    const g = new T.CylinderGeometry(r * 0.4, r, long, 3, 4, true), p = g.attributes.position, bend = 0.5 + rand();
    // A crooked branch, flat on the ground.
    for (let i = 0; i < p.count; i++) {
      const f = p.getY(i) / long + 0.5;
      p.setZ(i, p.getZ(i) + (sin(f * 5 * bend) * 0.07 + f * f * 0.12) * long);
    }
    return lump(g.rotateZ(1.571).rotateY(turn).translate(x, r * 0.7 + 0.02, z), tone);
  };
  const cushion = (r, x, z) => {
    const g = new T.SphereGeometry(r, 9, 2, 0, 6.284, 0, 1.6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), wave = 1 + 0.16 * sin(a * 3 + r * 40) + 0.09 * sin(a * 5 + x * 9);
      p.setXYZ(i, p.getX(i) * wave + x, p.getY(i) * 0.26 * wave, p.getZ(i) * wave * 0.9 + z);
    }
    g.computeVertexNormals();
    return lump(g, [0.06, 0.088, 0.024], 0.4);
  };
  const grey = [0.13, 0.105, 0.08], brown = [0.09, 0.055, 0.032];
  const moss = [cushion(0.36, 0, 0), cushion(0.24, 0.3, 0.14), cushion(0.2, -0.16, 0.3), cushion(0.12, 0.05, -0.42)];
  const branches = [stick(0.024, 1.25, 0, 0, 0.3, grey), stick(0.013, 0.6, 0.3, 0.12, 1, grey), stick(0.012, 0.5, -0.2, -0.16, -0.5, brown), stick(0.01, 0.4, 0.1, 0.42, 2.1, brown), stick(0.009, 0.34, -0.45, 0.3, 0.9, brown)];
  const stump = [
    lump(new T.CylinderGeometry(0.13, 0.2, 0.34, 10, 1, true).translate(0, 0.13, 0), brown, 0.45),
    lump(new T.CircleGeometry(0.13, 10).rotateX(-1.571).translate(0, 0.3, 0), [0.26, 0.19, 0.11], 0.2),
    cushion(0.17, 0.18, 0.1),
  ];
  const ground = plantMaterial(
    { vertexColors: true, roughness: 1 },
    { vertex: `transformed*=1.-smoothstep(${glsl(UNDER - 6)},${glsl(UNDER - 1)},distance(instanceMatrix[3].xz,viewer.xz));` },
    "litter",
  );
  for (const parts of [fern, berry, moss, branches, stump]) {
    const obj = new T.InstancedMesh(join(parts), underPlants.length < 2 ? material : ground, 420);
    obj.count = 0;
    obj.frustumCulled = false;
    obj.receiveShadow = true;
    scene.add(obj);
    underPlants.push(obj);
  }
}
function placeUnderPlants(near) {
  const count = [0, 0, 0, 0, 0];
  for (const t of near)
    for (let k = 0; k < 8; k++) {
      // The tree's own turn decides everything, so plants stay where they were.
      const f = (t.turn * (3.7 + k * 2.3)) % 1, a = f * 6.283, r = 0.8 + ((t.turn * (7.1 + k)) % 1) * (k < 4 ? 1.8 : 2.6);
      const x = t.x + cos(a) * r, z = t.z + sin(a) * r, kind = k < 4 ? (f > 0.62 ? 0 : 1) : f < 0.55 ? 2 : f < 0.93 ? 3 : 4;
      if (sample(forest, x, z) < 0.28 || count[kind] >= 420) continue;
      tmp.position.set(x, ground(x, z) - 0.02, z);
      tmp.rotation.set(0, a * 3, 0);
      tmp.scale.setScalar(0.72 + ((f * 17) % 1) * 0.6);
      tmp.updateMatrix();
      underPlants[kind].setMatrixAt(count[kind]++, tmp.matrix);
    }
  underPlants.forEach((obj, i) => {
    obj.count = lite ? 0 : count[i];
    obj.instanceMatrix.needsUpdate = true;
  });
}
const treeCells = new Map(),
  nearTrees = [];
let treeSpot = null,
  treeTotal = 0;
function makeTrees() {
  const list = [],
    models = treeModels(),
    leaves = leafAtlas(),
    barks = [photoTexture(barkPhoto), barkTexture()];
  makeUnderPlants();
  // Where the shared sequence stood when the forest was first planted.
  lookSeed = 814465738;
  for (let j = 0; j < MAP.h / 4.6; j++)
    for (let i = 0; i < MAP.w / 4.6; i++) {
      const x = MAP.x + (i + lrnd()) * 4.6,
        z = MAP.z + (j + lrnd()) * 4.6,
        roll = lrnd(),
        kind = lrnd(),
        size = lrnd();
      const c = sample(shoreGap, x, z);
      if (c < 7 || offRoad(x, z) < 6.6 || onTrack(x, z) < 3.6 || onField(x, z)) continue;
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
        (x > takeOff[0] && x < takeOff[1] && Math.abs(z - runway[1]) < 13) ||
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
  list.push(...yardTrees.map((one) => ({ ...one, y: ground(one.x, one.z) })));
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
  const woodMaterials = barks.map((map) => new T.MeshStandardMaterial({ color: new T.Color().setScalar(map === barks[0] ? 1.5 : 1), vertexColors: true, roughness: 0.95, map, bumpMap: map, bumpScale: 2.2 }));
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
      new T.Mesh(tree.wood, new T.MeshLambertMaterial({ vertexColors: true, map: barks[i === 2 ? 1 : 0] })),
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
      float broad=position.x*(.86+.3*fract(kind.z));
      transformed=spot+vec3(face.y*broad,position.y,-face.x*broad)*kind.x*hide;`,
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
  // The flat trees cast into the wide shadow map, turned to face the sun.
  const farDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: atlas.texture, alphaTest: 0.36, side: T.DoubleSide });
  farDepth.onBeforeCompile = (sh) => {
    sh.uniforms.lodCentre = lodCentre;
    sh.vertexShader = "attribute vec3 spot;attribute vec3 kind;uniform vec2 lodCentre;\n" + sh.vertexShader
      .replace("#include <uv_vertex>", `#include <uv_vertex>
        vMapUv.x=(vMapUv.x*(mod(kind.z,2.)<1.?1.:-1.)+(mod(kind.z,2.)<1.?0.:1.)+kind.y)/4.;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec2 face=normalize(vec2(${glsl(SUN.x)},${glsl(SUN.z)}));
        transformed=spot+vec3(face.y*position.x,position.y,-face.x*position.x)*kind.x*step(${glsl(TREE_NEAR)},distance(spot.xz,lodCentre));`);
  };
  for (const area of areas.values()) {
    const g = new T.InstancedBufferGeometry();
    g.index = quad.index;
    Object.assign(g.attributes, quad.attributes);
    g.setAttribute("spot", new T.InstancedBufferAttribute(new Float32Array(area.flatMap((t) => [t.x, t.y, t.z])), 3));
    g.setAttribute("kind", new T.InstancedBufferAttribute(new Float32Array(area.flatMap((t) => [t.h, t.type, t.turn])), 3));
    g.instanceCount = area.length;
    const box3 = new T.Box3().setFromPoints(area.map((t) => new T.Vector3(t.x, t.y + 6, t.z)));
    g.boundingSphere = box3.getBoundingSphere(new T.Sphere());
    g.boundingSphere.radius += 12;
    const obj = new T.Mesh(g, farMaterial);
    obj.receiveShadow = false;
    obj.castShadow = obj.userData.still = true;
    obj.customDepthMaterial = farDepth;
    scene.add(obj);
  }
  for (const [i, m] of models.entries()) {
    const pair = [
      new T.InstancedMesh(m.wood, woodMaterials[i === 2 ? 1 : 0], 420),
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
// Round the player, or round the camera of the film and the main menu.
function updateTrees(x = s.x, z = s.y) {
  lodCentre.value.set(x, z); // Also when the trees stand: a film frame puts the old centre back.
  if (treeSpot && Math.hypot(treeSpot[0] - x, treeSpot[1] - z) < 4) return;
  treeSpot = [x, z];
  const count = [0, 0, 0, 0],
    low = [],
    a = Math.floor(x / 24),
    b = Math.floor(z / 24);
  for (let j = b - 2; j <= b + 2; j++)
    for (let i = a - 2; i <= a + 2; i++)
      for (const t of treeCells.get(i + ":" + j) || []) {
        if (Math.hypot(t.x - x, t.z - z) >= TREE_NEAR || count[t.type] >= 420)
          continue;
        tmp.position.set(t.x, t.y, t.z);
        // No two trees lean or spread alike.
        const broad = t.h * (0.86 + 0.3 * (t.turn % 1));
        tmp.rotation.set(sin(t.turn * 5) * 0.035, t.turn, sin(t.turn * 9) * 0.035);
        tmp.scale.set(broad, t.h, broad);
        if (Math.hypot(t.x - x, t.z - z) < UNDER + 4) low.push(t);
        tmp.updateMatrix();
        for (const obj of nearTrees[t.type])
          obj.setMatrixAt(count[t.type], tmp.matrix);
        count[t.type]++;
      }
  placeUnderPlants(low);
  nearTrees.forEach((pair, i) => {
    for (const obj of pair) {
      obj.count = count[i];
      obj.instanceMatrix.needsUpdate = true;
    }
  });
}

// ---- Grass and flowers wrap around the camera, so the count never grows ----
let grassMesh, lawnMesh, flowerMesh;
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
  const blades = (span, key) =>
    plantMaterial(
      { color: 0xffffff },
      {
        head: "attribute vec3 spot;attribute vec2 tip;varying vec3 vBlade;",
        vertex: `${wrap(span)}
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
      key,
    );
  grassMesh = build(geo, 27000, 84, blades(84, "grass"));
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
  // Four times as dense around the player, thinner further away, where the photograph of the ground is enough.
  grassMesh.userData.count = geo.instanceCount = 17000;
  const close = new T.InstancedBufferGeometry();
  Object.assign(close.attributes, geo.attributes);
  close.instanceCount = 12000;
  lawnMesh = new T.Mesh(close, blades(30, "lawn"));
  tintBlade(lawnMesh.material, "diffuseColor.rgb*=vBlade;");
  lawnMesh.frustumCulled = false;
  lawnMesh.receiveShadow = true;
  lawnMesh.userData.count = 12000;
  scene.add(lawnMesh);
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
          +lightTint*(lit*weight*(.07+.36*forward));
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
        vec2 q=vUv-.5;c*=1.-dot(q,q)*.34;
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
  showGround(s.x, s.y, lite ? 85 : 125, craft?.air && !lite ? 760 : 470);
}
