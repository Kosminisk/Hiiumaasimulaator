// Driving missions. This file is only data, so new missions need no other code.
//
// at:    place index from `places`, or [x, z] on the map
// call: true also rings the player, the giver need not be visited (3D only).
// offer: what the giver says. steps run in order. pay: euros at the end, scaled by economy.story.
// Each step has a `text` and any of these:
//   to      drive here (place index or [x, z]); `stop: true` also asks you to stop
//   take    get into the car with this number plate; `from: [x, z, heading]` is where it waits
//   car     true: the step only counts while you are in a car
//   plate   require the vehicle with this plate until the step is complete
//   cycle, foot   require a bicycle or walking, respectively
//   speed   pass at or above this speed in km/h
//   work    interactive task at the target, duration scales the catch animation
//   load    the hero carries the object to the car after the work
//   prop    3D marker from cargo.js. dog and fish enable Pitsu and the rod
//   charge  count bicycle travel. full requires a charged battery to finish work
//   time    seconds for this step; running out fails the mission
//   letter  a single hidden message bottle, examined by hand
//   bottles collect this many bottles around `to`
//   stars   start the step with this many police stars
//   lose    true: shake off the police
//   follow  [x, z] where another driver waits. Tail the car to `to`, on the same road (chase.js)
//   say     line shown when the step is done
//   checkpoint  after a failure the mission goes on from this step. Nothing from the skipped
//           steps is restored, so not where a passenger, charge or car from them is needed
const storyDrives = [
  {
    title: "Esimene ots",
    at: 0,
    offer: "Joonas • Kool ootab jäätist. Võta mu auto parklast!",
    pay: 15,
    steps: [
      { text: "Istu punasesse WMB-sse", take: "036 HIU", from: [773.6, 247.8], say: "Võti on päikesesirmi taga." },
      { text: "Vii jäätis Kärdla kooli", to: 1, car: true, stop: true, time: 60, say: "Mari • Ükski ei jõudnud sulada!" },
    ],
  },
  {
    title: "Pika Maja foto",
    at: townPoint(630,133),
    offer: "Vello • Sinu vanaisa jättis mulle ühe foto. Servas on sinine kalev. Kus see pilt tehti?",
    pay: 10,
    steps: [
      { text: "Võrdle fotot Pika Maja fassaadiga", to: townPoint(630,60), foot: true, stop: true,
        say: "Vello • Kärdla kasvas kalevivabriku ümber. Pikas Majas tegutses vabriku juhtkond. Nüüd on seal muuseum." },
      { text: "Otsi sadama kailt fotol nähtud paati", to: townPoint(680,9), foot: true, stop: true,
        say: "Sina • Paat on läinud. Aga nüüd näen, et Arno hoiab fotol raadiot!" },
      { text: "Näita Vellole foto tagakülge", to: townPoint(630,135), foot: true, stop: true,
        say: "Vello • Näe, siia on kirjutatud Kõpu. Volli viib sinna täna varuosa!" },
    ],
  },
  {
    title: "Kõpu tuli",
    at: 2,
    offer: "Volli • Majakas vajab varuosa, enne kui pimedaks läheb.",
    pay: 40,
    steps: [
      { text: "Leia auto ja sõida Kõppu", to: 4, car: true, stop: true, time: 150, say: "Majakavaht • Just õigel ajal!" },
      { text: "Too vana lamp Pompsudele", to: 2, car: true, stop: true, time: 150, say: "Sass • Sellest teeme diskopalli." },
    ],
  },
  {
    title: "Pompsude proovisõit",
    at: 2,
    offer: "Sass • Paneme mootori proovile. Neli punkti, kell käib!",
    pay: 50,
    steps: [
      { text: "Esimene punkt: metsatee", to: [488, 452], car: true, time: 75 },
      { text: "Teine punkt: ristmik", to: [749, 427], car: true, time: 60 },
      { text: "Kolmas punkt: Selver", to: 0, car: true, time: 50 },
      { text: "Tagasi töökotta", to: 2, car: true, stop: true, time: 55, say: "Volli • Kett… ei, rihm tahab õli." },
    ],
  },
  {
    title: "Vale võti",
    at: 7,
    offer: "Rein • Roheline auto Selveri ees on minu. Võti jäi sisse…",
    pay: 90,
    steps: [
      { text: "Võta roheline WMB Selveri parklast", take: "325 KRD", from: [767.5, 247.9], say: "See ei olnudki Reinu auto?!" },
      { text: "Raputa politsei maha", stars: 2, lose: true, say: "Puhas. Nüüd sadamasse." },
      { text: "Vii auto Heltermaale", to: 7, car: true, stop: true, say: "Rein • Oi. Minu oma oli sinine." },
    ],
  },
  {
    title: "Viimane praam",
    at: 6,
    offer: "Leida • Pass jäi Ristnasse ja praam väljub Heltermaalt!",
    pay: 150,
    steps: [
      { text: "Too pass Ristnast", to: 8, car: true, stop: true, time: 260, say: "Liis • See oli surfilaua all!" },
      { text: "Kihuta Heltermaale", to: 7, car: true, stars: 1, time: 240, say: "Rein • Hoian praami minuti kinni!" },
      { text: "Pargi kai äärde", to: [985, 497], car: true, stop: true, time: 45, say: "Saar on sulle nüüd koduks. Aitäh!" },
    ],
  },
];

// Repeatable side jobs from the phone (P). The code picks places and time.
const sideDrives = {
  dog: {
    title: "Joonase koer Pitsu", note: "Jaluta Pitsuga Kärdlas",
    build: () => ({
      pay: economy.jobs.dog,
      steps: [
        { text: "Võta Pitsu Selveri eest kaasa", to: 0, dog: true, foot: true, work: 1, say: "Joonas • Pitsu tahab iga kord kooli juurest läbi minna." },
        { text: "Jaluta Pitsuga kooli juurde", to: 1, dog: true, foot: true, say: "Mari • Pitsu, kuhu sa selle palli peitsid?" },
        { text: "Otsi Pitsuga Keskväljakult palli", to: squareStop, dog: true, foot: true, hide: true, prop: "ball", work: 2 },
        { text: "Vii Pitsu Joonase juurde tagasi", to: 0, dog: true, foot: true, work: 1, say: "Joonas • Pall käes ja käpad puhtad. Kuidas sul see õnnestus?" },
      ],
    }),
  },
  network: {
    title: "Joonase IT-abi", note: "Selveri kassad on võrgust maas",
    build: () => ({
      pay: economy.jobs.network,
      steps: [
        { text: "Kontrolli Selveri kassaterminali", to: [shop.x, shop.z], shop: true, foot: true, prop: "terminal", work: 2, say: "Joonas • Kassad töötavad, aga ühendus kaob ära. Uuri tugijaama!" },
        { text: "Mõõda signaali Tubalas", to: worldAt(720,338), prop: "radio", work: 3, say: "Sass • Viga on kaablis. Mul on töökojas uus olemas." },
        { text: "Võta Sassilt võrgukaabel", to: 2, hide: true, prop: "box", work: 2 },
        { text: "Ühenda Keskväljaku võrgusõlm", to: squareStop, prop: "terminal", work: 3 },
        { text: "Tee Selveris proovimakse", payment: true, to: [shop.x, shop.z], shop: true, foot: true, prop: "terminal", work: 2, say: "Joonas • Piiks! Esimene kohuke läks läbi." },
      ],
    }),
  },
  backup: {
    title: "Joonase külmaring", note: "Vänta Selveri varuaku täis",
    build: () => ({
      pay: economy.jobs.backup,
      steps: [
        { text: "Ühenda Selveri varuaku dünamoga", to: 0, prop: "battery", work: 2, say: "Joonas • Jäätis juba tilgub! Ainult rattaga vändatud meetritest tuleb voolu." },
        { text: "Vänta Tubala poole", to: worldAt(720,338), cycle: true, charge: true, time: 95 },
        { text: "Näita dünamot Sassile", to: 2, cycle: true, charge: true, prop: "wheel", work: 2, say: "Sass • Tuli juba vilgub. Mine kooli kaudu tagasi!" },
        { text: "Vänta kooli eest läbi", to: 1, cycle: true, charge: true, time: 110 },
        { text: "Vii täis aku Selverisse", to: 0, cycle: true, charge: true, full: true, prop: "battery", work: 2, say: "Joonas • Sügavkülm müriseb! Üks pulgajäätis on sulle ka." },
      ],
    }),
  },
  catch: {
    title: "Õhtune kalapüük", note: "Uudo ootab Lehtma rannas",
    build: () => ({
      pay: economy.jobs.catch,
      steps: [
        { text: "Püüa Lehtma kailt ahven", to: fishingBank, fish: true, foot: true, work: 5, say: "Uudo • Hea saak! Joonasel läheb seda kohvikus tarvis." },
        { text: "Vii kala Joonasele Keskväljakule", to: squareStop, prop: "cafe", work: 2 },
      ],
    }),
  },
  courier: {
    title: "Kuller",
    note: "Õrn kaup, mitu peatust",
    build: (pick) => courierRun(pick.place),
  },
  taxi: {
    title: "Takso",
    note: "Sõiduta saarerahvast",
    build: (pick) => ({
      pay: economy.taxi(pick.far),
      steps: [
        { text: "Võta klient peale", to: pick.start, car: true, stop: true, passenger: true, say: "Klient • " + pick.name + ", palun. Aga ruttu!" },
        { text: "Vii klient: " + pick.name, to: pick.place, car: true, stop: true, time: Math.round(35 + pick.far / (9 * WORLD_SCALE)), say: "Klient • Jäta tagasiraha endale." },
      ],
    }),
  },
  bottles: {
    title: "Taararing",
    note: "Korja kaheksa pudelit",
    build: (pick) => ({
      pay: economy.jobs.bottles,
      steps: [
        { text: "Korja taarat: " + pick.name, to: pick.place, bottles: 8, say: "Kott on täis!" },
        { text: "Vii taara Selverisse", to: 0, say: "Joonas • Automaat töötab, uskumatu!" },
      ],
    }),
  },
  post: {
    title: "Palade postiring",
    note: "Peatu viie postkasti juures. Esimesest peatusest jääb minut.",
    build: () => ({
      pay: economy.jobs.post,
      steps: [[1066,398], [1071,423], [1076,453], [1086,483], [1091,508]].map((to,i) => ({
        text: "Palade  •  Peatu postkasti juures " + (i+1) + "/5",
        to, car: true, stop: true, mailbox: true,
      })),
    }),
  },
  firewood: {
    title: "Küttepuud",
    note: "Võta pikap, laadi metsas puud peale ja vii need kahe maja juurde.",
    build: () => {
      const plate="880 MAA", forest=worldAt(610,477);
      const gates=lots.filter(h=>h.kind!=="shed").map(h=>h.at(homeKinds[h.kind].gate,h.road))
        .filter(([x,z])=>inside(x,z)&&!blocked(x,z));
      const distance=([x,z])=>Math.hypot(x-forest[0],z-forest[1]);
      gates.sort((a,b)=>distance(a)-distance(b));
      const first=gates[0], second=gates.find(([x,z])=>Math.hypot(x-first[0],z-first[1])>60);
      return {pay:economy.jobs.firewood,steps:[
        {text:"Võta pikap 880 MAA",take:plate,from:[...worldAt(520,420),2.2]},
        {text:"Laadi küttepuud pikapisse",to:forest,plate,prop:"box",work:2,load:true},
        {text:"Peatu esimese maja väravas",to:first,plate,stop:true,say:"Aitäh! Täna saab sauna kütta."},
        {text:"Vii ülejäänud puud teise majja",to:second,plate,stop:true,say:"Ahi saab jälle soojaks!"},
      ]};
    },
  },
};

// Move the positions of the stories onto the real island. Runs once, at startup.
function widenStories() {
  for (const story of storyDrives) {
    if (Array.isArray(story.at)) widen(story.at);
    for (const step of story.steps) {
      if (Array.isArray(step.to)) widen(step.to);
      if (Array.isArray(step.from)) widen(step.from);
    }
  }
}
// Time limits were set for the small map. Longer legs give more seconds.
function stepTime(step, before) {
  if (!step.time) return null;
  const spot = (to) => Number.isInteger(to) ? places[to] : to;
  return Math.round(step.time * mapDistance(spot(before), spot(step.to)));
}
