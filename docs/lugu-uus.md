# Uus lugu: plaan

See on plaan, koodi ei ole muudetud. Missioonid on nummerdatud 0–67 nagu `s.story` (kokku 68). Hääletus tuleb pärast missiooni 66, missioon 67 on järellugu.

Reeglid, mis ei muutu: missioonide arv, järjekord ja pealkirjad; `s.ending` 1 = kuur jääb, 2 = müün (makstakse `economy.share`); veri ja vigastused puuduvad; relvad ja rusikad on mängulised; Liida võib taga ajada, aga teda ei rünnata; kõik tegelased, olukorrad ja repliigid on meie omad; uusi aknaid ei tule; 2D varurežiim töötab.

## 1. Algus ja laevaga saabumine

**Eeldus.** Sa jätad mandrielu seljataha ja kolid Hiiumaale: kaasas on üks kott, vanaisa Arno kuurivõti ja osa Lehtma paadikuurist. Raha on vähe, töö tuleb leida esimesest päevast ja Raivo pakub kuuri osa eest summat, mis lahendaks kõik mured. Mida rohkem sa saarel tööd teed, seda selgemaks saab, et Raivo tahab kõiki sadamaid ja Arno ei läinud siit ära sel põhjusel, mida räägitakse.

**Saabumine (ainult uues mängus, ei ole loetav missioon).** Pärast peamenüüd: praam udus, lühike kõne mandrilt („kas sa tuled ikka tagasi?“), tekil põrkad kokku Raivo sohvri Kertiga, kelle kohvrivirn läheb uppi, ramp langeb Heltermaal ja sa kõnnid jalgsi kaile. Kell helistab Joonas: ta ei jõua vastu, auto 036 HIU seisab sadama parklas ja pagasnikus on kooli jäätis. Siit jätkub missioon 0 otse, ilma andja juurde kõndimata. Mängija uus algkoht on Heltermaa kai. Vana salvestus jääb oma kohta ja praami ei näe. Vahelejätmine nagu avafilmil.

**Tekstid, mis muutuvad koos algusega (esimene partii):**
- `saga` I peatükk: nimi „Üks kott ja üks võti“, eesmärk „Leia töö ja katus“; avavestlus, lõpukõne (Raivo ootab lepinguga, sina ütled, et tulid siia elama) ja „Minu lugu“ tekst.
- `sagaTalk` 2 („Ma lähen ju täna ära“), 5 („Selle praamiga pidin mina ka minema“) ja 6 („Praam läks eile ära. Ilma minuta“).
- `sagaRide` 5 („Selline oli plaan“) ja 35 („Ma pole veel otsustanud“) sobivad uue eeldusega ümber sõnastada.
- `sagaVote` viimane rida: „Ma tulin siia uut elu alustama. Nüüd tean, milline see on.“
- `sagaRide` on võtmestatud sammu numbriga: iga ümbertehtud missiooni read tuleb üle kontrollida.

## 2. Peategelased

| Tegelane | Tahab | Kaar |
|---|---|---|
| Sina | kodu ja tööd | võõrast, kellel on müüdav osa, saab saarlane, kellel on hääl |
| Joonas (Selver, kohvik) | et asjad töötaks ja keegi ei jääks nälga | esimene sõber ja töövahendaja; õpib abi vastu võtma |
| Raivo | kõik sadamad enne kevadet | sujuv ostja → surve → üksi kraavis → tuleb näitusele; taga on mandri rahastaja Pruul, kes teda ennast pigistab |
| Kert (uus, Raivo sohver) | olla oluline, sõita kiiresti | naljakas püsivastane: kaotab sõidud, jääb talvel hätta, lõpus veab ise näitusekaste |
| Silvi (uus, Raivo paberitöö) | et paberid oleksid korras | viisakas vastane; leiab Pruuli lepingust pettuse ja tuleb keskel (missioon 43) üle |
| Majakavaht | isa kiri jõuaks kohale | kahtlejast tunnistajaks |
| Uudo | mitte mõelda sellele tormiööle | süüdistas Arnot 40 aastat, teeb selle heaks |
| Liis | tuul, laud ja vabadus | seikleja, kes hakkab sadama eest võitlema |
| Mari | et lapsed siia jääksid | paneb kokku näituse |
| Leida, Rein | sadamad lahti | organiseerijad, praami ja Sõru jaoks |
| Sass ja Volli | iga masin tööle | tehniline meeskond, raadio ja autod |
| Aadu | hobused, tall, rahu | ei müü, isegi kui hind kolmekordistub |
| Liida | liiklus korras | range, aus, ajab taga ka Kerti; ei ole kunagi sihtmärk |

## 3. Missioonid peatükkide kaupa

Sammud on `storyDrives` võtmed (`to, stop, car, take, foot, cycle, time, speed, work, load, hide, prop, passenger, stars, lose, fish`). Uue mehaanika lühendid on 4. osas. † = tänane marsruut on 1:1 kaardil liiga pikk: tee kohapeale, jaga abilistega raadio teel või jäta sõit stseeniga vahele. Kindlaid ajalimiite ei kirjutata enne, kui kaart on mõõdetud. Kontrollpunkti (KP) saavad kõik mitmeosalised missioonid ja seda tabelis eraldi ei märgita.

Iga peatüki kõrvaltegevus annab lisakõne või vihje, aga ei lukusta kunagi põhilugu.

### I. Üks kott ja üks võti (0–6)
Raivo on lahke. Kõrvaltegevus: takso (kliendid räägivad, mida Raivo juba ostnud on).

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 0 | Esimene ots † | auto ja jäätis kooli | Joonas juhatab telefonis sadamast välja; jäätis peab kooli jõudma sulamata, Kert üritab su ette trügida. | take, car, time, stop | KN, ST |
| 1 | Pika Maja foto | kolm vaatluskohta | Vello näitab Arno fotot; võrdled fassaadi ja kaid ning märkad, et Silvi pildistab samu kohti. | foot, stop | ST |
| 2 | Kõpu tuli † | varuosa majakasse | Volli varuosa tuleb viia enne pimedat; tee peal helistab Raivo ja teeb esimese pakkumise. | car, time, stop | KN, OL |
| 3 | Pompsude proovisõit | neli punkti kella peale | Sassi proovisõit muutub võiduajamiseks Kerdiga: panus on sinu tööriistakast. | car, time, stop | JL |
| 4 | Vale võti | vale auto, politsei | Võtad „Reinu“ auto, mis on hoopis Kerdi oma; Liida on kannul, auto tuleb ausalt sadamasse tagasi viia. | take, stars, lose, car, stop | ST |
| 5 | Viimane praam † | pass Ristnast, praamile | Leida reisija pass on Ristnas; Kert blokeerib teed, Rein hoiab praami. Lõpus otsustad kai peal, et pileti tagasi müüd. | car, time, stars, stop | PÕ, ST |
| 6 | Läänetuule järel † | Liisi surfilaud Kõppu | Viid Liisi laua remonti nii, et see katuselt ei lenda; Liis räägib, kes vanasti tema lauda parandas. | take, car, stop, time | HO |

### II. Kutsung (7–12)
Saladus avaneb ja Raivo inimesed hakkavad järel sõitma. Kõrvaltegevus: IT-abi ja kalapüük (vanad mehed mäletavad kutsungit).

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 7 | Pudelipost † | pudelikiri, poi, majakavaht | Leiad kirja; Kert näeb seda ka ja sa pead poi juurde jõudma enne teda. | hide, foot, work, stop | JL |
| 8 | Sahisev eeter † | raadio kolmes kohas | Häälestad saatjat mitmes punktis, iga punkt kitsendab otsingut; järel sõidab võõras auto, mis tuleb maha raputada. | prop, work, stop | PÕ |
| 9 | Vändaga saatja | saatja rattal kooli | Vändad saatjat kooli; Sass ja Mari räägivad raadios, signaal katkeb, kui peatud. | cycle, prop, time | KN |
| 10 | Kadunud kutsung † | Mari lennujaama arhiivi | Arhiivis tuleb hiilida Silvist mööda, enne kui ta raamatu „laenab“; Mari ootab autos. | passenger, car, hide, prop, work, stop | HI, KA |
| 11 | Uudo merekott | logiraamat Lehtmast | Too kott; logist on leht välja rebitud ja sa valid, kas küsid Uudolt kohe või ootad õhtuni. | hide, prop, work, time | VA |
| 12 | Enne tormi † | hoiatus läbi saare | Torm tuleb: sina viid aku, Sass ja Rein edastavad ülejäänud hoiatused raadios, sina saadad viimase Heltermaalt. | speed, prop, work, time | KN, OL |

### III. Torm (13–18)
Raivo pakub abi lepingu vastu. Kõrvaltegevus: Joonase külmaring (aku vändamine näitab, mis ilma vooluta juhtub).

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 13 | Viimane kaubik † | generaator Käinasse | Viid generaatori pimedas Käinasse, Kert üritab sind teelt eemale meelitada; koorem ei tohi põrutada. | take, load, plate, work, time | PÕ, HO, OL |
| 14 | Kabjajäljed † | jäljed, mära kaer | Jälitad mära jalgsi jälgede järgi ja meelitad kaeraga tallu; ta kõnnib sinu kannul. | hide, prop, work, foot | KA |
| 15 | Teeviidad tuules † | viitade püstitamine | Keegi on viidad meelega valesti pööranud: parandad need ja märkad, kes seda teeb. Järgned talle. | prop, work, time, stop | JL |
| 16 | Metsaring | pikap ja tööriistad | Puu alt tuleb tööriistad kätte saada enne järgmist murdu; metsaülem tõstab teist otsa. | take, load, plate, work, time | KA, OL |
| 17 | Lääneranniku ekspress † | antenn kiirusväravatega | Antenn Ristnasse: väravad jäävad, viimase paigaldad tormis, Volli loeb raadios signaali. | hide, speed, prop, work, time | KN, HO |
| 18 | Päästepaadi tuli † | kutsungi allikas, latern | Leiad paadi juurest Arno saatja; selgub, et Silvi teadis sellest. Majakavaht loeb ette isa kirja. | foot, hide, prop, work, time | ST, HI |

### IV. Laternad (19–27)
Saar valmistub rongkäiguks, Raivo üritab seda vaikselt nurjata. Kõrvaltegevus: Pitsu jalutamine ja kala kohvikule.

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 19 | Laterna teine elu † | taht Vaemlast | Vaemla taht on „ostetud“: veenad müüjat või teed Silviga vahetuskaupa. | hide, prop, work | VA |
| 20 | Helkuriring | helkurid rattaga | Märgid rongkäigu tee; Kert korjab sildid maha ja sa püüad ta rattaga kinni. | cycle, prop, work | JL |
| 21 | Kärdla kohvikutepäevad | kohviku avamine | Avad kohviku, Raivo avab kõrvale uhkema: teenid külalised endale õigete tellimustega. | prop, work, foot | VA |
| 22 | Lehtma ahvenad | õngitsemine | Õngitsed Uudoga paadis; ta räägib esimest korda sellest ööst. | fish, work, prop, time | OL, ST |
| 23 | Kakskümmend viis kohukest † | külmakast Sõrru | Külmakast ja reisija peavad Sõru jõudma; Rein võtab poole maad enda peale, Kert tahab kasti ümber vahetada. | load, car, passenger, time, stop | HO, PÕ |
| 24 | Kahe sadama vahel † | kohvrid Heltermaale | Pillimeeste kohvrid on valesse autosse läinud: jälitad autot ja saad kohvrid kätte enne praami. | hide, prop, work, time | JL |
| 25 | Sinised tuled † | õppus politseiga | Liida õppus; Kert sõidab sekka ja Liida ajab teid mõlemat. | car, stars, lose, prop, work, stop | KN |
| 26 | Hiiumaa tuled † | viie tule süütamine | Süütad oma kandi tuled, teised süütavad kaugemad sinu raadiokäsu peale; Raivo mehed tõmbavad ühe kaabli välja ja sa parandad selle. | prop, work, time | KN, OL, ST |
| 27 | Kadunud paat | binokliga Meretäht | Leiad majaka rõdult paadi ja juhatad päästjad raadios selleni, nagu Arno tegi. | scopeBoat, foot, stop, reportBoat | KN |

### V. Kaubaring (28–35)
Logiraamat on tõend. Raivo tahab seda kätte. Kõrvaltegevus: kuller (iga õnnestunud saadetis lisab raamatusse rea).

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 28 | Meretähe hommik † | logiraamat, termos | Päästetud mehed on kehvas tujus: viid kuuma kohvi ja kogud nende tunnistused, igaüks räägib isemoodi. | prop, work, stop | ST |
| 29 | Jää Lehtma kastides | kastide sortimine | Võidujooks jääga: külmkamber on välja lülitatud, paned voolu tagasi ja päästad saagi. | prop, work, stop, time | HO |
| 30 | Tuul pöörab Ristnas † | tuule tööd | Raivo maamõõtja on lipud valesti pannud: hiilid ta telgi juurde ja tood mõõdulehe. | prop, work, stop, foot | HI |
| 31 | Rohuküla saadetis † | koorem kolme kohta | Silvi on saatelehed vahetanud; valid õiged kastid ja kohale viid need enne, kui Kert. | prop, work, stop, car | VA, JL |
| 32 | Orjaku vaikne ring | linnuvaatluskoht | Öine valve: Raivo sonar-paat hirmutab linde, pildistad teda kaldalt varjust. | foot, stop, prop, work | HI, OL |
| 33 | Kadunud ujuvpoi † | poi märgistus | Poi on pukseeritud madalikule: lähed paadiga järele ja tood tagasi. | hide, prop, work | OL, HO |
| 34 | Sõru fotokast † | muuseumi avamine | Fotokast kaob avamisel autoga: taga ajad, kuni juht peatub; see on Silvi, kes tahtis ainult üht pilti. | stop, prop, work, foot | JL, ST |
| 35 | Heltermaa tagasikoorem † | pakkide ring | Logiraamat on kaasas ja Kert tahab seda: põgened, Rein ootab teisel pool. Raivo tõstab pakkumise 20 000 peale. | car, stop | PÕ, KN |

### VI. Sügislaat (36–44)
Raivo üritab laata rikkuda; Silvi hakkab kahtlema. Kõrvaltegevus: taararing ja küttepuud.

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 36 | Vill enne vihma † | villakotid | Vihm tuleb peale: kotid katuse alla ja õrna koormaga Vaemlasse. | prop, work, load, time | HO, OL |
| 37 | Muster vana foto pealt | puuduv värv | Muster on Arno ema oma; vana kuduja räägib, kui sa ta koju sõidutad. | passenger, hide, prop, work | KA |
| 38 | Palade meepurgid † | purkide ring | Raivo on turul samad purgid oma sildiga: tõestad märgiste järgi, kelle omad on. | stop, prop, work | VA |
| 39 | Plaaster Ristimäel † | rattaringi märk | Saadad lapsed rattaga läbi, Kerdi furgoon kihutab: suunad selle kõrvale ja hoiad grupi koos. | cycle, prop, work, stop | KA |
| 40 | Väike käru, suur laat | laadakäru koorem | Käru tuleb täis linna viia; Kert pakub „abi“, võtad vastu või mitte. | prop, work, stop, load | HO, VA |
| 41 | Velg pärast kruusa † | logisev ratas | Ratas tuleb jooksu pealt ära: püüad veereva ratta ja parandad kohapeal. | stop, prop, work | JL |
| 42 | Luikedele ruumi † | vaatlusmärk | Raivo vaiad on roostikus: öösel korjad need ära ilma valgustusse jäämata. | foot, prop, work, stop | HI, OL |
| 43 | Mõisa töötoa päev † | tööriistakohver | Vales kohvris on Pruuli leping; Silvi loeb, läheb näost valgeks ja tuleb sinu poole. | hide, car, prop, work | ST, VA |
| 44 | Õhtune viimne purk | laada lõpp | Laada kassa kaob: järgned jälgedele, leiad Kerdi ja otsustad, kas teda häbistada või tööle panna. | prop, work, stop | HI, VA |

### VII. Pikk talv (45–54)
Pruul tõmbab raha tagasi, Raivo jääb üksi. Pööre: saar päästab Raivo. Kõrvaltegevus: küttepuud.

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 45 | Öökülm tallis | talli varud | Hobune on öösel lahti: tood ta jäisel teel tagasi ja paned luugi kinni. | prop, work, car, stop | KA, OL |
| 46 | Võrgud kuuri | kuuri kindlustamine | Torm tõstab katust: hoiad koos Uudoga, igaüks oma otsas, kordamööda. | prop, work, time | KA, OL |
| 47 | Väike aku, pikk öö † | aku Sõrru | Sõru on pime: sõidad lumes vaid oma lõigu, Rein ja Leida viivad edasi; teel helistab Silvi. | load, car, stop | KN, HO |
| 48 | Tuulevari Kõpus † | tuulevaatlused | Liis on lume sees kinni: leiad ta raadio järgi ja viid koju. | prop, work, stop, hide | KN, KA |
| 49 | Kruus pärast sula † | tee kontroll | Raivo furgoon on kraavis: Kert jookseb abi järele, sina tõstad hoiatused ja hoiad teised eemal. | prop, work, foot, stop | ST |
| 50 | Vanad kindad † | kindad | Tõmbate furgooni välja; Leida annab kindad. Valid, kas küsid midagi vastu. | hide, prop, work, stop | KA, VA |
| 51 | Kassari sillajutt † | teemärk | Pruuli mehed tulevad dokumentide järele: viid Raivo enne neid Silvi juurde. | stop, car, prop, work | PÕ, KA |
| 52 | Lumi Palade teeotsas † | helkur, bussitee | Koolibuss jääb lumme: rajad tee ja juhid bussi enda auto järel läbi. | prop, work, stop | KA |
| 53 | Tahkuna varulamp † | lambi patarei | Majakavaht jutustab sellest ööst; süütad laterna käsitsi ja Raivo kuulab. | prop, work, stop | ST, OL |
| 54 | Sulavesi üle tee † | tee hoiatus | Tee ujutab üle enne hääletuskoosolekut: ehitad möödasõidu, Kert tassib kive. | prop, work, foot, stop | KA |

### VIII. Saar, mis jäi koju (55–66)
Pruul tahab nüüd ise sadamaid, Raivo kõigub. Kõrvaltegevus: postiring (kutsed hääletusele).

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 55 | Kärdla kevadring | rattaring linnas | Võiduajamine ratastel Joonase, Liisi ja Kerdiga; finišis jagad näituse kutsed. | cycle, stop, time | JL |
| 56 | Kõpu külalisteraamat † | raamatu leht | Tuul viib lehe: püüad selle taga; majakavaht paneb isa kirja raamatu kõrvale. | foot, stop, prop, work | JL, ST |
| 57 | Vaemla näitusepakk † | villapakk | Pruuli juristid panevad paki aresti: Silvi paberiga veenad valvuri või otsid teise tee. | prop, work, stop | VA, KN |
| 58 | Kailt kööki † | kala kööki | Kala tuleb õhtusöögile, kus hääletajad istuvad; koorem terve ja jutud õiges lauas. | prop, work, car, stop | HO, VA |
| 59 | Mõisapargi pink † | pingi kinniti | Pingile istub Raivo ja räägib, miks tal seda raha vaja on; kuulad või lähed. | stop, hide, prop, work | ST, VA |
| 60 | Sõru teine uks † | näituse avamine | Öösel valvad näitust: keegi hiilib ukse juurde, jälgid teda varjust. See on Uudo, kes toob Arno pildi. | stop, prop, work, foot | HI, OL |
| 61 | Kassari vaiksed kaadrid † | kaks vaatluskohta | Pildistad paadist Pruuli mõõtmispaati, mis on keelualal; tõendid tuleb ära tuua. | foot, stop, prop, work | OL, PÕ |
| 62 | Palade kevadlaat † | purgiring | Laat on hääletuse peaproov: kolm inimest tuleb veenda, igaühel oma mure. | prop, work, stop | VA |
| 63 | Pilet üle Väinamere † | viimane kast mandrilt | Arno päevik tuleb praamiga; Pruuli mees haarab kasti, jälitad teda kail ja Liida peatab ta. | prop, work, car, stop | JL, ST |
| 64 | Lipp enne avamist † | tuulevaatlus | Lipp ja lood Keskväljakule tormituules; Liis sõidab kaasas ja hoiab pakki. | prop, work, stop | KA, HO |
| 65 | Viimane ring enne pidu † | iste, latern, klass | Sõbrad helistavad korraga: valid, kelle aitad enne; teised saavad hiljem su tegemata töö ise valmis. | prop, work, stop | KN, VA |
| 66 | Saar, mis jäi koju † | viimane foto, näitus | Sõidad Leida fotoga koju, teele tulevad lehvitama kõik, keda aitasid; Raivo paneb oma lepingu lauale. Pärast seda hääletus. | prop, work, stop, foot | ST |

### IX. Saare mälu (67)
Elu läheb edasi. Faktilaused („On teada, et …“) jäävad samaks, vt `docs/ajalugu.md`.

| # | Pealkiri | Praegu | Uus versioon | Sammud | Uus mehaanika |
|---|---|---|---|---|---|
| 67 | Kivi taevast † | puursüdamik näitusele | Esimene töö päris elanikuna: Mari klass on kaasas, otsid kastid üles ja üks laps leiab „oma meteoriidi“. | car, foot, hide, prop, work, stop | KA |

**Valikud.** VA salvestab uue välja `s.choices` (vaikimisi tühi; lisada ka `validateAlbum` või `driveSave` juurde). Harud saavad sama missiooni sees kokku või muudavad ainult hilisemaid repliike ja abilisi. Missioonide arvu ega hääletuse lõpuvalikut need ei muuda: hääled on alati võrdselt.

## 4. Uued mehaanikad, missioonide arvu järgi

Olemas juba: vestluskaamera missiooni alguses, jutt sõidu ajal, politsei tähed, auto võtmine, peidetud esemed, ajalimiit ja kiirus, ratas, paat, lennuk, redel ja binokkel, kalapüük, reisija, koorma tassimine, vanglast põgenemine, võiduaja- ja hüppekatsed. Neid ei tehta uuesti.

Suurus sisaldab ka 2D režiimi ja seda, kuidas `test_game.py` sammu ise läbib.

| Lühend | Mis see on | Missioone | Suurus |
|---|---|---|---|
| KP | kontrollpunkt: ebaõnnestumisel jätkub samast etapist | kõik mitmeosalised | väike |
| ST | lavastatud stseen sammu sees: kaamera, tegelased ja sõidukid (ka praami saabumine) | 16 | keskmine |
| OL | sammu tingimus: öö, ilm või paat | 15 | väike |
| KA | kaaslane: inimene, loom või sõiduk käib või sõidab sinuga ja peab kohale jõudma | 14 | keskmine |
| VA | valik kahe vastuse vahel olemasolevas vestlusvaates, salvestatakse | 14 | keskmine |
| KN | telefonikõne: missiooni alustamine ja juhised kõne ajal ilma andja juurde minemata | 13 | väike |
| JL | liikuv siht: jälita, püüa kinni või sõida võidu | 11 | suur |
| HO | õrn koorem loos (kasutab kulleri `jobImpact` loogikat) | 11 | väike |
| PÕ | põgenemine Raivo või Pruuli auto eest (mitte politsei) | 7 | keskmine |
| HI | hiilimine: ära jää vaatevälja (kasutab `sightBlocked` loogikat) | 7 | keskmine |

## 5. Töö järjekord

Üks partii = üks või mitu PR-i (AGENTS.md: väikesed sammud). Enne partiid tehakse selle partii uued mehaanikad, igaüks eraldi PR-ina koos testiga.

| Partii | Missioonid | Enne valmis |
|---|---|---|
| 1 | 0–6, eeldus, saabumine, I peatüki ja hääletuse tekstid | KP, KN, ST, OL, JL, PÕ, HO |
| 2 | 7–12 (Silvi tuleb sisse) | HI, KA, VA |
| 3 | 13–18 | – |
| 4 | 19–27 | – |
| 5 | 28–35 | – |
| 6 | 36–44 (Silvi pööre) | – |
| 7 | 45–54 (Raivo päästmine) | – |
| 8 | 55–61 | – |
| 9 | 62–67 ja mõlema lõpu tekstid | – |

Poolel teel jääb lugu tervikuks, sest selgroog (kuur, kutsung, torm, laternad, logiraamat, talv, hääletus) ei muutu: vana missioon pärast uut on lihtsalt vaiksem. Uus tegelane ei tohi vanas missioonis puududes midagi katki teha. Iga partii järel: kõik testid, eriti vana salvestus keset peatükki.

Kooskõlastada enne alustamist:
- AGENTS.md järgi on lugu Kosmi Codexi töö ja tema nimekirjas on samade missioonide põnevamaks tegemine (ülesanne 4). See tuleb selle plaaniga asendada, mitte teha kõrvuti.
- `src/work.js`, `workbench.js` ja `cargo.js` on Pleo Claude'i käes ning `craft.js` paadisammude jaoks samuti.
- 1:1 kaart: † missioonide lõplikud kohad ja ajad pannakse paika alles siis, kui kaart on mõõdetav.

## 6. Hääled viimasena

Repliigid kirjutatakse ja testitakse kõigepealt tekstina (klipita read on vaikselt). Kui partiid on valmis ja tekst külmutatud, lisatakse `make_voices.py` faili `cast` häälte hulka Kert, Silvi ja Pruul ning jooksutatakse `python3 tools/make_voices.py` ja `python3 tools/pack.py`.
