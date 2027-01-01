// Working head, tail, brake, reverse and indicator lights for every car, whatever its model.
// The glass of the finished body burns from inside (carGloss "lamp" in bodywork.js), so nothing hangs in front of it.
let nightNow = 0; // 0 by day, 1 at night: set by atmosphere.js.
const { lampTick, setLamps } = (() => {
  const middle = new T.Vector3();
  function build(car) {
    // Own copies of the lamp glass, because cars of one kind share the rest.
    const set = {}, roof = (car.userData.size?.roof ?? 1.5) + 0.02;
    for (const [name, base, shine] of [
      ["red", carParts.red, [1, 0.008, 0.004]],
      ["amber", carParts.amber, [1, 0.3, 0.012]],
      ["white", carParts.white, [1, 0.96, 0.86]],
      ["head", cabinTone.bulb, [1, 0.93, 0.78]],
      ["lens", cabinTone.lens, [1, 0.93, 0.78]],
    ]) {
      const original = car.userData.shell.children.find((m) => m.userData.originalLamp === name);
      const glass = carGloss((original?.material || base).clone(), "lamp"), { lamp } = glass.userData, sum = [0, 0, 0];
      lamp.shine.value.setRGB(...shine);
      for (const m of car.userData.shell.children) {
        if (m.material !== base && m.userData.originalLamp !== name) continue;
        m.material = glass;
        const at = m.geometry.attributes.position;
        for (let i = 0; i < at.count; i++) {
          middle.fromBufferAttribute(at, i);
          // Side repeaters and the light in the rear window don't count.
          if (Math.abs(middle.x) < 0.3 || Math.abs(middle.z) < 1.4 || middle.y > roof) continue;
          sum[0] += Math.abs(middle.x);
          sum[1] += middle.y;
          sum[2]++;
        }
      }
      lamp.bulb.value.set(sum[0] / (sum[2] || 1), sum[1] / (sum[2] || 1), roof);
      set[name] = lamp.lit.value;
    }
    return set;
  }
  function setLamps(car, brake, back, left, right, running = true) {
    if (car.userData.kit?.bike || !car.userData.shell) return;
    const set = (car.userData.lamps ??= build(car)), dark = nightNow;
    set.red.setScalar(brake ? 3.2 : running ? 0.9 * dark : 0);
    set.white.setScalar(back ? 3 : 0);
    set.amber.set(left ? 4 : 0, right ? 4 : 0);
    const beam = running ? 1 + 11 * dark : 0;
    set.head.setScalar(beam);
    set.lens.setScalar(beam * 0.63);
  }
  let last = null;
  function lampTick() {
    if (last && last !== myCar) setLamps(last, false, false, false, false, false);
    last = myCar;
    const on = clock % 0.8 < 0.45;
    if (!s.car) {
      setLamps(myCar, false, false, false, false, false);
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
    for (const cop of cops) if (cop.on) setLamps(cop.car, false, false, false, false);
  }
  return { lampTick, setLamps };
})();
