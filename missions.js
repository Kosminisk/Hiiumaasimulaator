// Driving missions. This file is only data, so new missions need no other code.
//
// at:    place index from `places`, or [x, z] on the map
// offer: what the giver says. steps run in order. pay: euros at the end.
// Each step has a `text` and any of these:
//   to      drive here (place index or [x, z]); `stop: true` also asks you to stop
//   take    get into the car with this number plate; `from: [x, z, heading]` is where it waits
//   car     true: the step only counts while you are in a car
//   time    seconds for this step; running out fails the mission
//   bottles collect this many bottles around `to`
//   stars   start the step with this many police stars
//   lose    true: shake off the police
//   say     line shown when the step is done
const storyDrives = [
  {
    title: "Esimene ots",
    at: 0,
    offer: "Joonas • Kool ootab jäätist. Võta mu BMW parklast!",
    pay: 15,
    steps: [
      { text: "Istu punasesse BMW-sse", take: "036 HIU", from: [773.6, 247.8], say: "Võti on päikesesirmi taga." },
      { text: "Vii jäätis Kärdla kooli", to: 1, car: true, stop: true, time: 60, say: "Mari • Ükski ei jõudnud sulada!" },
    ],
  },
  {
    title: "Vello taara",
    at: 0,
    offer: "Vello • Tuul viis mu taarakoti laiali. Aita korjata!",
    pay: 10,
    steps: [
      { text: "Korja pudelid tee äärest", to: [722, 262], bottles: 6, say: "Kõik kuus käes!" },
      { text: "Vii pudelid Vellole", to: [760, 257], say: "Vello • Sa oled kullatükk. Pant läheb pooleks." },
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
    offer: "Rein • Roheline BMW Selveri ees on minu. Võti jäi sisse…",
    pay: 90,
    steps: [
      { text: "Võta roheline BMW Selveri parklast", take: "325 KRD", from: [767.5, 247.9], say: "See ei olnudki Reinu auto?!" },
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
  courier: {
    title: "Kuller",
    note: "Vii Selveri kotid kohale",
    build: (pick) => ({
      pay: Math.round(8 + pick.far / 22),
      steps: [
        { text: "Võta Selverist kotid", to: 0, stop: true, say: "Kotid on peal. Kohuke on üleval!" },
        { text: "Vii kotid: " + pick.name, to: pick.place, stop: true, time: Math.round(35 + pick.far / 9), say: "Klient • Aitäh, isegi munad on terved!" },
      ],
    }),
  },
  taxi: {
    title: "Takso",
    note: "Sõiduta saarerahvast",
    build: (pick) => ({
      pay: Math.round(10 + pick.far / 18),
      steps: [
        { text: "Võta klient peale", to: pick.start, car: true, stop: true, passenger: true, say: "Klient • " + pick.name + ", palun. Aga ruttu!" },
        { text: "Vii klient: " + pick.name, to: pick.place, car: true, stop: true, time: Math.round(35 + pick.far / 9), say: "Klient • Jäta tagasiraha endale." },
      ],
    }),
  },
  bottles: {
    title: "Taararing",
    note: "Korja kaheksa pudelit",
    build: (pick) => ({
      pay: 12,
      steps: [
        { text: "Korja taarat: " + pick.name, to: pick.place, bottles: 8, say: "Kott on täis!" },
        { text: "Vii taara Selverisse", to: 0, say: "Joonas • Automaat töötab, uskumatu!" },
      ],
    }),
  },
};
