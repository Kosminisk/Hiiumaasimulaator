// Run the road RPM calculation and sound against the same vehicle state without WebAudio hardware.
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
const capture = { targets: [], gains: [], oscillators: 0 };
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
const c = vm.createContext({ audioCtx: nodes, audioGroups: { engine: {} },
  engine: null, route: [], velocity: 0, s: { car: true }, craft: null, scooter: null,
  myCar: { userData: { kit: {} } }, spec: { redline: 6600, gears: 3, speeds: [10, 20, 36] },
  motor: { rev: 0.9 }, ride: { free: 0 }, telemetry: { rpm: 3450, maxRpm: 6600, gear: 2, throttle: 1 },
  startAudio: () => !c.noAudio, outOfFuel: () => c.noFuel, carDamage: () => c.damage || 0,
  dieselThrottle: () => true, ridingScooter: () => c.scooter,
  partLevel: name => name === "exhaust" ? c.exhaust || 0 : 0,
  carSpec: () => c.spec, routeSpeed: () => c.fakeSpeed, gearSpeeds: q => q.speeds,
});
c.motor.car = c.myCar;
vm.runInContext([
  grab("drive", "motorRevs"), grab("car", "twoWheelRev"), grab("car", "roadEngineCutoff"),
  grab("car", "roadRevs"), grab("car", "dieselSound"), grab("car", "engineSound"),
].join("\n"), c);
const run = expr => vm.runInContext(expr, c);
const approx = (x, expected) => assert.ok(Math.abs(x - expected) < 1e-10, x + " != " + expected);
const revs = expected => approx(run("roadRevs(ridingScooter(), carSpec())"), expected);
const note = expected => { capture.targets.length = 0; run("engineSound()"); approx(capture.targets[0], expected); };
const cutoff = () => { run("engineSound()"); assert.equal(capture.gains.at(-1), 0); revs(0); };
c.noAudio = true;
revs(3450);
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
revs(820);
note(52 + 120 * 820 / 6600);
c.noFuel = true;
cutoff();
c.noFuel = false;

c.route = [1]; c.fakeSpeed = 24;
revs(4400);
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
revs(0.568);
note(52 + 120 * 0.568);
c.s.car = false; c.scooter = { speed: 20, accel: 2 };
revs(1);
note(85 + 2 + 175);
c.scooter = null; c.craft = { tone: 1.3, throttle: 0.5 };
note((52 + (0.15 + 0.5 * 0.85) * 120) * 1.3);
assert.equal(capture.oscillators, 3);
console.log("Shared road revs: muted audio, stale predecessor, autopilot, bikes, scooter, diesel, cutoffs and one reused engine graph.");

// A decoded loop takes over from the synthetic note and follows the revs.
{
  const seen = [];
  const param = { setTargetAtTime: (v) => seen.push(v), value: 0 };
  const node = () => ({ connect: (to) => to, start() {}, stop() {}, gain: { ...param }, playbackRate: { ...param } });
  const d = vm.createContext({ audioCtx: { currentTime: 0, createBufferSource: node, createGain: node }, audioGroups: { engine: {} },
    engineClips: {}, atob, Uint8Array });
  vm.runInContext("const engineBuffers = { car: { duration: 3 }, moto: null }; let recorded = null;" + grab("car", "recordedEngine"), d);
  assert.equal(vm.runInContext('recordedEngine("car", 0.5, 0.1)', d), true);
  assert.deepEqual(seen, [0.7 + 0.5 * 0.9, 0.1]);
  assert.equal(vm.runInContext('recordedEngine("moto", 0.5, 0.1)', d), false);
  assert.equal(vm.runInContext("recorded", d), null);
}
