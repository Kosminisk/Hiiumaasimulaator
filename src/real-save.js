// Both maps share progress, but compact-world coordinates have a different scale.
// Anchor a legacy position at a walkable spot near its closest known landmark.
function realSaveLandmarks(game) {
  const started=game.stage>0||game.story>0||game.seen?.length>1||game.gems?.length>0||game.journal?.task>0;
  if(!started||!Number.isFinite(game.x)||!Number.isFinite(game.y))return [];
  const anchors=[
    "Selver", "Kärdla Põhikool", "Pompsude töökoda", "Käina",
    "Kõpu tuletorn", "Tahkuna tuletorn", "Sõru sadam", "Heltermaa sadam",
    "Ristna lõunaranna parkla", "Kärdla-Nõmme metsatee",
  ];
  return anchors.map((name,index)=>{
    const [x,z]=places[index];
    return {name,gap:Math.hypot(game.x-x,game.y-z)};
  }).sort((a,b)=>a.gap-b.gap).map(row=>row.name);
}
