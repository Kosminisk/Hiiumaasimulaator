// Six degrees of freedom in the air. Body frame as in three.js: -z ahead, +y up, +x right.
// Wings, tailplane, fin and fuselage each feel their own airflow; the keys only move the control surfaces.
const ultralight = { mass: 600, thrust: 2700, inertia: [1800, 2700, 1300] }; // pitch, yaw, roll (kg m²)
const airfoils = [
  // at: metres from the centre of gravity. up: the side it lifts towards. tilt: built-in angle.
  { at: [-2.8, 0.6, 0.12], up: [0, 1, 0], area: 20, aspect: 7, tilt: 0.07, control: "aileron", gain: 0.12 },
  { at: [2.8, 0.6, 0.12], up: [0, 1, 0], area: 20, aspect: 7, tilt: 0.07, control: "aileron", gain: -0.12 },
  { at: [0, 0.2, 4.2], up: [0, 1, 0], area: 6, aspect: 4, tilt: -0.01, control: "elevator", gain: -0.35 },
  { at: [0, 0.8, 4.3], up: [1, 0, 0], area: 3.2, aspect: 1.8, tilt: 0, control: "rudder", gain: 0.3 },
].map((one) => ({ ...one, at: new T.Vector3(...one.at), up: new T.Vector3(...one.up) }));
const ahead = new T.Vector3(0, 0, -1), airLocal = new T.Vector3(), airSpan = new T.Vector3(), airLift = new T.Vector3(), airPush = new T.Vector3();
function liftCurve(angle, aspect) {
  // Straight up to the stall near 16 degrees, then it falls to that of a flat plate.
  const a = Math.abs(angle), slope = (2 * pi * aspect) / (aspect + 2), over = Math.min(1, Math.max(0, (a - 0.28) / 0.09));
  const cl = Math.sign(angle) * (slope * Math.min(a, 0.28) * (1 - over) + sin(2 * a) * 0.9 * over);
  return [cl, 0.014 + (cl * cl) / (pi * aspect * 0.8) + over * 1.2 * sin(a) ** 2];
}
function aeroForces(body, spin, rho, controls, force, torque) {
  force.set(0, 0, 0);
  torque.set(0, 0, 0);
  for (const s of airfoils) {
    airLocal.copy(spin).cross(s.at).add(body);
    airSpan.crossVectors(ahead, s.up);
    airLocal.addScaledVector(airSpan, -airLocal.dot(airSpan));
    const speed = airLocal.length();
    if (speed < 0.5) continue;
    const angle = Math.atan2(-airLocal.dot(s.up), airLocal.dot(ahead)) + s.tilt + controls[s.control] * s.gain;
    const [cl, cd] = liftCurve(angle, s.aspect), q = 0.5 * rho * speed * speed * s.area;
    airLocal.divideScalar(speed);
    airLift.crossVectors(airSpan, airLocal);
    airPush.set(0, 0, 0).addScaledVector(airLift, cl * q).addScaledVector(airLocal, -cd * q);
    force.add(airPush);
    torque.add(airLift.copy(s.at).cross(airPush));
  }
  // The fuselage is blunt from the side and from below, so it can't slide sideways for long.
  for (const [axis, area] of [["x", 5], ["y", 6], ["z", 0.9]]) force[axis] -= 0.5 * rho * area * body[axis] * Math.abs(body[axis]);
}
const flightSpin = new T.Vector3(), flightBody = new T.Vector3(), flightForce = new T.Vector3(), flightTorque = new T.Vector3();
const flightTurn = new T.Quaternion(), flightStep = new T.Quaternion(), flightAngles = new T.Euler(0, 0, 0, "YXZ");
const clampOne = (v) => Math.max(-1, Math.min(1, v));
// One short step in the air. want: pitch and roll each as { angle } to hold or { rate } in rad/s,
// so that loops and barrel rolls have no limit; power 0..1.
function flyAir(c, want, power, dt) {
  // Speed or climb changed from outside (take-off, a new start): begin from them.
  if (!c.was || c.was[0] !== c.speed || c.was[1] !== c.vy) {
    const flat = Math.sqrt(Math.max(0, c.speed * c.speed - c.vy * c.vy));
    c.vel = new T.Vector3(sin(c.heading) * flat, c.vy, -Math.cos(c.heading) * flat);
    c.spin = new T.Vector3();
    c.trim = 0;
  }
  flightTurn.setFromEuler(flightAngles.set(c.pitch, -c.heading, -c.roll));
  flightBody.copy(c.vel).applyQuaternion(flightStep.copy(flightTurn).invert());
  const rho = 1.225 * Math.exp(-Math.max(0, c.alt) / 8500), speed = flightBody.length(), spin = c.spin;
  // Stability augmentation: stiffer when the air is thin or slow, and it trims itself.
  const stiff = Math.min(3, 450 / Math.max(120, 0.5 * rho * speed * speed));
  const miss = "angle" in want.pitch ? want.pitch.angle - c.pitch : 0;
  c.trim = clampOne(c.trim + miss * dt * 0.9);
  c.aoa = Math.atan2(-flightBody.y, -flightBody.z);
  const controls = {
    elevator: clampOne(("rate" in want.pitch ? (want.pitch.rate - spin.x) * 2.2 : miss * 2.6 - spin.x * 1.1) * stiff + c.trim),
    aileron: "rate" in want.roll ? clampOne((want.roll.rate + spin.z) * 1.4 * stiff) * 2 // A held key rolls hard.
      : clampOne(((want.roll.angle - c.roll) * 2 + spin.z * 0.8) * stiff),
    // Yaw damper: steers out of any sideslip.
    rudder: clampOne((Math.atan2(-flightBody.x, -flightBody.z) * 2 + spin.y * 0.6) * stiff),
  };
  c.controls = controls;
  aeroForces(flightBody, spin, rho, controls, flightForce, flightTorque);
  flightForce.z -= ultralight.thrust * power * (rho / 1.225) * Math.max(0, 1 - speed * 0.0065);
  const [ix, iy, iz] = ultralight.inertia;
  flightSpin.set(
    (flightTorque.x - (iz - iy) * spin.y * spin.z) / ix,
    (flightTorque.y - (ix - iz) * spin.z * spin.x) / iy,
    (flightTorque.z - (iy - ix) * spin.x * spin.y) / iz);
  spin.addScaledVector(flightSpin, dt);
  flightForce.applyQuaternion(flightTurn).divideScalar(ultralight.mass);
  flightForce.y -= 9.81;
  c.vel.addScaledVector(flightForce, dt);
  if (c.alt > c.ceiling) c.vel.y = Math.min(c.vel.y, (c.ceiling - c.alt) * 0.5);
  flightTurn.multiply(flightStep.set(spin.x * dt / 2, spin.y * dt / 2, spin.z * dt / 2, 1)).normalize();
  flightAngles.setFromQuaternion(flightTurn);
  [c.pitch, c.heading, c.roll] = [flightAngles.x, -flightAngles.y, -flightAngles.z];
  c.x += c.vel.x * dt;
  c.alt += c.vel.y * dt;
  c.z += c.vel.z * dt;
  c.speed = c.vel.length();
  c.vy = c.vel.y;
  c.was = [c.speed, c.vy];
}
