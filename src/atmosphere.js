// One long island summer day takes ten minutes of riding. Only elapsed time is
// stored; the forecast, stars and tides of light regenerate from it on reload.
const { setupAtmosphere, atmosphereTick, islandTime } = (() => {
  const smooth = T.MathUtils.smoothstep;
  const hour = () => (15 + 1 / 3 + (s.islandSeconds || 0) / 25) % 24;
  let seed = 8917;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let weather = "Selge",
    update;
  function islandTime() {
    const min = Math.floor(hour() * 60);
    return (
      [Math.floor(min / 60), min % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":") +
      " · " +
      weather
    );
  }

  // Keep the cloud cubemap made by look.js. Sample it in linear space
  // before the existing bloom, filmic tone mapping and color correction.
  function skyDome() {
    const uniforms = {
      clouds: { value: scene.background },
      lunar: { value: new T.Vector3() },
      horizon: { value: scene.fog.color },
      daylight: { value: 1 },
      overcast: { value: 0 },
      sunset: { value: 0 },
      moonPower: { value: 0 },
    };
    const sky = new T.Mesh(
      new T.SphereGeometry(540, 36, 22),
      new T.ShaderMaterial({
        uniforms,
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `
        varying vec3 dir;
        void main(){
          dir=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader: `
      varying vec3 dir;
      uniform samplerCube clouds;
      uniform vec3 lunar,horizon;
      uniform float daylight,overcast,sunset,moonPower;
      void main(){
        vec3 n=normalize(dir);
        vec3 day=textureCube(clouds,n).rgb;
        float h=smoothstep(.01,.6,n.y);
        float light=dot(day,vec3(.2126,.7152,.0722));
        vec3 night=mix(horizon,vec3(.004,.006,.02),h)*(.87+min(light,1.)*.22);
        vec3 sky=mix(night,day,daylight);
        vec3 dusk=mix(horizon,vec3(.058,.034,.15),sqrt(h))*(.6+min(light,1.));
        sky=mix(sky,dusk,sunset*.94);
        vec3 grey=mix(horizon,vec3(.085,.12,.19)*(.12+daylight),h)*(.63+min(light,1.)*.7);
        sky=mix(sky,grey,overcast);
        float moon=max(0.,dot(n,lunar));
        sky+=moonPower*vec3(.21,.41,.76)*pow(moon,100.)*.33;
        float disc=smoothstep(.9992,.99932,moon);
        float shade=smoothstep(.99916,.99927,dot(n,normalize(lunar+vec3(.03,.012,0.))));
        sky=mix(sky,vec3(2.5,2.1,1.55),moonPower*disc*(1.-shade));
        gl_FragColor=vec4(sky,1.);
      }`,
      }),
    );
    scene.background = null;
    sky.renderOrder = -10;
    scene.add(sky);
    const points = [];
    for (let i = 0; i < 1650; i++) {
      const a = random() * Math.PI * 2,
        y = 0.055 + random() * 0.94,
        r = Math.sqrt(1 - y * y);
      points.push(261 * r * Math.cos(a), 261 * y, 261 * r * Math.sin(a));
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    const stars = new T.Points(
      geo,
      new T.PointsMaterial({
        color: 0xd9edff,
        size: 1.55,
        sizeAttenuation: false,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: T.AdditiveBlending,
      }),
    );
    sky.add(stars);
    return { sky, stars, uniforms };
  }

  function lampTexture() {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = 128;
    const ctx = sheet.getContext("2d");
    const radial = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, color] of [
      [0, "#fffada"],
      [0.18, "#ffecacaa"],
      [0.55, "#ffca663d"],
      [1, "#ffbd5200"],
    ])
      radial.addColorStop(at, color);
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(sheet);
  }

  function lights() {
    const additive = {
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    };
    const halo = lampTexture();
    // A single unshadowed moving light follows the player across hills,
    // whether on foot, on a bicycle or driving. No extra light per car.
    const headlamp = new T.SpotLight(0xffedc4, 0, 22, 0.58, 0.68, 1.65);
    scene.add(headlamp, headlamp.target);
    paneMaterial.emissive.set(0xffbd63);
    paneMaterial.emissiveIntensity = 0;
    const signs = new Map(),
      reflections = new Map();
    scene.traverse((m) => {
      const mat = m.material;
      if (!mat?.isMeshStandardMaterial) return;
      reflections.set(mat, mat.envMapIntensity);
      if (mat.emissiveMap) signs.set(mat, mat.emissiveIntensity);
    });
    const litShop = new T.MeshBasicMaterial({
      ...additive,
      map: halo,
      color: 0xffcb82,
    });
    const pools = [];
    // Use the actual shop doorway and street lamp positions baked by town.js.
    const matrix = new T.Matrix4();
    for (const group of clusters) {
      if (group.material !== lampMaterial || group.geometry !== cube) continue;
      for (let i = 0; i < group.count; i++) {
        group.getMatrixAt(i, matrix);
        const [x, y, z] = matrix.elements.slice(12, 15);
        if (y < 4.9 && matrix.elements[0] < 3) continue;
        const pool = model(
          scene,
          new T.PlaneGeometry(10, 9),
          litShop,
          x,
          ground(x, z) + 0.15,
          z + 0.5,
        );
        pool.rotation.x = -Math.PI / 2;
        pools.push(pool);
      }
    }
    const lens = new T.SpriteMaterial({ ...additive, map: halo });
    const beamMaterial = new T.ShaderMaterial({
      ...additive,
      uniforms: { power: { value: 0 } },
      vertexShader: `varying float strength;void main(){
        strength=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying float strength;uniform float power;
        void main(){gl_FragColor=vec4(1.,.86,.52,power*strength*strength);}`,
    });
    const beamGeo = new T.CylinderGeometry(0.42, 6, 78, 20, 1, true);
    beamGeo.translate(0, -39, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const towers = [4, 5, 8].map((i) => {
      const [x, z] = places[i];
      const beacon = new T.Group();
      beacon.position.set(x, ground(x, z - 10) + 14.2, z - 10);
      scene.add(beacon);
      const flash = new T.Sprite(lens);
      flash.scale.setScalar(9);
      beacon.add(flash);
      model(beacon, beamGeo, beamMaterial, 0, 0, 0);
      return beacon;
    });
    let lastLight = -1,
      lastNight = -1;
    return (time, night, cover) => {
      const light = (1 - night * 0.8) * (1 - cover * 0.28);
      if (Math.abs(light - lastLight) > 0.002) {
        for (const [mat, intensity] of reflections)
          mat.envMapIntensity = intensity * light;
        lastLight = light;
      }
      if (Math.abs(night - lastNight) > 0.002) {
        for (const [mat, intensity] of signs)
          mat.emissiveIntensity = intensity + night * 0.61;
        lastNight = night;
      }
      paneMaterial.emissiveIntensity = night * 0.68;
      litShop.opacity = night * 0.27;
      pools.forEach(
        (m) =>
          (m.visible = night > 0.01 && dist(m.position.x, m.position.z) < 77),
      );
      const a = s.car ? yaw : camYaw,
        dx = sin(a),
        dz = -cos(a),
        near = s.car ? 2.45 : 0.85,
        far = s.car ? 9 : 5;
      const x = s.x + near * dx,
        z = s.y + near * dz;
      const tx = s.x + far * dx,
        tz = s.y + far * dz;
      headlamp.position.set(x, ground(x, z) + (s.foot ? 1.5 : 1.04), z);
      headlamp.target.position.set(tx, ground(tx, tz), tz);
      headlamp.intensity = night * (s.car ? 132 : 49);
      lens.opacity = night;
      beamMaterial.uniforms.power.value = night * 0.32;
      towers.forEach((b, i) => {
        b.visible = night > 0.01 && dist(b.position.x, b.position.z) < 134;
        if (b.visible) b.rotation.y = time * (0.7 + i * 0.11);
      });
    };
  }

  // A single draw call for the shower. Wind and the rider's speed affect
  // relative movement; the drops themselves belong to the world, not the HUD.
  function shower() {
    const points = [];
    for (let i = 0; i < 1700; i++) {
      const x = random() * 36,
        z = random() * 36,
        y = random() * 18;
      points.push(x, y, z, x + 0.09, y - 0.38, z);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    const drops = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color: 0xc2e9fe,
        transparent: true,
        depthWrite: false,
      }),
    );
    drops.frustumCulled = false;
    scene.add(drops);
    const mod = T.MathUtils.euclideanModulo;
    return (t, power) => {
      drops.visible = power > 0.01;
      if (!drops.visible) return;
      drops.material.opacity = 0.44 * power;
      const attr = geo.attributes.position;
      const count = lite ? 650 : 1700;
      geo.setDrawRange(0, count * 2);
      const a = camera.position.x - 18,
        b = camera.position.z - 18;
      for (let i = 0; i < count * 2; i += 2) {
        const x = a + mod(points[i * 3] + t * 3 - a, 36);
        const floor = camera.position.y - 7;
        const y = floor + mod(points[i * 3 + 1] - t * 13 - floor, 18);
        const z = b + mod(points[i * 3 + 2] - b, 36);
        attr.setXYZ(i, x, y, z);
        attr.setXYZ(i + 1, x + 0.09, y - 0.38, z);
      }
      attr.needsUpdate = true;
    };
  }

  function setupAtmosphere() {
    if (!renderer || update) return;
    const sun = scene.userData.sun;
    const { sky, stars, uniforms: u } = skyDome();
    const lamps = lights(),
      rain = shower();
    const nightHorizon = new T.Color(0.021, 0.048, 0.105),
      dayHorizon = scene.fog.color.clone();
    const sunset = new T.Color(0.91, 0.235, 0.102),
      overcast = new T.Color(0.32, 0.4, 0.5);
    const moonlight = new T.Color(0x87baff),
      sunlight = sun.color.clone(),
      gold = new T.Color(0xff9a5c);
    const brightness = sun.intensity;
    // Fade look.js's directional golden haze after sunset. Fog color is
    // already a uniform shared by the terrain, trees, water and buildings.
    T.ShaderChunk.fog_fragment = T.ShaderChunk.fog_fragment.replace(
      "vec3(.62,.4,.15)*fogSun",
      "vec3(.62,.4,.15)*fogSun*smoothstep(.06,.48,fogColor.g)",
    );
    update = (dt) => {
      const t = (s.islandSeconds = (s.islandSeconds || 0) + dt);
      const h = hour();
      const daylight = smooth(h, 3.8, 6.8) * (1 - smooth(h, 19.5, 22.5));
      const dusk = 4 * daylight * (1 - daylight);
      const front = (1 - Math.cos(t * 0.038)) * 0.5;
      const cover = smooth(front, 0.35, 0.95);
      const rainStrength = smooth(front, 0.88, 0.995);
      const mist = smooth(h, 3.6, 5.7) * (1 - smooth(h, 5.7, 8));
      weather =
        rainStrength > 0.12
          ? "Vihm"
          : mist > 0.35
            ? "Udu"
            : cover > 0.3
              ? "Pilves"
              : "Selge";
      scene.fog.color
        .lerpColors(nightHorizon, dayHorizon, daylight)
        .lerp(sunset, dusk)
        .lerp(
          overcast,
          Math.max(cover * (0.09 + 0.91 * daylight), mist * 0.68),
        );
      scene.fog.density =
        (lite ? 0.0062 : 0.0042) + 0.003 * cover + 0.009 * mist;
      sky.position.copy(camera.position);
      scene.userData.sky = sky;
      u.daylight.value = daylight;
      u.sunset.value = dusk;
      u.overcast.value = Math.max(cover, mist * 0.54);
      u.lunar.value
        .set(0.31 * Math.sin((h * Math.PI) / 12), 0.236, -1)
        .normalize();
      u.moonPower.value = (1 - daylight) * (1 - cover);
      stars.visible = u.moonPower.value > 0.02;
      stars.material.opacity = 0.58 * u.moonPower.value;
      sun.color
        .lerpColors(moonlight, sunlight, daylight)
        .lerp(gold, dusk * 0.8);
      sun.intensity =
        (1.34 + (brightness - 1.34) * daylight) * (1 - cover * 0.78);
      lamps(t, 1 - daylight, cover);
      rain(t, rainStrength);
    };
    update(0);
  }
  function atmosphereTick(dt) {
    update?.(dt);
  }
  return { setupAtmosphere, atmosphereTick, islandTime };
})();
