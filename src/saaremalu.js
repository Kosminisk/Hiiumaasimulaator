// IX. Saare mälu. Append after saarelood.js, which has already scaled the earlier rewards.
// The model field in Paluküla is at 58.97927781 N, 22.81726509 E (OpenStreetMap).
// The school expedition and its missing sample box are fictional. See docs/ajalugu.md.
storyDrives.push({
  title: "Kivi taevast", at: 1, pay: economy.story(165),
  offer: "Mari • Käisime klassiga Palukülas kraatri mudelväljakul. Üks puursüdamiku kast jäi sinna. Kas tood selle näitusele?",
  steps: [
    { text: "Peatu autoga Paluküla tee ääres", to: [808.5, 268.5], car: true, stop: true,
      say: "Mari • On teada, et umbes 455 miljonit aastat tagasi tabas siin merepõhja meteoriit." },
    { text: "Otsi jalgsi mudelväljaku juurest puursüdamiku kast üles", to: [817.27, 271.59], foot: true, hide: true, prop: "box", work: 2,
      say: "Mari • On teada, et Kärdla kraatri läbimõõt on ligikaudu neli kilomeetrit." },
    { text: "Vii kast autoga Kärdla Põhikooli juurde", to: 1, car: true, stop: true,
      say: "Mari • On teada, et aja jooksul täitsid kraatri setted." },
    { text: "Pane kooli juures kiviproovi kõrvale nimesilt", to: 1, foot: true, prop: "sign", work: 2,
      say: "Mari • Üks laps küsis, kas ta võib näitusele kaasa võtta oma kivi. Homme on meil vist tervet lauda vaja!" },
  ],
});
