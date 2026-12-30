// Each chapter contributes one illustrated page to the island's travelling exhibition.
// Stops refer to stable indices in places. Use a separate RNG for each task.
const logbook = [
  ["Kärdla kohvikute päev","Joonas leidis külmiku alt tühja reisialbumi. Mari tahab koolis näidata, kuidas terve saar üheks peoks valmistub. Esimene leht lõhnab kohvi järele.","Kohvitass","Kärdla kohvikutepäev sai alguse 2007. aastal.",[
    [0,"cafe","Jäätisekohvik","Joonas avas Selveri ees akna. Esimesed külalised tulid oma kruusidega. Pane tellimused kandikule."],
    [1,"pairs","Vabrikulinna fotod","Kärdla kalevivabriku ümber kasvas terve linn. Mari näituse fotod kukkusid tuulega põrandale."],
    [2,"net","Vool õuekohvikusse","Volli lubas tuled põlema saada. Sass tõi kuurist kasti juhtmeid, aga ükski ots ei klapi."],
    [9,"photo","Hommikune linnukoor","Kohvikute plakati jaoks on vaja Hiiumaa metsaservalt linnupilte."],
    [1,"knit","Kohvitassi alus","Kooli käsitööring joonistas ruudulisele paberile uue saaremustri."],
    [0,"mosaic","Kadunud tänavaplaan","Külalised otsivad hoovikohvikuid. Aita Joonasel saarekaart kokku panna."]
  ]],
  ["Heltermaa hommik","Kapten Rein ootab mandrilt näitusevitriine. Üks saatekiri jõudis kohale läbimärjana. Otsi üles õige last ja saada praam uuesti teele.","Laevapilet","Heltermaa ja Rohuküla vahel sõidab parvlaev.",[
    [7,"ferry","Esimene praam","Rein tahab kõigepealt kauba sorteerida, muidu sõidavad vitriinid sama praamiga tagasi."],
    [7,"boat","Sadama väravad","Vii lootsipaat läbi märgitud faarvaatri."],
    [0,"pairs","Kadunud saatelehed","Joonas tunneb kõiki kastide omanikke. Otsi kokku ühesugused märgid."],
    [1,"signal","Sadama raadio","Mari sai raadioringilt valguspuldi. Harjuta enne päris valvesse minekut."],
    [7,"fish","Kaiäärne saak","Rein otsib õhtuseks uhhaaks kala. Proovi õnne sadamamuuli varjus."],
    [7,"net","Tuled kaile","Viimane väljumine on hämaras. Tee sadamavalgustus korda."]
  ]],
  ["Käina lahe tiivad","Käina lahte jäid rändlinnud puhkama. Aadu annab sulle vaikse hobuse, et võiksid minna vaatlusrajale loomi häirimata.","Linnusulg","Käina laht on osa Käina lahe ja Kassari maastikukaitsealast.",[
    [3,"horse","Aadu proovisõit","Enne pikemat retke proovi talli kõrval takistusrada."],
    [3,"photo","Lahe kohal","Vaatlustornist paistavad tiivad. Püüa linnud kaadrisse."],
    [6,"pairs","Ränduri märkmik","Leida leidis oma sõidupäevikust lahtisi pildipaare."],
    [9,"knit","Linnukiri","Aita muuseumi jaoks mustrisse põimida lindude rännutee."],
    [3,"mosaic","Kassari teeots","Matkakaart on tallisadula all tükkideks kulunud."],
    [3,"cafe","Tallikohvik","Vaatlejad jõudsid tagasi. Aadu katab laua ja sina aitad tellimustega."]
  ]],
  ["Sõru paadikuur","Sõrus jutustab Leida vanast purjelaevast Alar. Enne sadamapäeva tuleb väikelaevad korda seada ning paadikuuri vana latern uuesti tööle saada.","Laevakell","Sõru sadamas saab näha mootorpurjekat Alar.",[
    [6,"fish","Kaluri hommik","Leida näitab sulle oma lemmikpüügikohta."],
    [6,"ferry","Triigi kaup","Sõru ja Triigi vaheline laev ootab. Jaga last õigetele alustele."],
    [2,"net","Laterna lüliti","Sass otsis kuurist välja vana laevalaterna juhtmestiku."],
    [9,"horse","Kullaranniku kuller","Vii sadamasse uus vasklüliti. Aadu soovitas harjutada metsatuka taga."],
    [6,"signal","Kipri sõnum","Saaremaa poolt vilgub sõbralik tervitus. Saada sama muster vastu."],
    [6,"boat","Sadamapäeva paraad","Sõru väikelaevad ootavad sinu järel. Näita paraadile teed."]
  ]],
  ["Kõpu tuli","Kõpu majakavaht palub tuua pildid saare vanast mereteest. Torni tipus on aega vaid nii palju, kui kulub ühe valgusvihuni.","Majaka lääts","Kõpu tuletorni ajalugu ulatub 16. sajandisse.",[
    [4,"mosaic","Meremehe kaart","Märgi näitusele, kust tuli paistab."],
    [8,"boat","Ümber neeme","Liis juhatab sind Ristna lainete vahele."],
    [4,"signal","Valguse keel","Majakavaht testib lampide süttimise järjekorda."],
    [2,"pairs","Sassi varuosad","Sass ja Volli peavad eristama vanu lampe uutest."],
    [4,"net","Kõpu vooluring","Ühenda torni varulambi ahel."],
    [4,"photo","Tiivad tornis","Vaht tahab saata Marile fotoseeria torni kohal lendavatest lindudest."]
  ]],
  ["Ristna läänetuul","Liisi rannapäeval muutub tuule suund. Too lahelt tagasi poid, otsi üles varustus ning aita vabatahtlikel rand korda teha.","Tuulelipp","Ristna asub Kõpu poolsaarel Hiiumaa lääneservas.",[
    [8,"boat","Lainete vahel","Liis andis sulle päästepaadi. Kontrolli märke kalda ääres."],
    [8,"fish","Lestapüük","Õhtuks lubati rannaköögile värsket kala."],
    [4,"knit","Meretuule vöö","Rannapäeva võitjale kootakse mustriline vöö."],
    [9,"horse","Rannarada","Aadu testib uut rada enne, kui esimesed külalised sadulasse istuvad."],
    [8,"ferry","Lauad ja purjed","Tuul ajas varustuse segamini. Pane kõik paadikuuris õigesse virna."],
    [8,"cafe","Rannaköök","Liis tahab ka ise surfama jõuda. Võta rannaköögi järjekord enda peale."]
  ]],
  ["Tahkuna udus","Põhjarannikul laskub udu. Majakavaht leiab raudtorni trepi alt karbi vanade fotodega. Kas suudad kindlaks teha, mis järjekorras need albumisse käivad?","Raudtorni võti","Tahkuna malmist tuletorn valmis 1875. aastal.",[
    [5,"pairs","Trepi alla peidetud","Säti vanad fotod vitriini paarikaupa."],
    [5,"signal","Uduhoiatus","Harjuta Tahkuna vahiga märgutulede jada."],
    [7,"boat","Lootsi kutse","Rein palub juhatada väikelaevad läbi sadamasuu."],
    [1,"mosaic","Vana rannajoon","Mari võrdleb reisialbumit kooli seinakaardiga."],
    [5,"net","Varugeneraator","Tuletorni varutoide vajab kontrolli."],
    [5,"photo","Udu hajub","Esimesed linnud on jälle näha. Salvesta hetk näituse jaoks."]
  ]],
  ["Hiiu vill ja mets","Mari leidis vana mustrivihiku. Pompsudel on kangasteljed ja Aadul transport. Tee nendega valmis rändnäituse kõige pikem eksponaat.","Villane kinnas","Kärdla kalevivabrik rajati 1829. aastal.",[
    [9,"photo","Metsavärvid","Metsaülem soovitab võtta kanga värvid lindude sulestikust."],
    [3,"horse","Villavoor","Harjuta enne villakottidega minekut mõisa juures rajal."],
    [2,"ferry","Lõngakastid","Volli ajas lõngad sassi. Jaota kastid värvi järgi."],
    [1,"knit","Kalevivabriku kiri","Koolis proovitakse kududa uut näitusekangast."],
    [0,"cafe","Kudujate paus","Joonas lubas kogu seltskonnale kohvi ja kooki."],
    [2,"signal","Telgede rütm","Sass märgib lampidega tallalaudade järjekorda. Korda seda."]
  ]],
  ["Kahe sadama retk","Leida ja Rein panevad proovile su meremeheoskused. Kahe sadama ühine pidulaud vajab värsket saaki ja eksponaadid turvalist ülesõitu.","Kapteni märk","Sõrust saab praamiga Saaremaale Triigi sadamasse.",[
    [6,"boat","Soela väina sõit","Leida annab rooli sinu kätte."],
    [6,"fish","Hommikune püük","Kogu kala sadamate ühise laua jaoks."],
    [3,"pairs","Piletikassa","Aadu leidis sadulataskust terve paki vanu praamipileteid."],
    [7,"ferry","Näituse erivedu","Ühtegi vitriini ei tohi valele reisile saata."],
    [7,"signal","Viimane väljumine","Rein tahab enne väljumist veel kord tuleread läbi proovida."],
    [0,"cafe","Kaptenite õhtusöök","Mõlemad kaptenid on Kärdlas kohal. Joonas vajab leti taga abikäsi."]
  ]],
  ["Saare tulede öö","Peaaegu valmis! Mari ootab viimaseid pilte. Joonas lubas, et avamisel süttivad korraga kõik näituse tuled, isegi kui selleks tuleb terve öö vändata.","Hiiumaa süda","Saar sai ühe albumi võrra rikkamaks. Koolinäitus on avatud!",[
    [8,"fish","Liisi rannalaud","Püüa peo jaoks viimane pannitäis."],
    [4,"mosaic","Kõpu panoraam","Pane kokku näituse suurim kaart."],
    [3,"horse","Aadu auring","Jäta tallirahvaga hüvasti ühe viimase takistusrajaga."],
    [5,"knit","Põhjatähe muster","Aita majakavahil lõpetada albumi riidest kaas."],
    [2,"net","Peotuled","Pompsud saadavad kooli lambiketi. Kontrolli enne veel ühendusi."],
    [1,"pairs","Kümme lehekülge","Mari laotab fotod koolisaali põrandale. Sea viimased paarid paika ja ava näitus!"]
  ]]
]
