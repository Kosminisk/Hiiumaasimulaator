// OSM latitude/longitude from © OpenStreetMap contributors (ODbL).
// Village locations use the named bus stop. GPS leads to the roadside sign.
const islandPlaces = [
  ["Hiiumaa militaarmuuseum", 59.07646, 22.59525, "Tahkuna poolsaare militaarajalugu"],
  ["Tahkuna hiidrahn", 59.08198, 22.61477, "Rändrahn Tahkuna metsas"],
  ["Mihkli talumuuseum", 59.02035, 22.60596, "Malvaste küla vana taluhoov"],
  ["Malvaste", 59.02548, 22.59358, "Küla Tahkuna poolsaarel"],
  ["Kidaste", 59.00013, 22.5904, "Küla Kärdla ja Kõrgessaare vahel"],
  ["Reigi Jeesuse kirik", 58.98274, 22.50979, "Pihla küla kivikirik"],
  ["Lauka", 58.96152, 22.52274, "Küla ja kool Kõrgessaare lähedal"],
  ["Isabella", 58.94819, 22.52876, "Küla Hiiumaa loodeosas"],
  ["Paope supelrand", 58.94749, 22.41376, "Rand Paope lahe ääres"],
  ["Luidja supelrand", 58.93621, 22.39128, "Sanglepiku taga asuv liivarand"],
  ["Palli supelrand", 58.94826, 22.31266, "Kõpu poolsaare põhjarand"],
  ["Rebastemägi", 58.91864, 22.23965, "Kõpu poolsaare matkaraja vaatetorn"],
  ["Kaleste", 58.91796, 22.12488, "Küla Kõpu poolsaare lõunaküljel"],
  ["Hirmuste supelrand", 58.93829, 22.13863, "Liivarand Kõpu poolsaare põhjaküljel"],
  ["Villamaa", 58.92119, 22.3912, "Küla Kõpu poolsaare kaelal"],
  ["Leisu", 58.77647, 22.50635, "Küla läänerannikul"],
  ["Külama", 58.7393, 22.53494, "Küla Emmaste ja Nurste vahel"],
  ["Sõru muuseum", 58.69489, 22.52306, "Merepärand Sõru sadamas"],
  ["Emmaste kirik", 58.70671, 22.59048, "Kivikirik saare lõunaosas"],
  ["Tilga", 58.71512, 22.61448, "Küla Emmaste lähistel"],
  ["Kaigutsi", 58.83519, 22.6865, "Küla Käinast läänes"],
  ["Luguse", 58.81426, 22.73477, "Küla Luguse jõe ääres"],
  ["Rudolf Tobiase majamuuseum", 58.82497, 22.76182, "Helilooja sünnikodu Käina lähistel"],
  ["Putkaste", 58.83511, 22.79861, "Küla Käina külje all"],
  ["Tõllu kivi", 58.80179, 22.7586, "Rändrahn Orjaku lähistel"],
  ["Kassari rand", 58.77883, 22.82492, "Kassari lõunarannik"],
  ["Esiküla", 58.80831, 22.83598, "Küla Kassari saarel"],
  ["Soonlepa", 58.85028, 23.03104, "Küla Suuremõisast kagus"],
  ["Vanapagana kivi", 58.87574, 22.95518, "Rändrahn Pühalepa kiriku lähedal"],
  ["Värssu", 58.91671, 22.92541, "Küla saare idarannikul"],
  ["Partsi", 58.956, 22.86483, "Küla Palade lähistel"],
  ["Soera Talumuuseum", 58.97028, 22.84866, "Palade kandi taluelu"],
  ["Kukka suurkivi", 58.98679, 22.86089, "Hiiumaa suurimaid rändrahne"],
  ["Nõmba", 58.91895, 22.79424, "Küla saare keskosas"],
  ["Paluküla kirik", 58.9868, 22.80494, "Kivikirik Kärdlast ida pool"],
];
const islandPins = [];
function makeIslandPins() {
  const names = new Set([...villages.map(([name]) => name), ...landmarks.map(p => p.name), ...places.map(p => p[2])]);
  const faces = [], posts = new T.Group(), rows = islandPlaces.length;
  for (const [name, lat, lon, note] of islandPlaces) {
    if (names.has(name)) continue;
    const [x, z] = worldAt((lon - 22) * 1000, (59.12 - lat) * 1930);
    // verge checks land, junctions, parking, tracks, landmarks and obstructions.
    const spot = verge(x, z, 5.3, 1.8, (a, b) =>
      !islandPins.some(({at}) => Math.hypot(a-at[0], b-at[1]) < 22) &&
      !sights.some(({at}) => Math.hypot(a-at[0], b-at[1]) < 12));
    if (!spot || spot.d > 72) continue;
    names.add(name);
    const at = [spot.x, spot.z], y = ground(...at), turn = spot.turn + pi / 2;
    const row = islandPins.length, width = Math.min(3.35, Math.max(2.1, name.length * .16));
    islandPins.push({name, at, note});
    for (const side of [-1,1]) {
      const offset = side * width * .35;
      const pole = model(posts, trunk, 0x909a9d, spot.x + cos(turn) * offset, y + .84, spot.z - sin(turn) * offset, .035, 2.12, .035);
      pole.castShadow = false;
      const face = new T.PlaneGeometry(width, .51).toNonIndexed(), uv = face.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / rows);
      face.translate(0, 0, .04).rotateY(turn + (side < 0 ? pi : 0)).translate(spot.x, y + 1.72, spot.z);
      faces.push(face);
    }
  }
  if (!faces.length) return;
  // A single atlas for both directions. Blue village signs, brown visitor signs.
  const map = canvasTexture(384, rows * 56, g => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "700 34px Arial";
    islandPins.forEach(({name, note}, i) => {
      const y = i * 56;
      g.fillStyle = "#fff";
      g.fillRect(0, y, 384, 56);
      g.fillStyle = note.startsWith("Küla ") ? "#155397" : "#6b4126";
      g.fillRect(4, y+3, 376, 50);
      g.fillStyle = "#fff";
      g.fillText(name, 192, y+29, 352);
    });
  });
  compact(posts);
  scene.add(posts, new T.Mesh(join(faces), new T.MeshStandardMaterial({map, roughness: .55, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .12})));
}
