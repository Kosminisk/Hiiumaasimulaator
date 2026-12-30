// Append only, after Liis's surf wagon. Save files store the number of completed stories.
// work: press E to start an interactive task while stopped. cycle: pedal a bicycle. speed: minimum km/h.
const fishingBank = [682,122];
storyDrives.push(
  // 8–13. A message washed ashore leads to an old coastal radio network.
  {
    title: "Pudelipost", at: 8, pay: 70,
    offer: "Liis • Lained tõid kaldale pudelid. Ühes on kiri!",
    steps: [
      { text: "Korja Ristnas kuus pudelit", to: 8, bottles: 6, say: "Liis • Paberil on Kalana poi number." },
      { text: "Loe Kalana poi tähist", to: [92,383], prop: "buoy", work: 2, say: "Liis • Sama märk on Kõpu majaka uksel." },
      { text: "Näita kirja majakavahile", to: 4, stop: true, say: "Majakavaht • See on mu isa käekiri!" },
    ],
  },
  {
    title: "Sahisev eeter", at: 4, pay: 85,
    offer: "Majakavaht • Isa kirjutas üles vana sageduse. Proovime, kas keegi vastab.",
    steps: [
      { text: "Häälesta Luidja teel raadio", to: [311,366], prop: "radio", work: 3, say: "Majakavaht • Müra seest kostis üks kutsung." },
      { text: "Kontrolli Reigi ristmiku antenni", to: [490,318.7], prop: "radio", work: 2, say: "Volli • Kuulen sind! Too aparaat siia." },
      { text: "Vii raadio Pompsudele", to: 2, stop: true, time: 95 },
    ],
  },
  {
    title: "Vändaga saatja", at: 2, pay: 90,
    offer: "Sass • Panin saatja rattadünamo külge. Vii see kooli ja ära väntamist unusta!",
    steps: [
      { text: "Kinnita saatja rattale", to: 2, prop: "wheel", work: 2 },
      { text: "Vänta Ristimäe poole", to: [645,265], cycle: true, prop: "battery", time: 100 },
      { text: "Sõida rattaga kooli", to: 1, cycle: true, time: 60, say: "Mari • Saime signaali kätte. See kordub iga minuti järel." },
    ],
  },
  {
    title: "Kadunud kutsung", at: 1, pay: 105,
    offer: "Mari • Lapsed tundsid ära kolm tähte. Lennujaama arhiivis on vana kutsungite raamat.",
    steps: [
      { text: "Võta Mari kooli eest peale", to: 1, car: true, passenger: true, stop: true },
      { text: "Peatu lennujaama juures", to: [842,262], car: true, stop: true, time: 135 },
      { text: "Otsi arhiivikastist kutsungit", to: [842,262], prop: "box", work: 3, say: "Mari • See on päästepaadi kutse. Uudo sõitis sellega!" },
      { text: "Vii Mari Selveri juurde", to: 0, car: true, stop: true },
    ],
  },
  {
    title: "Uudo merekott", at: 0, pay: 110,
    offer: "Uudo • Mu vana merekott jäi Lehtma sadamasse. Seal on paadi logiraamat.",
    steps: [
      { text: "Sõida Tahkuna teeristile", to: [621,170], time: 120 },
      { text: "Too Lehtmast merekott", to: [674,122], prop: "bag", work: 2, say: "Uudo • Vaata viimast lehekülge. Seal on joonis." },
      { text: "Kontrolli Tahkuna laternat", to: 5, prop: "lamp", work: 3, say: "Majakavaht • See näitab teed Heltermaale." },
    ],
  },
  {
    title: "Enne tormi", at: 5, pay: 140,
    offer: "Majakavaht • Tuul tõuseb. Hoiata sadamat, enne kui levi kaob!",
    steps: [
      { text: "Ületa teerist vähemalt 40 km/h", to: [621,170], speed: 40, prop: "flag", time: 80 },
      { text: "Võta Kärdlast varuaku", to: 0, prop: "battery", work: 2, time: 100 },
      { text: "Sõida Palade kaudu", to: [870,328], time: 80 },
      { text: "Saada Heltermaalt tormihoiatus", to: 7, prop: "radio", work: 3, time: 105, say: "Rein • Viimane praam jõudis kai äärde." },
    ],
  },

  // 14–19. The storm cuts the power along the southern coast.
  {
    title: "Viimane kaubik", at: 7, pay: 150,
    offer: "Rein • Praam tõi generaatori. Võta sadama kaubik ja vii see Käinasse.",
    steps: [
      { text: "Istu valgesse kaubikusse 612 KAU", take: "612 KAU", from: [965,470,1.9] },
      { text: "Laadi generaator peale", to: 7, prop: "box", work: 3, plate: "612 KAU" },
      { text: "Sõida Vaemla teeristile", to: [866,518.7], plate: "612 KAU", time: 95 },
      { text: "Ühenda talli generaator", to: 3, prop: "battery", work: 3, plate: "612 KAU", say: "Aadu • Tuli põleb! Üks latritest on aga tühi." },
    ],
  },
  {
    title: "Kabjajäljed", at: 3, pay: 120,
    offer: "Aadu • Mära ehmus müristamise peale. Vaata, kuhu jäljed viivad.",
    steps: [
      { text: "Uuri jälgi Jausa teeotsas", to: [704,577], prop: "sign", work: 2 },
      { text: "Otsi jälgi külateelt", to: [690,690], prop: "sign", work: 2, say: "Leida • Ta tuli mööda randa otse sadamasse!" },
      { text: "Anna Sõrus märale kaeru", to: 6, prop: "bag", work: 3, say: "Aadu • Leida jääb temaga. Tulen treileriga." },
    ],
  },
  {
    title: "Teeviidad tuules", at: 6, pay: 130,
    offer: "Leida • Torm keeras teeviidad kummuli. Aadu peab treileriga läbi pääsema.",
    steps: [
      { text: "Püstita viit Emmaste teel", to: [531,738], prop: "sign", work: 2 },
      { text: "Kinnita Nurste teeviit", to: [511,675], prop: "sign", work: 2 },
      { text: "Kontrolli metsatee ristmikku", to: [488,452], time: 130 },
      { text: "Teata metsaülemale vabast teest", to: 9, stop: true },
    ],
  },
  {
    title: "Metsaring", at: 9, pay: 145,
    offer: "Metsaülem • Metsatee on märg. Võta pikap ja too langenud puu alt tööriistad ära.",
    steps: [
      { text: "Võta pikap 880 MAA", take: "880 MAA", from: [520,420,2.2] },
      { text: "Tõsta saekast pikapisse", to: [610,477], plate: "880 MAA", prop: "box", work: 2 },
      { text: "Sõida läbi Tubala", to: [720,338], plate: "880 MAA", time: 105 },
      { text: "Peatu töökoja ees", to: 2, plate: "880 MAA", stop: true, time: 110, say: "Sass • Meil läheb seda saagi kohe vaja." },
    ],
  },
  {
    title: "Lääneranniku ekspress", at: 2, pay: 165,
    offer: "Sass • Ristnas oodatakse uut antenni. Kas jõuad enne järgmist tuulepuhangut?",
    steps: [
      { text: "Võta antenn töökojast", to: 2, prop: "radio", work: 2 },
      { text: "Läbi Reigi värav 50 km/h", to: [480,321], speed: 50, prop: "flag", time: 65 },
      { text: "Läbi Luidja värav 55 km/h", to: [404,354], speed: 55, prop: "flag", time: 50 },
      { text: "Sõida Kõpu tuletorni juurest läbi", to: 4, time: 95 },
      { text: "Paigalda antenn Ristnas", to: 8, prop: "radio", work: 3, time: 85 },
    ],
  },
  {
    title: "Päästepaadi tuli", at: 8, pay: 170,
    offer: "Liis • Kuulsid? Kutsung tuleb vanast päästepaadist. Vaatame sadama üle.",
    steps: [
      { text: "Korja Kalana rannast viis pudelit", to: [110,381], bottles: 5 },
      { text: "Lülita poi saatja välja", to: [92,383], prop: "buoy", work: 3, say: "Liis • Siin see ongi. Paat on kuivale tõmmatud." },
      { text: "Vii vana latern Kõppu", to: 4, prop: "lamp", work: 2, say: "Majakavaht • Teeme laterna korda ja süütame selle saare peol." },
    ],
  },

  // 20–27. The island prepares a lantern procession.
  {
    title: "Laterna teine elu", at: 4, pay: 175,
    offer: "Majakavaht • Klaas on terve, aga taht puudub. Vaemlas osatakse uut kedrata.",
    steps: [
      { text: "Sõida üle Männamaa teeristi", to: [650,502], time: 180 },
      { text: "Võta Vaemlast villane taht", to: [858,532], prop: "bag", work: 2 },
      { text: "Vii latern kooli näitusele", to: 1, prop: "lamp", work: 3, say: "Mari • Meie klass teeb veel kakskümmend neli laternat!" },
    ],
  },
  {
    title: "Helkuriring", at: 1, pay: 125,
    offer: "Mari • Märgime rongkäigu tee. Rattaga näed kõige paremini, kus helkureid napib.",
    steps: [
      { text: "Vänta Pompsude juurde", to: 2, cycle: true, prop: "wheel", time: 100 },
      { text: "Kinnita ristmikule helkur", to: [645,265], cycle: true, prop: "sign", work: 2 },
      { text: "Sõida rattaga Keskväljakule", to: squareStop, cycle: true, prop: "flag" },
      { text: "Anna Joonasele rattapump", to: 0, stop: true },
    ],
  },
  {
    title: "Kärdla kohvikutepäevad", at: 0, pay: 165,
    offer: "Joonas • Kohvilähkrid on juba platsis! Kas aitad me õuekohviku lahti teha?",
    steps: [
      { text: "Võta Selverist kohvioad", to: 0, prop: "bag", work: 2, say: "Joonas • Kärdla rahvast hüütakse kohvilähkriteks. Meite kohv peab hea tulema!" },
      { text: "Laena Samaaria juurest laudlina", to: clothingStop, prop: "box", foot: true, work: 2 },
      { text: "Jahvata oad Keskväljakul", to: squareStop, prop: "cafe", foot: true, work: 3 },
      { text: "Vala esimene tass Uudole", to: squareStop, prop: "cafe", foot: true, work: 2, say: "Uudo • Mo meelest ühna hää! Nüid oleks körvale üht kalaleiba tarvis." },
    ],
  },
  {
    title: "Lehtma ahvenad", at: 0, pay: 185,
    offer: "Uudo • Lähme öngitsema! Lehtma kai ääres näkkab, kui kannatust jätkub.",
    steps: [
      { text: "Võta Lehtmast õng", to: [674,122], prop: "box", work: 2, say: "Uudo • Astu kaldale. Hoia õng paigal, kuni kork vee alla kaob." },
      { text: "Püüa kaldalt esimene ahven", to: fishingBank, fish: true, foot: true, work: 5, say: "Uudo • Üks veel, siis jätkub külalistele ka!" },
      { text: "Heida õng uuesti vette", to: fishingBank, fish: true, foot: true, work: 4 },
      { text: "Too saak Keskväljaku kohvikusse", to: squareStop, prop: "cafe", work: 2, time: 160, say: "Joonas • Ahvenaleivad said valmis! Sõrus ootavad nad veel magusat." },
    ],
  },
  {
    title: "Kakskümmend viis kohukest", at: 0, pay: 160,
    offer: "Joonas • Kohukesed lähevad Sõru peolauale. Külmakast peab vastu ainult ühe sõidu.",
    steps: [
      { text: "Paki külmakast Selveri ees", to: 0, prop: "box", work: 2 },
      { text: "Sõida autoga Käina kaudu", to: 3, car: true, time: 120 },
      { text: "Peatu Orjaku sadamas", to: [792,654], car: true, stop: true, time: 95, passenger: true },
      { text: "Toimeta kohukesed Sõru sadamasse", to: 6, car: true, stop: true, time: 130, say: "Leida • Kõik kakskümmend viis on alles. Isegi ükski ots pole sulanud." },
    ],
  },
  {
    title: "Kahe sadama vahel", at: 6, pay: 190,
    offer: "Leida • Mo pillimehed ootavad Heltermaal. Nende kohvrid läksid vale bussi pääle!",
    steps: [
      { text: "Leia kohver Jausa tee äärest", to: [688,700], prop: "bag", work: 2 },
      { text: "Võta teine kohver Kassari teelt", to: [830,626], prop: "bag", work: 2 },
      { text: "Läbi Suuremõisa teerist", to: [912,448], time: 120 },
      { text: "Anna kohvrid Reinule", to: 7, prop: "bag", work: 2, time: 70 },
    ],
  },
  {
    title: "Sinised tuled", at: 7, pay: 210,
    offer: "Rein • Liida korraldab enne rongkäiku õppuse. Proovi patrullidel silmist kaduda!",
    steps: [
      { text: "Sõida autoga Palade väravast läbi", to: [870,328], car: true, prop: "flag", time: 140 },
      { text: "Raputa mõlemad patrullid maha", stars: 2, lose: true, say: "Liida • Hästi sõidetud. Kohtume Tahkunas!" },
      { text: "Korja Kärdlast raadio peale", to: squareStop, prop: "radio", work: 2 },
      { text: "Peatu Tahkuna majaka juures", to: 5, car: true, stop: true, time: 150 },
    ],
  },
  {
    title: "Hiiumaa tuled", at: 5, pay: 300,
    offer: "Majakavaht • Uudo latern on valmis. Süütame saare tuled üksteise järel!",
    steps: [
      { text: "Süüta Tahkuna latern", to: 5, prop: "lamp", work: 2 },
      { text: "Süüta Kõpu latern", to: 4, prop: "lamp", work: 2, time: 190 },
      { text: "Ühenda Sõru sadama valgustus", to: 6, prop: "battery", work: 3, time: 225 },
      { text: "Tõsta Heltermaal lipp", to: 7, prop: "flag", work: 2, time: 210 },
      { text: "Süüta Keskväljaku peotuled", to: squareStop, prop: "lamp", work: 3, time: 170, say: "Uudo • Isa latern põleb jälle. Terve saar näeb seda!" },
    ],
  },
  {
    title: "Kadunud paat", at: 4, pay: 135,
    offer: "Majakavaht • Punane Meretäht ei tulnud sadamasse tagasi. Roni rõdule ja vaata binokliga merele.",
    steps: [
      { text: "Roni Kõpu rõdule. Ava E-ga binokkel ja otsi merelt punast paati", to: 4, scopeBoat: true,
        say: "Majakavaht • Meretäht on leitud! Tule alla ja ütle, kus sa teda nägid." },
      { text: "Mine alla ja teata leiust majakavahile", to: 4, foot: true, reportBoat: true,
        say: "Majakavaht • Sain suuna kätte. Saadan sadamasse teate, aitäh." },
    ],
  },
);

// Pick a clear patch of open sea in the binocular camera's field of view.
// The boat stays put across repeated visits and isn't an enterable vehicle.
let lostBoatAt, lostBoatModel;
function lostBoatSpot() {
  if (lostBoatAt) return lostBoatAt;
  const eye = tower.base + tower.top + 1.62, water = SEA + 0.6;
  let best = Infinity;
  for (const range of [280, 320, 370, 430, 500, 580, 660, 740]) {
    const score = Math.abs(Math.atan2(eye - water, range) - 0.055);
    if (score >= best) continue;
    for (let i = 0; i < 48; i++) {
      const a = i * pi / 24, dx = sin(a) * range, dz = -cos(a) * range;
      const x = tower.x + dx, z = tower.z + dz;
      if (!afloat(x, z)) continue;
      let clear = true;
      for (let t = 0.05; t < 1; t += 0.05) {
        if (ground(tower.x + dx * t, tower.z + dz * t) + 1 >= eye + (water - eye) * t) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      best = score;
      lostBoatAt = [x, z];
      break;
    }
  }
  return lostBoatAt;
}
function showLostBoat(active) {
  const pos = active && lostBoatSpot();
  if (pos && !lostBoatModel) {
    lostBoatModel = boatModel(0xb72d27, "MERETÄHT");
    scene.add(lostBoatModel);
  }
  if (!lostBoatModel) return;
  lostBoatModel.visible = !!pos;
  if (pos) {
    lostBoatModel.position.set(pos[0], SEA + sin(clock * 1.2) * 0.07, pos[1]);
    lostBoatModel.rotation.set(0, 0.8, sin(clock * 1.2) * 0.025);
  }
}
