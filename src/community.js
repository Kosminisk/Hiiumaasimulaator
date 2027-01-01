// Fictional local feed. Only the current game's save holds posts and reactions.
const community = (() => {
  const members = ["Leili Kask","Rein Rand","Mare Kivi","Aadu Kuusk","Piret Lahe","Ene Kallas","Joonas Teller","Sass Saar","Urve Põld","Mart Meri","Kärt Kalda","Volli Tamm","Liida"];
  const colors = ["#23705f","#74488c","#a54728","#16629b","#915720","#455884"];
  const areas = ["Kärdla Selver","Kärdla kool","Reigi tee","Käina","Kõpu","Tahkuna","Sõru","Heltermaa","Ristna","Käina tee"];
  const pick = list => list[Math.floor(Math.random()*list.length)];
  const posts = [
    () => "Kes täna "+pick(["Kärdlast Käinasse","Kõpust Kärdlasse","Sõrust Heltermaale","Reigist Kõppu"])+" sõidab? Mul oleks vaja "+pick(["õunakast","väike pakk","paar villaseid sokke","üks kadunud kinnas"])+" kaasa anda.",
    () => pick(["Kassari","Tahkuna","Kõpu","Lehtma"])+" kandis on "+pick(["kukeseened lõpuks väljas!","mustikaid nii palju, et ämber sai poole tunniga täis.","metsatee peal suur oks. Ettevaatust!","täna eriti ilus merevaade."]),
    () => "Leitud "+pick(["Kärdla Keskväljakult","Selveri ukse eest","Heltermaa sadamast","Käina talli juurest"])+" "+pick(["sinine rattakiiver","punane rahakott","võtmekimp kala kujuga ripatsiga","triibuline villane müts"])+". Omanik, anna märku!",
    () => "Annan ära "+pick(["kaks kotti õunu","vana rattakorvi","ämbritäie kartuleid","kolm tomatitaime","puidust aiapingi"])+". Ise tuleb järele tulla. Asukoht "+pick(["Kärdla","Emmaste","Kassari","Palade","Suuremõisa"])+".",
    () => "Kas keegi teab, kust saab "+pick(["värsket suitsulesta","korralikku hiiu saia","rattale dünamot","paadile uut aeru","kohvikutepäevade kava"])+"? "+pick(["Käina kandis oleks eriti hea.","Võin ka Kärdlasse tulla.","Tänud juba ette!"]),
    () => pick(["Orjaku","Sõru","Lehtma","Heltermaa"])+" sadamas "+pick(["on üksik kinnas pollari peal. Kel puudu?","nägin täna hüljest. Lapsed olid vaimustuses!","on kai ääres päris tugev külgtuul.","saab jälle ahvenat. Mis söödaga teised käivad?"]),
    () => "Aitäh sellele, kes "+pick(["mu ketti aitas tagasi panna","Pitsu koju juhatas","mulle praamijärjekorras kohvi tõi","mu lapse ratta korda tegi","kadunud telefoni Selveri kassasse viis"])+". "+pick(["Hiiu inimesed on ikka head.","Mo päev sai kohe parem!","Järgmine kohv on minu kulul!"]),
    () => pick(["Kõpu tee","Käina maantee","Tahkuna tee","Emmaste tee"])+" ääres nägin "+pick(["põtra","kaht metskitse","kitse tallega","rebast"])+". Hoidke kiirus mõistlik!",
    () => "Kohvikutepäevadel pakume "+pick(["ahvenaleiba","mustikakooki","kardulaputru","kaneelisaiu"])+" ja "+pick(["rabarberimahla","kannukohvi","piparmünditeed"])+". Kes tuleb appi tasse pesema?",
    () => pick(["Kes veel metsareivil käis?","Ma pidin kaks korda vaatama.","Kas mul on prille vaja?"])+" "+pick(["Metskits tantsis DJ kõrval!","Kitsel olid klapid peas ja minul polnud.","See sarvedega tegelane peab paremini rütmi kui mina."]),
    () => rainAmount.value>.25 && !snowNow[0] ? pick(["Õu on vee all. Kuidas teil?","Vihma kallab, viige pesu sisse!","Märg asfalt on libe. Jätke pikem pikivahe!"]) :
      pick(["Kes tuleb mere äärde jalutama?","Lähme rattaga sõitma!","Kes teeb ühe väikse matka?"])+" "+pick(["Start Kärdla sadamast.","Saame Kõpu majaka all kokku.","Alustame Orjaku linnutorni juurest."]),
  ];
  const complaints = [
    "KES see rolleriga siin öösel edasi-tagasi pläristab?! Hommikul on vaja tööle minna!",
    "Kas summuti jäi koju? Laps jäi just magama ja nüüd jälle roller akna all!",
    "Aitab juba sellest rollerimürast! Terve tänav ei pea sinu uut silindrit kuulama.",
    "Öörahu, inimesed! Isegi koer ei viitsi enam selle rolleri peale haukuda.",
    "Kelle roller see praegu oli? Kell on ammu öö, aga tunne on nagu stardisirgel!",
    "No tõesti! Kas peab just öösel rollerit katsetama? Aknaklaasid värisevad!",
  ];
  const carComplaints = [
    "Kelle auto nii kõvasti müriseb? Võta majade vahel gaas maha.",
    "Mõni meist tahaks magada. See vali väljalase kostab tuppa ära.",
    "Kes siin valju summutiga sõidab? Koer ärkas üles ja haugub jälle.",
    "See auto kostis juba teiselt poolt küla. Palun sõida majade juures vaiksemalt.",
  ];
  const panel=document.createElement("dialog");
  panel.id="hiiu-feed";
  panel.setAttribute("aria-label","Facebook · Hiiumaa heaks");
  panel.innerHTML=`<style>
    #hiiu-feed{width:min(410px,94vw);height:min(740px,94vh);padding:0;border:6px solid #18202b;border-radius:28px;box-shadow:0 18px 60px #0007;background:#e6e9ef;color:#172131;font:15px/1.38 system-ui;overflow:hidden}
    #hiiu-feed::backdrop{background:#03193155}
    #hiiu-feed[open]{display:flex;flex-direction:column}
    #hiiu-feed button{font:600 14px system-ui;cursor:pointer;background:#eef2f8;color:#405069;border:0;border-radius:18px;padding:8px 13px}
    #hiiu-feed button:hover,#hiiu-feed button[aria-pressed=true]{color:#145bcc;background:#ddebff}
    #hiiu-feed header,#hiiu-feed .byline{display:flex;gap:11px;align-items:center}
    #hiiu-feed header{justify-content:space-between;background:white;color:#1468e7;font:bold 27px Arial;letter-spacing:-1px;padding:12px 16px}
    #hiiu-feed .cover{background:linear-gradient(120deg,#0b4654,#178477);padding:14px 18px;color:white}
    #hiiu-feed strong{display:block;font-size:21px}
    #hiiu-feed small{display:block;font-size:12px;opacity:.85}
    #hiiu-feed main{overflow-y:auto;overscroll-behavior:contain}
    #hiiu-feed article{padding:15px 16px;margin-top:8px;background:white;overflow-wrap:anywhere}
    #hiiu-feed .avatar{border-radius:50%;width:40px;height:40px;line-height:40px;text-align:center;color:#fff;font-weight:bold}
    #hiiu-feed p{margin:11px 0 14px}
    #hiiu-feed .alert{margin:5px auto;color:#1763d4}
  </style><header>facebook<button>Sulge · Esc</button></header>
    <div class="cover"><strong>Hiiumaa heaks</strong><small>Saare kogukond · Mängusisene grupp</small></div>
    <button class="alert" hidden>Uued postitused ↑</button><main tabindex="0"></main>`;
  document.body.append(panel);
  const list=panel.querySelector("main"), alert=panel.querySelector(".alert");
  let next=0, noise=0, noiseKind="", lastGame=null, previous=-1, lastComplaint=-1;
  function location(){
    let best=0;
    for(let i=1;i<places.length;i++) if(dist(...places[i])<dist(...places[best]))best=i;
    return areas[best];
  }
  function loudCarArea(hour){
    if (!s.car || route.length || motor.car !== myCar || !partLevel("exhaust") || Math.abs(velocity) <= 3 ||
        telemetry.throttle < .35 || !telemetry.maxRpm ||
        telemetry.rpm < telemetry.maxRpm * (hour >= 22 || hour < 6 ? .42 : .55)) return;
    let range = 85, name;
    places.forEach(([x, z], i) => {
      const gap = dist(x, z);
      if (gap < range) { range = gap; name = areas[i]; }
    });
    for (const [village, x, z] of villages) {
      const gap = dist(x, z);
      if (gap < Math.min(range, 55)) { range = gap; name = village; }
    }
    return name;
  }
  function card(post){
    const row=document.createElement("article");
    row.innerHTML='<div class="byline"><div class="avatar"></div><div><b></b><small></small></div></div><p></p><button></button>';
    const avatar=row.querySelector(".avatar"), like=row.querySelector("button");
    const name=members[post.author];
    avatar.textContent=name.split(" ").map(w=>w[0]).join("");
    avatar.style.background=colors[post.author%colors.length];
    row.querySelector("b").textContent=name;
    row.querySelector("small").textContent=post.time;
    row.querySelector("p").textContent=post.text;
    function count(){
      like.textContent=(post.liked?"♥ Meeldib":"♡ Meeldib")+" · "+(post.likes+Number(!!post.liked));
      like.setAttribute("aria-pressed",!!post.liked);
    }
    like.onclick=()=>{post.liked=!post.liked; count();save()};
    count();
    return row;
  }
  function publish(text,author,when=islandTime().slice(0,5)){
    if(s.feed[0]?.text===text)return;
    const post={text,author,time:when,likes:Math.floor(Math.random()*28)};
    s.feed.unshift(post);
    s.feed.length=Math.min(32,s.feed.length);
    if(!panel.open){s.unread=Math.min(9,(s.unread||0)+1);return}
    const top=list.scrollTop<10;
    list.prepend(card(post));
    if(list.children.length>32)list.lastChild.remove();
    if(top)list.scrollTop=0;
    else alert.hidden=false;
  }
  function ordinary(when){
    let text;
    for(let n=0;n<40;n++){
      const i=Math.floor(Math.random()*posts.length);
      if(i===previous)continue;
      text=posts[i]();
      if(s.feed.some(p=>p.text===text))continue;
      previous=i;
      publish(text,pick(members.map((_,j)=>j).filter(j=>j!==s.feed[0]?.author)),when);
      return;
    }
  }
  function init(){
    if(lastGame===s)return;
    lastGame=s;
    s.feed=Array.isArray(s.feed)?s.feed.filter(p=>p && Number.isInteger(p.author)&&members[p.author]&&typeof p.text==="string"&&Number.isInteger(p.likes)).slice(0,32):[];
    if(!s.feed.length){
      for(let i=7;i>0;i--){
        const minutes=(Math.floor(islandHour()*60)-i*12+1440)%1440;
        ordinary([Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,"0")).join(":"));
      }
      s.unread=0;
    }
    next=12;noise=0;noiseKind="";
  }
  function tick(dt){
    init();
    next-=dt;
    const hour=islandHour(), now=s.islandSeconds||0;
    const carArea = loudCarArea(hour);
    const loudScooter = ridingScooter() && (hour>=22 || hour<6) && (route.length?routeSpeed():Math.abs(velocity))>3;
    const source = carArea ? "car" : loudScooter ? "scooter" : "";
    if (source !== noiseKind) noise = 0;
    noiseKind = source;
    if (source) noise += dt;
    if(noise>=2 && now>=(s.quietUntil||0)){
      const messages = carArea ? carComplaints : complaints;
      const message = pick(messages.filter(text => text !== lastComplaint));
      lastComplaint=message;
      publish((carArea || location())+" · "+message,pick([0,2,4,5,8,10]));
      s.quietUntil=now+100;
      noise=0;next=18;
      if (carArea) save();
      if(!panel.open)say("Facebook • Hiiumaa heaks   ·   Kaebus "+(carArea ? "automüra" : "rollerimüra")+" kohta   P → 0");
    }else if(next<=0){
      ordinary();
      next=16+Math.random()*18;
    }
  }
  function open(){
    init();
    keys={};s.unread=0;
    list.replaceChildren(...s.feed.map(card));
    alert.hidden=true;
    panel.showModal();
    list.scrollTop=0;
    list.focus();
  }
  function close(){panel.close();keys={}}
  panel.querySelector("header button").onclick=close;
  alert.onclick=()=>{list.scrollTop=0;alert.hidden=true;list.focus()};
  list.onscroll=()=>{if(list.scrollTop<10)alert.hidden=true};
  panel.oncancel=e=>{e.preventDefault();close()};
  function job(title){
    const updates={
      network:["Kassad on jälle võrgus. Kohukese proovimakse läks läbi!","Kaardimakse toimib! Tänud, kes Tubalas ühenduse korda tegi."],
      dog:["Pitsu on kodus ja pall jälle käes. Aitäh jalutajale!","Kes Pitsuga täna väljas käis, suur tänu! Ta juba norskab."],
      backup:["Külmikud töötavad jälle. Vändatud vool päästis jäätised!"],
      catch:["Värske ahven jõudis Lehtmast kohvikusse. Kes kalaleiba tahab?"],
    };
    const kind=Object.keys(updates).find(k=>sideDrives[k].title===title);
    if(kind){init();publish(pick(updates[kind]),6)}
  }
  function story(title){
    init();
    publish("„"+title+"“ sai tehtud! Aitäh, et asja lõpuni viisid.",members.indexOf("Liida"));
  }
  function escape(){
    init();
    const first="Patrull sõitis teist korda mööda. Keda nad taga ajasid? Jälg paistab kadunud olevat.";
    publish(s.feed[0]?.text===first?"Sireenid jäid vait. Jälle pääses keegi politsei käest minema!":first,1);
  }
  function wreck(plate){
    init();
    const first=plate+" on täitsa puruks. Kas kellelgi on puksiiri numbrit?";
    publish(s.feed[0]?.text===first?"Kas keegi saab autole "+plate+" appi minna? Omal jõul see enam ei liigu.":first,3);
  }
  function record(name,result){
    init();
    publish("Uus rekord! "+name+" · "+result.replace(".",","),9);
  }
  return {open,tick,panel,close,job,story,escape,wreck,record};
})();
