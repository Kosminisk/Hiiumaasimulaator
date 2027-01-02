// A new game begins on the ferry: the crossing to Heltermaa, then ashore and into a new life.
// It runs as an `intro`, so the guards of a mission conversation already hold for it.
const arrivalTalk = [
  "Sina • Vanaisa Arno kuur, üks allkiri ja õhtuse praamiga tagasi.",
  "Sina • Nii ma vähemalt mandril kõigile ütlesin.",
  "Rein • Tere tulemast Heltermaale! Sina oled Arno oma, eks?",
  "Rein • Raivo jõuab alles õhtul. Küsi Joonaselt Kärdla Selveri juures.",
  "Sina • Selge. Auto on maas, sõidan Kärdlasse.",
];
const arrivalSail = 24; // Seconds from open water to the quay.
let arrivalShip = null, arrivalPier = null, arrivalAt = null;

function arrivalHarbour() {
  // The nearest shore by Heltermaa with open water straight out to sea. Measured, so it follows the map.
  const [hx, hz] = places[7], wet = (x, z) => !dryGround(x, z) && ground(x, z) < SEA - 0.65;
  let best = null;
  for (let a = 0; a < 6.28; a += 0.1) {
    const ux = cos(a), uz = sin(a);
    let shore = 4;
    while (shore < (best?.shore ?? 160) && !wet(hx + ux * shore, hz + uz * shore)) shore += 2;
    if (shore >= (best?.shore ?? 160)) continue;
    let open = true;
    for (let r = shore + 20; open && r < shore + 210; r += 6) for (const side of [-8, 0, 8]) open &&= wet(hx + ux * r - uz * side, hz + uz * r + ux * side);
    if (!open) continue;
    let dry = shore;
    while (dry > 0 && (!dryGround(hx + ux * dry, hz + uz * dry) || blocked(hx + ux * dry, hz + uz * dry))) dry -= 1;
    best = { shore, ux, uz, quay: [hx + ux * dry, hz + uz * dry] };
  }
  return best;
}
function startArrival() {
  if (!renderer || s.arrived || intro || classicMode) return;
  if (s.distance) return void (s.arrived = true); // Already played with the menu off or in 2D.
  if (mapOpen) toggleMap(); // The map sheet would hold the scene still.
  arrivalAt = arrivalHarbour();
  if (!arrivalAt) return void (s.arrived = true);
  const { quay, ux, uz, shore } = arrivalAt;
  arrivalShip ??= makeArrivalShip();
  arrivalShip.rotation.y = Math.atan2(ux, uz);
  // A slipway from the sand up to the bow ramp, there for the scene only.
  const from = Math.hypot(quay[0] - places[7][0], quay[1] - places[7][1]) + 1, to = shore + 3.5;
  const low = ground(...quay) - 0.15, high = SEA + 0.9, mid = (from + to) / 2;
  arrivalPier ??= model(new T.Group(), cube, 0x8d8a83);
  arrivalPier.scale.set(7, 0.3, Math.hypot(to - from, high - low));
  arrivalPier.position.set(places[7][0] + ux * mid, (low + high) / 2, places[7][1] + uz * mid);
  arrivalPier.rotation.set(-Math.atan2(high - low, to - from), Math.atan2(ux, uz), 0, "YXZ");
  scene.add(arrivalShip, arrivalPier);
  // The player waits on the quay the whole time: saves stay on dry ground and the island round it is built.
  [s.x, s.y] = quay;
  s.car = false;
  s.foot = true;
  s.scooter = s.ride = false;
  route = [];
  velocity = 0;
  keys = {};
  phone = false;
  armed = null;
  yaw = camYaw = Math.atan2(-ux, uz);
  const meet = [quay[0] - uz * 2.5, quay[1] + ux * 2.5];
  showGiver("Rein", meet); // placeGiver takes him away when the scene ends.
  intro = { arrival: true, at: 0, spot: meet, lines: arrivalTalk, line: -1, since: 0, card: 3.4, name: "Rein" };
  until = 0;
  hushVoice();
  sagaQueue = [];
}
function finishArrival() {
  const { quay, ux, uz } = arrivalAt;
  scene.remove(arrivalShip, arrivalPier);
  intro = null;
  hushVoice();
  s.arrived = true;
  cameraHeight = null;
  [s.x, s.y] = quay;
  // The car came over on the same ferry and waits a few steps inland.
  const park = clearSpot(quay[0] - ux * 9, quay[1] - uz * 9, 0, 2.2);
  s.carAt = [...park, Math.atan2(-ux, uz)];
  if (myCar) parkCar(myCar, ...s.carAt);
  say("F   Istu autosse   •   R näitab teed Selverisse");
  save();
  return true;
}
function arrivalCamera() {
  const { at, since, card, line, lines } = intro, { quay, ux, uz, shore } = arrivalAt;
  const ship = arrivalShip, { stand, deck, length, setRamp } = ship.userData;
  const sailed = Math.min(1, at / arrivalSail), eased = sailed * (2 - sailed), [hx, hz] = places[7];
  const out = shore + length / 2 + 2 + (1 - eased) * 150;
  ship.position.set(hx + ux * out, SEA + 0.05 + sin(at * 1.4) * 0.06 * (1 - eased), hz + uz * out);
  ship.updateMatrixWorld();
  setRamp(Math.max(0, Math.min(1, (at - arrivalSail) / 2)));
  const on = (x, y, z) => ship.localToWorld(new T.Vector3(x, y, z));
  // On deck until the quay is reached, then a few steps ashore.
  const ashore = at > arrivalSail + 2;
  hero.visible = avatar.visible = true;
  if (ashore) avatar.position.set(quay[0], ground(...quay), quay[1]);
  else avatar.position.copy(on(stand[0], deck, stand[1]));
  avatar.rotation.set(0, ashore ? -Math.atan2(intro.spot[0] - quay[0], quay[1] - intro.spot[1]) : ship.rotation.y, 0, "YXZ");
  camera.rotation.order = "XYZ";
  const look = (from, to) => {
    camera.position.copy(from);
    camera.position.y = Math.max(from.y, ground(from.x, from.z) + 0.6);
    camera.lookAt(to);
  };
  if (at < 8) look(on(-36 + at, 15, -66), on(0, 3, -8)); // The ship out at sea.
  else if (at < 17) look(on(stand[0] + 1.6, deck + 2.3, stand[1] + 3.2), on(stand[0], deck + 1.2, stand[1] - 14)); // Over the shoulder, the island ahead.
  else if (!ashore) look(new T.Vector3(quay[0] - uz * 22, SEA + 7, quay[1] + ux * 22), on(0, 2, -length / 3)); // Docking.
  else {
    const [mx, mz] = intro.spot, y = ground(mx, mz);
    look(new T.Vector3(quay[0] - ux * 4.5 + uz * 1.5, y + 2.1, quay[1] - uz * 4.5 - ux * 1.5), new T.Vector3((mx + quay[0]) / 2, y + 1.3, (mz + quay[1]) / 2));
    if (giverMan) giverMan.g.rotation.y = Math.atan2(quay[0] - mx, quay[1] - mz);
  }
  if (card) {
    if (since > card) nextLine();
    return;
  }
  const text = lines[line];
  // Rein speaks only once the ramp is down.
  const wait = lines[line + 1]?.startsWith("Rein") && !text.startsWith("Rein") && at < arrivalSail + 2.2;
  if (!wait && since > 1 + text.length * 0.06 && !voiceNow) nextLine();
}
