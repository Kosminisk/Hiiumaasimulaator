// Kärdla school patrol. This tableau is separate from the roaming crowd:
// neither Liida nor the students can be targeted by gadgets.
let liida;
function setupLiida() {
  const x = places[1][0] + 5.4, z = places[1][1] - 4.1;
  const actor = (a, b, look) => {
    const p = person(a, b, look);
    people.splice(people.indexOf(p), 1);
    return p;
  };
  const patrol = actor(x, z, officerLook);
  const pupils = [0, 1].map(i => {
    const p = actor(x + 1.65 + i * .72, z - .65 + i * .86, {
      hair: i ? 0x68432e : 0xb98242, coat: i ? 0x287768 : 0xb84c43,
      legs: 0x293853, slim: true, long: !i,
    });
    p.g.scale.setScalar(.87 + .04 * i);
    p.g.rotation.y = Math.atan2(x - p.x, z - p.z);
    const bag = i ? 0x293142 : 0x3e5497;
    model(p.g, cube, bag, 0, 1.21, -.18, .35, .46, .22);
    model(p.g, cube, 0xd9e5d7, 0, 1.15, -.3, .32, .04, .02);
    for (const f of [-1, 1]) model(p.g, cube, bag, f * .12, 1.34, 0, .04, .25, .26);
    return p;
  });

  // Handheld radar with a sight, grip and blue lens.
  const radar = new T.Group();
  patrol.g.add(radar);
  radar.position.set(-.19, 1.48, .54);
  model(radar, cube, 0x263542, 0, 0, 0, .14, .14, .29);
  model(radar, cube, 0x111823, 0, -.12, -.046, .055, .15, .06);
  model(radar, cube, 0x111823, 0, .09, -.04, .04, .05, .13);
  model(radar, trunk, 0x3b98ac, 0, 0, .15, .051, .02, .051).rotation.x = pi / 2;

  const verge = new T.Group();
  scene.add(verge);
  verge.position.set(x, ground(x, z), z);
  const leaves = new T.DodecahedronGeometry();
  for (let i = 0; i < 17; i++) {
    const t = i * 2.4, size = .32 + .12 * cos(i * 5);
    model(verge, leaves, [0x476a31, 0x324f2d, 0x62853a][i % 3],
      .97 * cos(t), .34 + i % 4 * .103, .43 * sin(t) + .32, size, size * 1.35, size);
  }
  compact(verge);

  // Place the 50 signs on the right shoulder in each direction of travel.
  const map = canvasTexture(256, 256, g => {
    for (const [radius, color] of [[128, "#c72026"], [103, "#fffdf2"]]) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(128, 128, radius, 0, pi * 2);
      g.fill();
    }
    g.fillStyle = "#141416";
    g.textAlign = "center";
    g.font = "bold 139px Arial";
    g.fillText("50", 128, 177);
  });
  const enamel = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .24 });
  const disc = new T.CircleGeometry(.56, 48);
  for (const [a, b, angle] of [[657, 150.4, -pi/2], [679, 141.6, pi/2]]) {
    const pole = new T.Group();
    scene.add(pole);
    pole.position.set(a, ground(a, b), b);
    pole.rotation.y = angle;
    model(pole, trunk, 0x9ca6a8, 0, 1.16, 0, .042, 2.32, .042);
    model(pole, trunk, 0x758087, 0, 2.25, .065, .57, .04, .57).rotation.x = pi / 2;
    model(pole, disc, enamel, 0, 2.25, .09);
  }
  liida = { person: patrol, pupils, radar, speed: 0, next: 0, chat: 0 };
}

function updateLiida(dt) {
  if (!liida) return;
  const { person: p, pupils, radar } = liida;
  const distance = dist(p.x, p.z);
  for (const pupil of pupils) pupil.g.visible = distance < 75;
  p.g.visible = distance < 75 && officer.off && !stars;
  if (!p.g.visible) {
    liida.speed = liida.chat = 0;
    return;
  }

  const active = !race && !drive && !intro && !classicMode && !mapOpen &&
    !route.length && !s.jail && !phone && !book.open && !shopping;
  const motor = s.car || ridingScooter();
  const measuring = active && motor && Math.abs(s.x - places[1][0]) <= 8 &&
    Math.abs(s.y - places[1][1]) < 7 && offRoad(s.x, s.y) <= 3.4;
  liida.speed = measuring ? Math.round(Math.abs(velocity) * 3.6) : 0;
  if (liida.speed > 50 && clock >= liida.next) {
    liida.next = clock + 90;
    const fine = liida.speed >= 60 ? Math.max(0, Math.min(economy.schoolFine, Math.floor(s.money))) : 0;
    say("Liida • Kooli juures " + liida.speed + " km/h! Lubatud 50. " +
      (fine ? "Trahv " + fine + " €." : "Seekord hoiatus."));
    if (fine) {
      s.money -= fine;
      save();
    }
  }

  // At quiet moments the officer turns to the pupils for a short exchange.
  const talking = !motor && active && distance < 11;
  liida.chat = talking ? (liida.chat + dt) % 18 : 0;
  const conversation = talking && liida.chat < 10;
  const target = conversation ? pupils[0] : { x: s.x, z: s.y };
  const turn = Math.atan2(target.x - p.x, target.z - p.z) - p.g.rotation.y;
  p.g.rotation.y += Math.atan2(sin(turn), cos(turn)) * Math.min(1, dt * 12);
  radar.visible = !conversation;
  p.arms[0].arm.rotation.x = conversation ? -.12 : -1.42;
  p.arms[0].fore.rotation.x = conversation ? -.16 : -.39;
  p.arms[1].arm.rotation.x = conversation ? -.55 + sin(clock * 4) * .15 : -.08;
  p.arms[1].fore.rotation.x = conversation ? -1.34 : -.2;
  for (const pupil of pupils) pupil.head.rotation.x = .08 * sin(clock * 3 + pupil.phase);
  if (conversation && !bubble) {
    const [speaker, text] = liida.chat < 3.5 ? [p, "Liida: Kuidas teil läheb? Keegi suitsu ei tee?"] :
      liida.chat < 6.5 ? [pupils[0], "Ei tee! Me lähme staadionile trenni."] :
      [p, "Liida: Tubli! Ka e-sigaret on alaealistele keelatud."];
    const at = speaker.g.position.clone();
    at.y += speaker === p ? 2.06 : 1.88;
    bubble = { d: distance, at, text, who: speaker };
  }
}
