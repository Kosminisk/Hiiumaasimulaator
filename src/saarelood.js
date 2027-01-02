// Append only, after Liis's surf wagon. Save files store the number of completed stories.
// work: press E at the object and the hero does it by hand for that many seconds; shop and fish open a window. hide: put the object out of sight near the mark. cycle: pedal a bicycle. speed: minimum km/h.
const fishingBank = widen([682,122]);
storyDrives.push(
  // 8–13. A message washed ashore leads to an old coastal radio network.
  {
    title: "Pudelipost", at: 8, pay: 70,
    offer: "Liis • Ristna randa uhuti pudel kirjaga. Ümber on sama sinine kalev nagu Vello fotol!",
    steps: [
      { text: "Leia Ristna rannast pudelikiri", to: [75,350], foot: true, hide: true, letter: true, work: 2, say: "Liis • Siin on Ristna tuletorn veel raudsõrestikuga, nagu ta ehitati aastal 1874. All on Kalana poi number." },
      { text: "Võrdle Kalana poi tähist kirjaga", to: [86,383], hide: true, foot: true, prop: "buoy", work: 2, say: "Liis • Sama märk on Kõpu majaka uksel." },
      { text: "Näita kirja majakavahile", to: 4, stop: true, say: "Majakavaht • See on mu isa käekiri!" },
    ],
  },
  {
    title: "Sahisev eeter", at: 4, pay: 85, call: true,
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
      { text: "Otsi arhiivikastist kutsungit", to: [842,262], hide: true, prop: "box", work: 3, say: "Mari • See on päästepaadi kutse. Uudo sõitis sellega!" },
      { text: "Vii Mari Selveri juurde", to: 0, car: true, stop: true },
    ],
  },
  {
    title: "Uudo merekott", at: townPoint(635.5,133.6), pay: 110,
    offer: "Uudo • Mu vana merekott jäi Lehtma sadamasse. Seal on paadi logiraamat.",
    steps: [
      { text: "Sõida Tahkuna teeristile", to: [621,170], time: 120 },
      { text: "Too Lehtmast merekott", to: [674,122], hide: true, prop: "bag", work: 2, say: "Uudo • Vaata viimast lehekülge. Seal on joonis." },
      { text: "Kontrolli Tahkuna laternat", to: 5, prop: "lamp", work: 3, say: "Majakavaht • See näitab teed Heltermaale." },
    ],
  },
  {
    title: "Enne tormi", at: 5, pay: 140,
    offer: "Majakavaht • Tuul tõuseb. Hoiata sadamat, enne kui levi kaob!",
    steps: [
      { text: "Ületa teerist vähemalt 40 km/h", to: [621,170], speed: 40, prop: "flag", time: 80 },
      { text: "Võta Kärdlast varuaku", to: 0, prop: "battery", work: 2, time: 100 },
      { text: "Sõida Palade kaudu", to: [870,328], time: 80, checkpoint: true },
      { text: "Saada Heltermaalt tormihoiatus", to: 7, prop: "radio", work: 3, time: 105, say: "Rein • Viimane praam jõudis kai äärde." },
    ],
  },

  // 14–19. The storm cuts the power along the southern coast.
  {
    title: "Viimane kaubik", at: 7, pay: 150,
    offer: "Rein • Praam tõi generaatori. Võta sadama kaubik ja vii see Käinasse.",
    steps: [
      { text: "Istu valgesse kaubikusse 612 KAU", take: "612 KAU", from: [965,470,1.9] },
      { text: "Laadi generaator peale", to: 7, prop: "box", work: 3, load: true, plate: "612 KAU" },
      { text: "Sõida Vaemla teeristile", to: [866,518.7], plate: "612 KAU", time: 95 },
      { text: "Ühenda talli generaator", to: 3, prop: "battery", work: 3, plate: "612 KAU", say: "Aadu • Tuli põleb! Üks latritest on aga tühi." },
    ],
  },
  {
    title: "Kabjajäljed", at: 3, pay: 120,
    offer: "Aadu • Mära ehmus müristamise peale. Vaata, kuhu jäljed viivad.",
    steps: [
      { text: "Uuri jälgi Jausa teeotsas", to: [704,577], hide: true, prop: "sign", work: 2 },
      { text: "Otsi jälgi külateelt", to: [690,690], hide: true, prop: "sign", work: 2, say: "Leida • Ta tuli mööda randa otse sadamasse!" },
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
      { text: "Tõsta saekast pikapisse", to: [610,477], plate: "880 MAA", prop: "box", work: 2, load: true },
      { text: "Sõida läbi Tubala", to: [720,338], plate: "880 MAA", time: 105 },
      { text: "Peatu töökoja ees", to: 2, plate: "880 MAA", stop: true, time: 110, say: "Sass • Meil läheb seda saagi kohe vaja." },
    ],
  },
  {
    title: "Lääneranniku ekspress", at: 2, pay: 165,
    offer: "Sass • Ristnas oodatakse uut antenni. Kas jõuad enne järgmist tuulepuhangut?",
    steps: [
      { text: "Võta antenn töökojast", to: 2, hide: true, prop: "radio", work: 2 },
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
      { text: "Püüa Kalana kaldal raadiokutsung kinni", to: [105,374], foot: true, prop: "radio", work: 3, say: "Liis • Sain numbri kätte! Sama poi, mis oli märgitud Kõpu majakavahi kirjas." },
      { text: "Lülita poi saatja välja", to: [86,383], hide: true, prop: "buoy", foot: true, work: 3, time: 40, say: "Liis • Siin see ongi. Paat on kuivale tõmmatud." },
      { text: "Vii vana latern Kõppu", to: 4, prop: "lamp", work: 2, say: "Majakavaht • Teeme laterna korda ja süütame selle saare peol." },
    ],
  },

  // 20–27. The island prepares a lantern procession.
  {
    title: "Laterna teine elu", at: 4, pay: 175,
    offer: "Majakavaht • Klaas on terve, aga taht puudub. Vaemlas osatakse uut kedrata.",
    steps: [
      { text: "Sõida üle Männamaa teeristi", to: [650,502], time: 180 },
      { text: "Võta Vaemlast villane taht", to: [858,532], hide: true, prop: "bag", work: 2 },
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
    title: "Lehtma ahvenad", at: townPoint(635.5,133.6), pay: 185,
    offer: "Uudo • Lähme öngitsema! Lehtma kai ääres näkkab, kui kannatust jätkub.",
    steps: [
      { text: "Võta Lehtmast õng", to: [674,122], hide: true, prop: "box", work: 2, say: "Uudo • Astu kaldale. Hoia õng paigal, kuni kork vee alla kaob." },
      { text: "Püüa kaldalt esimene ahven", to: fishingBank, fish: true, foot: true, work: 5, say: "Uudo • Üks veel, siis jätkub külalistele ka!" },
      { text: "Heida õng uuesti vette", to: fishingBank, fish: true, foot: true, work: 4 },
      { text: "Too saak Keskväljaku kohvikusse", to: squareStop, prop: "cafe", work: 2, time: 160, say: "Joonas • Ahvenaleivad said valmis! Sõrus ootavad nad veel magusat." },
    ],
  },
  {
    title: "Kakskümmend viis kohukest", at: 0, pay: 160,
    offer: "Joonas • Kohukesed lähevad Sõru peolauale. Külmakast peab vastu ainult ühe sõidu.",
    steps: [
      { text: "Paki külmakast Selveri ees", to: 0, prop: "box", work: 2, load: true },
      { text: "Sõida autoga Käina kaudu", to: 3, car: true, time: 120 },
      { text: "Peatu Orjaku sadamas", to: [792,654], car: true, stop: true, time: 95, passenger: true },
      { text: "Toimeta kohukesed Sõru sadamasse", to: 6, car: true, stop: true, time: 130, say: "Leida • Kõik kakskümmend viis on alles. Isegi ükski ots pole sulanud." },
    ],
  },
  {
    title: "Kahe sadama vahel", at: 6, pay: 190,
    offer: "Leida • Mo pillimehed ootavad Heltermaal. Nende kohvrid läksid vale bussi pääle!",
    steps: [
      { text: "Leia kohver Jausa tee äärest", to: [688,700], hide: true, prop: "bag", work: 2 },
      { text: "Võta teine kohver Kassari teelt", to: [830,626], hide: true, prop: "bag", work: 2 },
      { text: "Kolmas kohver sõidab võõra autoga! Järgne talle, aga hoia vahet", follow: [760,483], to: [947,498], car: true, checkpoint: true,
        say: "Auto peatus Heltermaa sadama lähedal. Kohver on käes!" },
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
      { text: "Mine alla ja teata leiust majakavahile", to: 4, foot: true, stop: true, reportBoat: true,
        say: "Majakavaht • Sain suuna kätte. Saadan sadamasse teate, aitäh." },
    ],
  },
);

// 29–67. Keep the original story indices: an old save at 28 opens Meretähe hommik.
{
  const kalana = [92, 383], luidja = [404, 354], reigi = [490, 318.7],
    lehtma = [674, 122], ristimagi = [645, 265], tubala = [720, 338],
    palade = [870, 328], vaemla = [858, 532], kassari = [830, 626],
    orjaku = [792, 654], loss = [912, 448], sarve = [1022, 512],
    emmaste = [622, 752], jausa = [704, 577];
  const visit = (to, text, rules = {}) => ({ to, text, stop: true, ...rules });
  const task = (to, text, prop) => ({ to, text, prop, work: 2 });
  const lost = (to, text, prop) => ({ ...task(to, text, prop), hide: true });
  const add = (title, at, pay, offer, steps, ending) => {
    const speaker = offer.split(" • ")[0];
    steps[steps.length - 1].say = speaker + " • " + ending;
    storyDrives.push({ title, at, pay, offer, steps });
  };

  // 29–36: Meretäht tuleb tagasi ja sadamad seavad tormijärgse kaubaringi korda.
  add("Meretähe hommik", 4, 125,
    "Majakavaht • Meretäht sai ööga kaldale. Vii Kalana meestele termosega kohvi ja pane paadi leidmine kirja.", [
      task(4, "Pane Meretähe leiukoht logiraamatusse", "box"),
      visit(kalana, "Vii termos Kalana kai algusse"),
      visit(8, "Vaata, kas Liis sai paadi kohta teate"),
    ], "Nüüd teab terve rannik, et mehed on ilusasti kaldal.");
  add("Jää Lehtma kastides", 5, 135,
    "Uudo • Lehtmas on püük sees, aga paadi kõik kastid on omavahel segi. Lest ei oota sul lõunani.", [
      visit(lehtma, "Peatu Lehtma sadama juures"),
      task(lehtma, "Sorteeri saak, tarvikud ja parandamist vajavad asjad", "box"),
      visit(0, "Too puhas kast Kärdlasse tagasi"),
    ], "Kala läks jääle ja katkine kahv parandusse. Sedasi saab homme jälle merele.");
  add("Tuul pöörab Ristnas", 8, 140,
    "Liis • Ära praegu lauda vette vii. Vaata, mis lipp teeb, ja aita mul rannaring ära lõpetada.", [
      task(8, "Pane tuulise õhtu tööd õigesse järjekorda", "flag"),
      visit(kalana, "Vaata kai juures, kas paadid on kaldas"),
      task(4, "Jäta majakavahile tuulenäit", "radio"),
    ], "Hea. Mõni päev ongi õige laine see, mille jätad sõitmata.");
  add("Rohuküla saadetis", 7, 150,
    "Rein • Üks kast tuli praamiga, teine on siinsamas kuuris. Enne lõunat peame väikesele kärule koorma peale saama.", [
      task(7, "Koosta Heltermaal tellimusele vastav koorem", "box"),
      visit(loss, "Jäta tööriistad Suuremõisa juurde"),
      visit(6, "Vii Sõru post ja varuaku kai juurde"),
    ], "Üks sõit, kolm asja kohal. Just nii siin hakkama saab.");
  add("Orjaku vaikne ring", 3, 125,
    "Aadu • Lahes on linnud pausil. Mari tahtis teada, millisest kaldapunktist saab vaadata nii, et neid üles ei aja.", [
      visit(orjaku, "Peatu Orjaku sadama juures ja vaata lahe poole", { foot: true }),
      visit(kassari, "Märgi Kassaris üles vaikne vaatluskoht", { foot: true }),
      task(1, "Pane kooli jaoks vaatluskoha kaart kokku", "box"),
    ], "Nüüd saab klass minna sinna, kust linnud jäävad ka pärast meid paigale.");
  add("Kadunud ujuvpoi", 6, 125,
    "Leida • Pärast tormi on üks poi vales kohas. Uue numbri asemel otsi kõigepealt vana sedel üles.", [
      lost(6, "Kontrolli Sõru kuuris poi tähist", "buoy"),
      visit(orjaku, "Otsi sama tähist Orjaku kai märkmikust", { foot: true }),
      task(6, "Anna Leida logiraamatusse kinnitus", "radio"),
    ], "Õige number. Saatsin paranduse ära, pole tarvis uut märki tellida.");
  add("Sõru fotokast", 6, 145,
    "Leida • Muuseumi avamine on ülehomme. Pildid on kohal, aga vanainimene ei pea küll kinnise värava taga ootama.", [
      visit(emmaste, "Võta Emmaste tee juurest varuvõti"),
      task(6, "Sea Sõru muuseumipäeva tööd järjekorda", "box"),
      visit(6, "Tule jalgsi värava juurde avamist kontrollima", { foot: true }),
    ], "Pildid on väljas. Esimene külaline tunneb juba oma isa ära.");
  add("Heltermaa tagasikoorem", 7, 130,
    "Rein • Tagasi ei sõideta tühjalt. Kärdla ootab korduskaste, Suuremõisas on veel üks pakk peale võtta.", [
      visit(loss, "Võta Suuremõisa juurest pakk peale", { car: true }),
      visit(palade, "Peatu Palade tee ääres laadimiseks", { car: true }),
      visit(0, "Too pakid Kärdla kogumispunkti", { car: true }),
    ], "Homme saadame samad kastid tagasi. Kulus vähem kui uute tellimine.");

  // 37–45: laadahooaeg. Vill, mesi, töökojad ja ühine sügislaat.
  add("Vill enne vihma", 3, 145,
    "Aadu • Vii need kaks kotti Vaemlasse enne, kui vihm peale jõuab. Villaladu ajab järje segi, kui sildid kotist kaovad.", [
      task(3, "Kinnita Käinas villakottidele sildid", "bag"),
      task(vaemla, "Sorteeri Vaemla villalao saadetis", "bag"),
      visit(kassari, "Anna lõngakott Kassaris kudujale"),
    ], "Esimene pehme sall on juba vardal.");
  add("Muster vana foto pealt", 1, 120,
    "Mari • Ühel vanal pildil on seesama muster, mida Kassaris kooti. Kas leiad üles, milline värv puudub?", [
      visit(kassari, "Too Kassari juurest kuduja näidis"),
      lost(vaemla, "Leia Vaemla kastist puuduva värvi etikett", "box"),
      task(1, "Kinnita näidis kooli näituse tahvlile", "sign"),
    ], "Õpilased saavad nüüd päris lõnga pildi kõrvale katsuda.");
  add("Palade meepurgid", 1, 140,
    "Mari • Palade laadamees tahab tühjad purgid jälle käiku lasta. Tal läksid need proovipartiiga segamini.", [
      visit(palade, "Võta Palade juures purgikast vastu"),
      task(palade, "Jaga purgid müügiks, tagastusse ja kontrolli", "box"),
      visit(0, "Vii müügikast Kärdlasse"),
    ], "Müügile läks ainult see, mis pidi. Ülejäänud purke ei visanudki ära.");
  add("Plaaster Ristimäel", 1, 115,
    "Mari • Kooli rattaring läheb Ristimäele. Tee enne meid üks rahulik ring ja vaata, kas sildid on alles.", [
      visit(ristimagi, "Vänta rattaga Ristimäe teeotsani", { cycle: true }),
      task(ristimagi, "Kinnita rattaringi suunamärk", "sign"),
      visit(1, "Vänta kooli tagasi", { cycle: true }),
    ], "Nüüd ei pea mina bussiga ees sõitma ja iga teeotsa näitama.");
  add("Väike käru, suur laat", 0, 150,
    "Joonas • Pikk pink näeb kena välja, aga proovi seda enne kärule tõstmist kaaluda. Homme läheb letile ka hinnatahvel.", [
      task(0, "Vali laadakärule tellitud kaup lubatud kaalu piires", "box"),
      visit(squareStop, "Too käru kaup Kärdla Keskväljakule"),
      task(squareStop, "Pane hinnatahvel leti juurde", "sign"),
    ], "Kõik mahtus ühe korraga. Pink jäi seekord kuuri.");
  add("Velg pärast kruusa", 2, 130,
    "Sass • Üks laadakäru hakkas Tubala kruusal kolisema. Too rumm siia, enne kui ratas päris ära kaob.", [
      visit(tubala, "Mine Tubala tee äärde käru juurde"),
      task(tubala, "Võta käru logisev ratas maha", "wheel"),
      task(2, "Kinnita Pompsude juures uued poldid", "wheel"),
    ], "Ratas jälle all. Nüüd keerab käru sinna, kuhu sina keerad.");
  add("Luikedele ruumi", 3, 120,
    "Aadu • Kassari kandi külalised peatuvad tee peal linde vaatama. Näitame, kuhu saab auto ohutult panna.", [
      visit(kassari, "Vaata Kassari tee ääres peatumiskohta", { foot: true }),
      task(orjaku, "Pane Orjakus vaikse vaatluskoha silt välja", "sign"),
      visit(3, "Teata tallis, et silt on paigas"),
    ], "Nüüd ei sõida keegi parema pildi nimel otse roostikku.");
  add("Mõisa töötoa päev", 7, 135,
    "Rein • Ametikool palus tuua näituse tööriistad. Üks kohver läks Paladel laadakastiga segamini.", [
      lost(palade, "Tuvasta kohvri märgistus Paladel", "box"),
      visit(loss, "Vii tööriistad Suuremõisa", { car: true }),
      task(loss, "Kontrolli enne üleandmist kohvri sisu", "box"),
    ], "Kohver on lõpuks õige töökoja käes.");
  add("Õhtune viimne purk", 0, 160,
    "Joonas • Laat pannakse kinni. Too mesi kokku ja vii laenatud asjad tagasi, et järgmine kord julgetaks jälle anda.", [
      task(squareStop, "Paki laadal üle jäänud tarvikud vastavalt veonimekirjale", "box"),
      task(palade, "Jaga laadalt tagasi tulnud purgid", "box"),
      visit(0, "Anna Joonasele tühja laua võti"),
    ], "Kolm purki jäi alles. Üks sulle ja kaks järgmise aasta loosiks.");

  // 46–55: esimene öökülm, sügistorm ja märtsisula.
  add("Öökülm tallis", 3, 145,
    "Aadu • Öösel tõmbas külmaks. Üks põhupakk sai lekkiva katuse alt märjaks. Vali uus koorem.", [
      task(3, "Vali tallile kuiv allapanu, sööt ja tekk", "bag"),
      visit(jausa, "Vii varud Jausa teeotsas ootavale Aadule", { car: true }),
      task(3, "Kinnita talli tuuleluuk", "wheel"),
    ], "Nüüd on hobusel pehme ja kuiv. Viimase teki jätame varuks.");
  add("Võrgud kuuri", 5, 120,
    "Uudo • Suurem laine tuleb peale. Tõmbame Lehtmas kuuri ukse kinni, aga enne vaata varustus läbi.", [
      visit(lehtma, "Peatu Lehtma kalurite kuuri juures"),
      task(lehtma, "Jaga hommikuse püügi varustus ja saak", "box"),
      task(lehtma, "Kontrolli kuuri uksekinnitust", "wheel"),
    ], "Kuur lukus ja võrk kuivamas, ega tuul siia nüüd pääse.");
  add("Väike aku, pikk öö", 7, 150,
    "Rein • Ööks hoiatatakse tugeva tuule eest. Palun vali aku, tööriistad ja Sõru post, enne kui käruga teele lähed.", [
      task(7, "Mahuta varuaku, tööriistad ja post käru peale", "battery"),
      visit(sarve, "Peatu Sarve tee äärde jäetud teate juures", { car: true }),
      visit(6, "Too koorem Sõru sadamasse", { car: true }),
    ], "Väike aku jõudis kohale. Vana laeb uuesti hommikul.");
  add("Tuulevari Kõpus", 8, 130,
    "Liis • Pärast külma fronti kipub laud kuuri seinalt alla. Täna jääme kaldale, aga päeviku tahaks ikkagi täis saada.", [
      task(8, "Koosta Ristna ilmaruande ja sulgemise plaan", "flag"),
      visit(luidja, "Peatu Luidja tee ääres tuulemurdude kontrolliks"),
      task(4, "Anna tuulevaatlused Kõpu majakasse", "radio"),
    ], "Kui homme lipp vaiksemalt käib, läheme jälle vaatama.");
  add("Kruus pärast sula", 9, 135,
    "Metsaülem • Öösel sulas, hommikul oli jälle jää. Lääne pool vajub tee nii pehmeks, et ei taha sinna asjata autoga minna.", [
      task(reigi, "Sea Kõrgessaare kandi teekontrolli tööd järjekorda", "sign"),
      visit(luidja, "Kontrolli Luidja teeotsa ohutust", { foot: true }),
      task(9, "Anna teeolude kohta aruanne", "radio"),
    ], "Märk on väljas. Laseme teel enne suuremate autode lubamist taheneda.");
  add("Vanad kindad", 6, 120,
    "Leida • Sõru kuurist leiti talvekast. Pooled kindad on kuivad, pooled on merevett täis. Aadu tunneb häid tööriistu.", [
      lost(6, "Tee Sõru kuuris tööriistakast lahti", "box"),
      visit(emmaste, "Peatu Emmastes ja anna laenatud kindad tagasi"),
      task(3, "Vali tallile järgmise öö kuiv varu", "bag"),
    ], "Märg olgu kuivamas. Kuivad teevad juba täna tööd.");
  add("Kassari sillajutt", 3, 130,
    "Aadu • Jausa poolt räägitakse, et tee ääres üks märk logiseb. Võta tuulekartmatu sõiduriist, aga järsult ära pidurda.", [
      visit(jausa, "Peatu Jausa teeotsas ja loe hoiatust"),
      task(kassari, "Pinguta Kassari tee ääres suunamärgi poldid", "sign"),
      visit(orjaku, "Kontrolli, kas suunaga sadamasse jõuab"),
    ], "Kord majas. Enne kevadet kontrollime uuesti.");
  add("Lumi Palade teeotsas", 1, 125,
    "Mari • Kooli bussijuht ei näe lumevalli tagant märki. Vii uus helkur ja liigume täna suure katse asemel tasakesi.", [
      task(palade, "Kinnita Palade teeotsale helkur", "sign"),
      visit(tubala, "Vaata Tubala bussipeatuse ligipääsu", { foot: true }),
      visit(1, "Anna õpetajale bussiringi märge"),
    ], "Juba parem. Keegi ei pea nüüd pimedas keset sõiduteed seisma.");
  add("Tahkuna varulamp", 5, 140,
    "Majakavaht • Majaka tuli pole sinu hooldada. Aga kuuri varulatern vajab uut patareid ja Kõpu tahab vana klaasi tagasi.", [
      task(5, "Kontrolli kuuri varulaterna patareid", "lamp"),
      visit(reigi, "Peatu Reigi teeristil ja kontrolli pakendit"),
      visit(4, "Anna vana laternaklaas Kõpu juures üle"),
    ], "Homme on varulatern käepärast ja vana klaas jääb näitusele.");
  add("Sulavesi üle tee", 9, 155,
    "Metsaülem • Vesi tahaks üle tee saada, aga oksad hoiavad kinni. Pane hoiatus ja kutsu asja tundev inimene.", [
      task(reigi, "Pane sulailma kontrollringi tööd õigesse järjekorda", "sign"),
      visit(tubala, "Vaata, kas Tubala teeots on jalakäijale kuiv", { foot: true }),
      task(2, "Saada Pompsude juurest ringi aruanne", "radio"),
    ], "Tee sai märgi enne, kui sinna esimene masin jõudis.");

  // 56–67: saare ring viib kogutud lood tagasi Kärdlasse.
  add("Kärdla kevadring", 0, 125,
    "Joonas • Esimest sooja päikest nägid? Läheme vaatame rattaga, kuidas linn pärast talve välja näeb.", [
      visit(squareStop, "Vänta Keskväljakule", { cycle: true }),
      visit(1, "Sõida rattaga kooli juurde", { cycle: true }),
      visit(0, "Lõpeta rattaring Selveri juures", { cycle: true }),
    ], "Pärast talve on saare esimene rattaring ikka teistmoodi.");
  add("Kõpu külalisteraamat", 4, 125,
    "Majakavaht • Meretähe päevast on külalised meile lugusid jätnud. Too Kalana leht ja lisa raamatusse, enne kui tuul selle viib.", [
      visit(kalana, "Too Kalana kai juurest külalisteraamatu lahtine leht", { foot: true }),
      visit(8, "Palu Ristnas Liisilt pildi jaoks pealkiri"),
      task(4, "Pane leht Kõpu külalisteraamatu vahele", "box"),
    ], "Üks kirjutas ainult „olen tagasi“. Mõnikord sellest täitsa piisab.");
  add("Vaemla näitusepakk", 3, 145,
    "Aadu • Pärast pikka talve tulevad külalised jälle vabrikusse. Üks näitusekast tuleb muuseumisse, ülejäänud tööks jätta.", [
      task(vaemla, "Sorteeri Vaemla kevadise villalao saadetis", "bag"),
      visit(kassari, "Too Kassari juurde valminud näidislõng"),
      visit(1, "Vii kooli märgistatud villanäidised"),
    ], "Nüüd on iga koti peal kirjas, kas see käib näitusele või masinasse.");
  add("Kailt kööki", 5, 145,
    "Uudo • Meil on Lehtmas päris kena saak. Kata jääga kinni, alles pärast vii see Kärdla kööki.", [
      task(lehtma, "Sorteeri Lehtma kala ja varustus", "box"),
      visit(ristimagi, "Peatu Ristimäe tee juures ja kontrolli koormat", { car: true }),
      visit(0, "Vii jahutatud kast Kärdlasse", { car: true }),
    ], "Saab täna pannile. Mis üle jääb, läheb homme supiks.");
  add("Mõisapargi pink", 7, 130,
    "Rein • Suuremõisa pargi pingilt kadus üks kinniti. Töökojas on uus olemas, kui viid vana mõõduks.", [
      visit(loss, "Too Suuremõisa pingi kinniti mõõt"),
      lost(2, "Leia Pompsude juures õige kinnitus", "wheel"),
      task(loss, "Kinnita pargipink enne külaliste tulekut", "wheel"),
    ], "Nüüd võib ka vanem inimene pargiringil rahus puhata.");
  add("Sõru teine uks", 6, 150,
    "Leida • Muuseumi tuleb teine fotopartii. Sedakorda paneme sildid valmis enne, kui külalised väravani jõuavad.", [
      visit(emmaste, "Võta Emmastest näitusevõti"),
      task(6, "Sea fotonäituse avamine järjekorda", "box"),
      visit(6, "Vaata jalgsi külastajate sissepääs üle", { foot: true }),
    ], "Kõige ilusam on see pilt, kus kai peal ei paista veel ühtegi autot.");
  add("Kassari vaiksed kaadrid", 3, 130,
    "Aadu • Vii koolile kaks pilti lahest. Kui kajakas või luik teed annab, siis oled juba liiga lähedal.", [
      visit(orjaku, "Vaata lahte sadamapoolsest punktist", { foot: true }),
      visit(kassari, "Pane kaardile teine vaatluskoht", { foot: true }),
      task(1, "Lisa vaatluskohad näituse kaardile", "sign"),
    ], "Lahte saab vaadata ka teerajalt. Sellest pildist ongi kasu.");
  add("Palade kevadlaat", 1, 140,
    "Mari • Kevadlaadal proovime purgiringi uuesti. Paneme lõpetuseks kirja, kui mitu purki jäi prügisse viimata.", [
      task(palade, "Sorteeri Palade purgid seisukorra järgi", "box"),
      visit(squareStop, "Vii müügipurgid Keskväljaku letile"),
      visit(1, "Too kooli näituse jaoks laadapäeva märge"),
    ], "Õpilased loevad seekord ära purgid, mitte ostetud plastkotid.");
  add("Pilet üle Väinamere", 7, 150,
    "Rein • Näituse viimane kast jõuab mandrilt täna. Kõigepealt tuleb teha tavaline kaubaring, muidu jäävad inimesed pakita.", [
      task(7, "Koosta Heltermaa koorem enne näitusekasti vastuvõttu", "box"),
      visit(6, "Vii Sõru post ja tellitud asjad sadamasse", { car: true }),
      visit(squareStop, "Too näituse viimane kast Kärdlasse", { car: true }),
    ], "Post sai kohalikele ja näitusekast linna. Keegi ei jäänud viimasele ootele.");
  add("Lipp enne avamist", 8, 135,
    "Liis • Kärdla avab õhtul näituse. Panen laua kinni ja viin sinna oma tuulise päeva märkmiku.", [
      task(8, "Lõpeta Ristna tuulevaatlus õiges järjekorras", "flag"),
      visit(4, "Võta Kõpust Meretähe loo koopia"),
      visit(squareStop, "Vii mõlemad lood Keskväljakule"),
    ], "Pool aastat hiljem mäletan täpselt, mida see lipp tookord tegi.");
  add("Viimane ring enne pidu", 0, 160,
    "Joonas • Näituseletile on veel iste, purgid ja hinnatahvel puudu. Tühja käru pärast mitut ringi ei tee.", [
      task(0, "Paki viimaseks laadaringiks õige koorem", "box"),
      task(squareStop, "Ühenda näitusel vana latern", "lamp"),
      visit(1, "Kutsu Mari koos klassiga Keskväljakule"),
    ], "Nüüd on vaid uks lahti teha ja inimesed sisse lasta.");
  add("Saar, mis jäi koju", 1, 300,
    "Mari • Näitus on lahti. Too Sõrust foto, mille Leida kõige lõpuks valis, ja pane see Kärdlas teiste lugude kõrvale.", [
      task(6, "Sea Sõru viimane fotokast näituse jaoks valmis", "box"),
      task(squareStop, "Pane Meretähe foto ja saare kaart kõrvuti", "sign"),
      visit(squareStop, "Vaata jalgsi valminud väljapanekut", { foot: true }),
    ], "Suurest kaardist jäi mulle meelde hoopis see, kui paljud inimesed sellel üksteist aitavad.");
}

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
// Every story is in the list now.
for (const job of storyDrives) job.pay = economy.story(job.pay);
