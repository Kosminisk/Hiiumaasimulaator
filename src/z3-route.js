// Joonas keeps his own car. It never enters the pool of borrowable traffic.
let z3Route;
function setupZ3Route() {
  if (z3Route) return;
  // The end bay. Between two parked cars the Z3 could box a borrowed car in.
  const bay = [776.55, 247.8], controls = [];
  const point = (x, z) => controls.push(new T.Vector3(x, 0, z));
  // Follow the right lane on the existing curved road meshes. Leave a few
  // metres at each junction for the turn onto the next road.
  // Positions are in map units; `from` and `to` compare the x of the same units.
  const near = (x, z) => point(...worldAt(x, z));
  function lane(road, from, to) {
    const path = from < to ? road : road.slice().reverse();
    for (let i = 1; i < path.length - 1; i++) {
      const [x, z] = path[i], at = path[i].map[0];
      if (at <= Math.min(from, to) || at >= Math.max(from, to)) continue;
      const dx = path[i+1][0] - path[i-1][0], dz = path[i+1][1] - path[i-1][1];
      const offset = 1.45 / Math.hypot(dx, dz);
      point(x - dz * offset, z + dx * offset);
    }
  }
  const main = smoothRoads[0];
  near(...bay);
  near(bay[0], 255);
  near(778.3, 260);
  near(785, 265.8);
  lane(main, 787, 985); // Heltermaa
  near(980, 484);
  near(980, 488);
  near(974, 491);
  lane(smoothRoads[2], 973, 782); // Käina
  near(775, 551.5);
  lane(smoothRoads[3], 773, 481); // Sõru, then back north
  near(482, 327);
  near(484, 322);
  near(491, 319.9);
  lane(main, 495, 760); // Kärdla
  near(763, 261.2);
  near(768, 261.2);
  near(771, 258);
  near(771.4, 253.2);
  near(774.4, 252);
  near(bay[0], 254);
  near(bay[0], 257);

  // The final few metres are in reverse. Allocate extra time at both ends
  // for low-speed manoeuvres in the car park. One game night lasts 200 s.
  const path = new T.CatmullRomCurve3(controls);
  path.arcLengthDivisions = 2048;
  const length = path.getLength(), reverse = 257 - bay[1];
  function sample(t) {
    const d = t < 5 ? t * 4 : t < 186 ? 20 + (t - 5) * (length - 58) / 181 :
      length - 38 + (t - 186) * 3.8;
    if (t >= 196) return [bay[0], 257 - reverse * (t - 196) / 4, pi];
    const u = d / length, p = path.getPointAt(u), f = path.getTangentAt(u);
    return [p.x, p.z, Math.atan2(f.x, -f.z)];
  }
  const clerk = people.find(p => p.look.badge && p.look.coat === scarlet && Math.abs(p.x - 754) < 8);
  z3Route = { car: makeZ3(), wall: [...bay, 1.1, 2.2], clerk, sample, speed: 0 };
  updateZ3Route(0);
}

// A moving obstacle should not permanently invalidate a GPS edge. Check its
// oriented footprint during movement, allowing someone already inside out.
function z3Blocks(x, z) {
  if (!z3Route || z3Route.parked || craft) return false;
  const car = z3Route.car, h = -car.rotation.y;
  if (dist(car.position.x, car.position.z) > 7) return false;
  const overlaps = (a, b) => {
    const dx = a - car.position.x, dz = b - car.position.z;
    const margin = s.car ? .92 : .24;
    return Math.abs(dx * cos(h) + dz * sin(h)) < .97 + margin &&
      Math.abs(dx * sin(h) - dz * cos(h)) < 2.03 + margin;
  };
  return overlaps(x, z) && !overlaps(s.x, s.y);
}

function updateZ3Route(dt) {
  if (!z3Route) return;
  const r = z3Route, { car, wall, clerk } = r;
  const hour = islandHour(), day = hour >= 6 && hour < 22;
  const target = day ? 0 : (hour < 6 ? hour + 2 : hour - 22) * 25;
  const changed = day !== r.parked;
  if (changed) {
    const index = obstacles.indexOf(wall);
    if (day && index < 0) obstacles.push(wall);
    if (!day && index >= 0) obstacles.splice(index, 1);
    r.parked = day;
    car.userData.driver.visible = !day;
  }
  // The story giver stays independent so night-time missions still work.
  if (clerk) clerk.off = !day || (giverMan?.called === "Joonas" && !giverMan.off);
  const old = car.position, previous = -car.rotation.y;
  const sync = changed || !dt || Math.abs(target - r.last) > 1 || dist(old.x, old.z) > 120;
  let t = target;
  if (!day && !sync) {
    // Brake for a blocked lane, then catch up gradually rather than teleport.
    const reverse = r.t >= 196, heading = previous + (reverse ? pi : 0);
    const fx = sin(heading), fz = -cos(heading);
    const step = Math.min(1.25 * dt, Math.max(0, target - r.t));
    const ahead = (x, z, length, width) => {
      const dx = x - old.x, dz = z - old.z, along = dx * fx + dz * fz;
      return along > 0 && along < length + r.speed * dt && Math.abs(dx * fz - dz * fx) < width;
    };
    const stop = trafficHitsHero(car, old.x, old.z, heading, r.speed * dt, r.speed) ||
      ahead(s.x, s.y, s.car ? 4.5 : 2.6, s.car ? 1.95 : 1.35) ||
      (!s.car && ahead(...s.carAt.slice(0, 2), 4.5, 1.95)) ||
      traffic.some(({car}) => ahead(car.position.x, car.position.z, 4.5, 1.95));
    t = r.t + (stop ? 0 : step);
  }
  const [x, z, h] = r.sample(t);
  const moved = sync ? 0 : Math.hypot(x - old.x, z - old.z);
  r.speed = moved ? moved / dt : 0;
  r.t = t;
  r.last = target;
  car.visible = dist(x, z) < 220;
  if (day && !changed) return;
  const turn = Math.atan2(sin(h - previous), cos(h - previous));
  placeCar(car, x, z, h, sync ? 1 : dt);
  turnWheels(car, t >= 196 ? -moved : moved, moved ? T.MathUtils.clamp(turn * 2.45 / moved, -.55, .55) : 0);
}
