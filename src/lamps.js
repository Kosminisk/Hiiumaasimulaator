// Working brake, reverse and indicator lights for every car, whatever its model.
// The lamps are found from the red and amber glass of the finished body.
const { lampTick, setLamps } = (() => {
  let paints, plane;
  function setup() {
    const map = canvasTexture(64, 64, (g) => {
      const glow = g.createRadialGradient(32, 32, 1, 32, 32, 32);
      glow.addColorStop(0, "rgba(255,255,255,1)");
      glow.addColorStop(0.28, "rgba(255,255,255,.75)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, 64, 64);
    });
    const make = (r, g, b) => {
      const m = new T.MeshBasicMaterial({ map, color: new T.Color(r, g, b), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      // Seen from the side the flat glow would hang in the air beside the car, so it fades.
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vFacing;").replace("#include <project_vertex>", "#include <project_vertex>\nvFacing=abs(dot(normalize(normalMatrix*vec3(0.,0.,1.)),normalize(mvPosition.xyz)));");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFacing;").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.a*=smoothstep(.25,.85,vFacing);");
      };
      return m;
    };
    paints = { brake: make(3, 0.12, 0.08), back: make(1.7, 1.7, 1.55), turn: make(2.6, 0.95, 0.05) };
    plane = new T.PlaneGeometry(1, 1);
  }
  const middle = new T.Vector3();
  function lampsOf(car, material, front) {
    // The middle of the glass on the left and on the right, a little in front of it.
    const spots = [-1, 1].map(() => ({ x: 0, y: 0, z: 0, n: 0 })), turn = car.matrixWorld.clone().invert(), ends = car.userData.size?.axles || [-1.2, 1.2];
    car.traverse((m) => {
      if (!m.isMesh || m.material !== material) return;
      const at = m.geometry.attributes.position, here = turn.clone().multiply(m.matrixWorld);
      for (let i = 0; i < at.count; i++) {
        middle.fromBufferAttribute(at, i).applyMatrix4(here);
        if (Math.abs(middle.x) < 0.3 || (front ? middle.z > ends[0] : middle.z < ends[1])) continue;
        const one = spots[+(middle.x > 0)];
        one.x += middle.x;
        one.y += middle.y;
        one.n++;
        one.z += middle.z;
      }
    });
    return spots.map(({ x, y, z, n }) => (n ? [x / n, y / n, z / n + (front ? -0.1 : 0.1)] : null));
  }
  function build(car) {
    if (!paints) setup();
    car.updateMatrixWorld(true);
    const set = { brake: [], back: [], left: [], right: [] }, shell = car.userData.shell;
    const red = lampsOf(car, carParts.red, false), amber = lampsOf(car, carParts.amber, false), nose = lampsOf(car, carParts.amber, true), head = lampsOf(car, cabinTone.lens, true);
    const add = (list, paint, [x, y, z], w, h) => {
      const m = model(shell, plane, paints[paint], x, y, z, w, h);
      m.visible = m.castShadow = false;
      m.renderOrder = 3;
      list.push(m);
    };
    for (const i of [0, 1]) {
      if (!red[i]) continue;
      const side = [set.left, set.right][i], f = i ? 1 : -1, [x, y, z] = red[i];
      add(set.brake, "brake", red[i], 0.5, 0.36);
      add(set.back, "back", [x - f * 0.13, y - 0.03, z + 0.01], 0.24, 0.2);
      add(side, "turn", amber[i] || [x + f * 0.09, y + 0.03, z + 0.012], 0.34, 0.26);
      add(side, "turn", nose[i] || head[i], 0.32, 0.26);
    }
    return set;
  }
  function setLamps(car, brake, back, left, right) {
    if (car.userData.kit?.bike || !car.userData.shell) return;
    const set = (car.userData.lamps ??= build(car));
    for (const m of set.brake) m.visible = brake;
    for (const m of set.back) m.visible = back;
    for (const m of set.left) m.visible = left;
    for (const m of set.right) m.visible = right;
  }
  let last = null;
  function lampTick() {
    if (last && last !== myCar) setLamps(last, false, false, false, false);
    last = myCar;
    const on = clock % 0.8 < 0.45;
    if (!s.car) {
      setLamps(myCar, false, false, false, false);
      vehicleSounds.indicator(false, Infinity, true);
    } else {
      const go = +!!(keys.w || keys.arrowup), stop = +!!(keys.s || keys.arrowdown), speed = Math.abs(velocity);
      // Steering alone never signals. Only a stranded car blinks.
      const hazard = outOfFuel() || Math.abs(ride.stuck) > 1.5;
      setLamps(myCar, !!keys[" "] || (stop && velocity > 0.4) || (go && velocity < -0.4) || (!go && !stop && speed < 0.1),
        velocity < -0.2 && !!stop, on && hazard, on && hazard);
      const audible = hazard && !myCar.userData.kit?.bike && myCar.userData.shell;
      vehicleSounds.indicator(on, audible ? 0 : Infinity, true);
    }
    for (const t of traffic) {
      if (!t.car.visible) continue;
      const slower = t.speed < (t.lampSpeed ?? 0) - 0.01 || t.speed < 0.3, stuck = t.stall > clock && on;
      t.lampSpeed = t.speed;
      setLamps(t.car, slower, false, stuck, stuck);
    }
  }
  return { lampTick, setLamps };
})();
