// Village activities: berry and mushroom patches, shops that buy them and saunas to sleep in.
// E works on foot beside a shop or sauna door or a bush. Positions come from the villages and plot().
const activitySpots = [], bushes = [];
const forageMax = 12;

function activityHouse(name, kind) {
  const [, vx, vz] = villages.find((v) => v[0] === name), at = plot(vx, vz, 5, 5, 2);
  if (!at) return;
  const [x, z] = at, sauna = kind === "saun", w = sauna ? 5 : 6, d = 4.5, h = sauna ? 2.5 : 2.9;
  plan = quarterPlan(x, z, quarterTo(x, z, ...roadSpot(x, z)), { w, d });
  house(x, z, w, d, h, sauna ? 0x6b4a32 : 0xd9b56a, "planks", sauna ? 0x4a4d50 : 0x8a3b2a, sauna ? "metal" : "tiles");
  doorAt(x, z + d / 2 + 0.03, 1.1, 2.1, sauna ? 0x2e2118 : 0x2f5f8a);
  for (const side of [-1, 1]) windowAt(x + side * (w / 2 - 1.1), 1.6, z + d / 2 + 0.02, 0.9, 1);
  if (sauna) {
    fixed(trunk, 0x3b3f42, x + 1.4, h + 1.4, z - 1, 0.18, 1.9, 0.18);
    // A woodpile against the wall.
    for (let i = 0; i < 18; i++) fixed(trunk, i % 3 ? 0x9a7650 : 0x7d5c3c, x - w / 2 - 0.35, 0.18 + Math.floor(i / 6) * 0.24, z - 1 + (i % 6) * 0.25, 0.11, 0.6, 0.11);
  }
  const [sx, sz] = plan.at(0, d / 2 + 0.14), turn = plan.turn, door = plan.at(0, d / 2 + 1.2);
  plan = null;
  obstacles.push([x, z, 3.4, 3.4]);
  board(sx, ground(x, z) + h - 0.15, sz, sauna ? 2 : 3.4, 0.5, lettering(sauna ? "SAUN" : "KÜLAPOOD", sauna ? "#4a2f1d" : "#1f6b45"), 0.25, turn);
  activitySpots.push({ kind, name, at: door, house: [x, z] });
}

function makeActivities() {
  for (const name of ["Emmaste", "Palade", "Kassari", "Reigi"]) activityHouse(name, "pood");
  for (const name of ["Kalana", "Sarve"]) activityHouse(name, "saun");
  // Patches a short walk from a village, in the same places in every game.
  const leaf = new T.MeshStandardMaterial({ color: 0x35602c, roughness: 0.9 });
  ["Emmaste", "Palade", "Kassari", "Reigi", "Tubala", "Valgu"].forEach((name, n) => {
    const [, vx, vz] = villages.find((v) => v[0] === name);
    let found = 0;
    for (let i = 0; i < 40 && found < 5; i++) {
      const a = n * 1.9 + i * 0.7, r = 55 + (i % 5) * 12, at = plot(vx + cos(a) * r, vz + sin(a) * r, 2, 2, 1.5);
      if (!at || bushes.some((b) => Math.hypot(b.at[0] - at[0], b.at[1] - at[1]) < 6)) continue;
      const mushroom = found % 2, g = new T.Group();
      g.position.set(at[0], ground(...at), at[1]);
      if (mushroom)
        for (const [u, v, k] of [[0, 0, 1], [0.35, 0.2, 0.7], [-0.25, 0.3, 0.55]]) {
          model(g, trunk, 0xeae2cf, u, 0.12 * k, v, 0.06 * k, 0.24 * k, 0.06 * k);
          model(g, round, 0xd8922a, u, 0.26 * k, v, 0.17 * k, 0.08 * k, 0.17 * k);
        }
      else {
        // A clump of leaf balls with the berries on the outside of them.
        for (let c = 0; c < 6; c++) {
          const u = c ? cos(c * 1.26) * 0.34 : 0, v = c ? sin(c * 1.26) * 0.34 : 0, h = c ? 0.2 : 0.36;
          model(g, round, leaf, u, h, v, 0.25, 0.22, 0.25);
          for (let j = 0; j < 4; j++)
            model(g, round, 0xc21f3f, u + cos(c + j * 1.6) * 0.2, h + 0.15 + (j % 2) * 0.04, v + sin(c + j * 1.6) * 0.2, 0.05, 0.05, 0.05);
        }
      }
      compact(g);
      scene.add(g);
      bushes.push({ at, mushroom, g, name });
      found++;
    }
  });
}

// A picked patch grows back after one island day.
const regrow = 2880;
const ripe = (i) => !snowNow[0] && !(s.picked?.[i] > (s.islandSeconds || 0) - regrow);

function updateActivities() {
  bushes.forEach((b, i) => (b.g.visible = ripe(i) && dist(...b.at) < 120));
}

function activityHere() {
  if (s.car || s.scooter || drive || craft) return null;
  const spot = activitySpots.find((one) => dist(...one.at) < 3.5);
  if (spot) return spot;
  const i = bushes.findIndex((b, i) => dist(...b.at) < 2.2 && ripe(i));
  return i < 0 ? null : { kind: "korja", i, mushroom: bushes[i].mushroom };
}
function activityPrompt() {
  const here = activityHere();
  if (!here) return "";
  if (here.kind === "saun") return "Saun ja öömaja • " + economy.sauna + " €";
  if (here.kind === "korja") return (here.mushroom ? "Korja seeni" : "Korja marju") + " • korvis " + (s.basket || 0) + "/" + forageMax;
  return s.basket ? "Müü korvitäis • " + s.basket * economy.forage + " €" : "Kohv ja pirukas • " + economy.coffee + " €";
}
function activityKey() {
  const here = activityHere();
  if (!here) return false;
  if (here.kind === "korja") {
    if ((s.basket || 0) >= forageMax) say("Korv on täis. Vii see külapoodi.");
    else {
      s.basket = (s.basket || 0) + 1;
      (s.picked ??= {})[here.i] = Math.floor(s.islandSeconds || 0);
      say((here.mushroom ? "Kukeseened" : "Marjad") + " korvis: " + s.basket + "/" + forageMax + ".");
    }
  } else if (here.kind === "pood" && s.basket) {
    const pay = s.basket * economy.forage;
    s.money += pay;
    s.basket = 0;
    say("Poodnik ostis korvitäie ära: " + pay + " €.");
  } else {
    const price = here.kind === "saun" ? economy.sauna : economy.coffee;
    if (s.money < price) return say("Raha jääb puudu."), true;
    s.money -= price;
    if (here.kind === "saun") {
      s.islandSeconds = (s.islandSeconds || 0) + ((8 - islandHour() + 24) % 24) * 120;
      say("Soe saun ja hea uni. Kell on kaheksa hommikul.");
    } else {
      boost = clock + 30;
      say("Kohv ja pirukas: 30 sekundit kiiremat hoogu.");
    }
  }
  save();
  return true;
}

// The basket and the picked patches of a restored backup.
function forageSave(g) {
  const count = (x, max) => (Number.isInteger(x) && x >= 0 && x <= max ? x : 0);
  return {
    basket: count(g.basket, forageMax),
    picked: Object.fromEntries(Object.entries(g.picked && typeof g.picked === "object" ? g.picked : {})
      .filter(([i, t]) => /^\d{1,3}$/.test(i) && count(t, 1e9) === t).slice(0, 60)),
  };
}
