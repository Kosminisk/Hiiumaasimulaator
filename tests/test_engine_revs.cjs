// Run actual dash and sound consumers against the same vehicle state, without WebAudio/Canvas hardware.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const grab = (file, name) => {
  const block = fs.readFileSync("src/" + file + ".js", "utf8")
    .match(new RegExp("^function " + name + "\\([^\\n]*\\) \\{[\\s\\S]*?^\\}", "m"));
  assert.ok(block, name);
  return block[0];
};
// Both the rendered world and the stepped browser tour advance sound with the vehicle.
assert.match(grab("car", "updateCars"), /fuelTick\(dt\);\s+engineSound\(\);/);
const capture = { needles: [], targets: [], gains: [], oscillators: 0 };
const fire = (...args) => capture.targets.push(args[0]);
const stub = () => {};
const soundParam = { setTargetAtTime: fire, cancelScheduledValues: stub };
const nodes = {
  currentTime: 0,
  createGain: () => ({ connect: stub, gain: { setTargetAtTime: a => capture.gains.push(a) } }),
  createBiquadFilter: () => ({ connect: () => ({ connect: stub }), frequency: { ...soundParam } }),
  createPeriodicWave: () => ({}),
  createOscillator: () => {
    capture.oscillators++;
    return { connect: stub, start: stub, frequency: { ...soundParam }, setPeriodicWave: stub };
  },
};
const draw = new Proxy({}, { get: (_, k) => k === "arc" ? (...args) => capture.needles.push(args[4]) : stub });
const c = vm.createContext({ audioCtx: nodes, audioGroups: { engine: {} }, ctx: draw, ui: {}, dashFont: {},
  revDial: {}, dialFace: (max) => Object.assign(c.revDial, { max, from: 0, sweep: 1, r: 30 }),
  box: stub, dashBar: stub, keycap: stub, shade: stub, fuelLeft: () => 10, carClass: () => ({ tank: 20 }),
  engine: null, route: [], velocity: 0, s: { car: true }, craft: null, scooter: null,
  myCar: { userData: { kit: {} } }, spec: { redline: 6600, gears: 3, speeds: [10, 20, 36] },
  motor: { rev: 0.9 }, ride: { free: 0 }, telemetry: { rpm: 3450, maxRpm: 6600, gear: 2, throttle: 1 },
  startAudio: () => !c.noAudio, outOfFuel: () => c.noFuel, carDamage: () => c.damage || 0,
  dashShown: () => true, dieselThrottle: () => true, ridingScooter: () => c.scooter,
  partLevel: name => name === "exhaust" ? c.exhaust || 0 : 0,
  carSpec: () => c.spec, routeSpeed: () => c.fakeSpeed, gearSpeeds: q => q.speeds,
});
c.motor.car = c.myCar;
vm.runInContext([
  grab("drive", "motorRevs"), grab("car", "twoWheelRev"), grab("car", "roadEngineCutoff"),
  grab("car", "roadRevs"), grab("car", "dieselSound"), grab("car", "engineSound"), grab("hud", "drawDash"),
].join("\n"), c);
const run = expr => vm.runInContext(expr, c);
const approx = (x, expected) => assert.ok(Math.abs(x - expected) < 1e-10, x + " != " + expected);
const needle = expected => { run("drawDash(1440,940)"); approx(capture.needles.at(-1), expected); };
const note = expected => { capture.targets.length = 0; run("engineSound()"); approx(capture.targets[0], expected); };
const cutoff = () => { run("engineSound()"); assert.equal(capture.gains.at(-1), 0); needle(0); };
c.noAudio = true;
needle(3450 / 8000);
run("engineSound()");
assert.equal(capture.oscillators, 0);
c.noAudio = false;
note(52 + 120 * 3450 / 6600);
assert.equal(capture.oscillators, 3);
const stockGain = capture.gains.at(-1);
for (const part of [1, 2]) {
  c.exhaust = part;
  note(52 + 120 * 3450 / 6600);
  approx(capture.gains.at(-1), stockGain * 1.65);
}
c.exhaust = 0;

c.myCar = { userData: { kit: {} } }; // predecessor still owns motor and matching-redline telemetry
needle(820 / 8000);
note(52 + 120 * 820 / 6600);
c.noFuel = true;
cutoff();
c.noFuel = false;

c.route = [1]; c.fakeSpeed = 24;
needle(4400 / 8000);
note(52 + 120 * 4400 / 6600);
c.myCar.userData.kit.diesel = true;
note(4400 / 30);
const stockDieselGain = capture.gains.at(-1);
c.exhaust = 1;
note(4400 / 30);
approx(capture.gains.at(-1), stockDieselGain * 1.65);
c.exhaust = 0;
c.noFuel = true;
cutoff();
c.noFuel = false;
c.damage = 100;
cutoff();
c.damage = 0;

c.myCar.userData.kit = { bike: true }; c.spec = null;
needle(0.568);
note(52 + 120 * 0.568);
c.s.car = false; c.scooter = { speed: 20, accel: 2 };
needle(1);
note(85 + 2 + 175);
c.scooter = null; c.craft = { tone: 1.3, throttle: 0.5 };
note((52 + (0.15 + 0.5 * 0.85) * 120) * 1.3);
assert.equal(capture.oscillators, 3);
console.log("Shared road revs: muted dashboard, stale predecessor, autopilot, bikes, scooter, diesel, cutoffs and one reused engine graph.");
