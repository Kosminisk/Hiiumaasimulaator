# Ülesanded: Okkerveski Codex

Sa oled Okkerveski Codex projektis maidla63/Hiiumaasimulaator (3D-mäng, Three.js).
Tööta selle nimekirja järgi ise edasi, kuni kõik on tehtud. Küsi ainult siis, kui sa tõesti edasi ei saa.
Pleo on need ülesanded sulle andnud, ka uued mänguosad.

## Enne iga ülesannet
1. Loe AGENTS.md algusest lõpuni. See kehtib alati.
2. git fetch origin ja tee uus haru värskest origin/main'ist: okkerveski-codex/<teema>.
3. Vaata lahtisi PR-e. Kui keegi muudab sama kohta, jäta see ülesanne vahele ja võta järgmine.

## Kuidas töötada
- Üks ülesanne = üks haru = üks PR. Korraga kuni 4 lahtist PR-i. Ära oota kontrolli ega ülevaatust, võta kohe järgmine.
- Näita viga enne parandamist testiga või täpsete sammudega. Kui viga ei leia, ütle seda ausalt ja mine edasi. Ära mõtle vigu välja.
- Paranda põhjus, mitte tagajärg. Tee väikseim muudatus, mis töötab. Ära vorminda ega kirjuta ümber koodi, mis ülesandesse ei puutu.
- Enne uut nime või funktsiooni otsi, kas see on juba olemas: kõik failid jagavad samu nimesid.
- Mängija näeb eestikeelset teksti. Vanad salvestused peavad edasi töötama.
- Mäng peab töötama ilma internetita. Kasuta ainult CC0 või enda tehtud pilte ja helisid.
- Ära loo mänguringis igas kaadris uusi objekte, see teeb mängu aeglaseks.

## Enne pr-i
1. python3 tools/pack.py ja lisa Hiiumaa.html samasse commit'i.
2. Jooksuta kõik testid kaustast tests/, mida .github/workflows/check.yml käivitab. Uuele loogikale lisa väike test.
3. Kui muudatus on näha, tee pilt enne ja pärast.
4. Too uusim origin/main sisse. Konflikt failis Hiiumaa.html: lahenda enne src/ failid, siis paki uuesti. Seejärel korda teste.
5. Ava PR mustandina (Draft) ja täida mall. Kirjuta ausalt, mida sa EI kontrollinud.
6. Kui kontroll on GitHubis roheline, märgi PR valmis (Ready for review). Pleo Claude vaatab üle ja ühendab.

## Keelatud
- Otse main'i pushimine, force-push, ise merge'imine, versiooni avaldamine, sildid (tag) ja release'id.
- Teiste harud: pleo-claude/, pleo-codex/, kosmi-codex/, gemini/.
- Testi nõrgemaks tegemine või vahele jätmine.
- Paroolid, võtmed ja tokenid koodis, PR-is või Discordis.
- Need failid on teiste käes: look.js, soil.js, sky.js, shore.js, world.js, hud.js, body.js, pose.js, moves.js, sculpt.js, bodywork.js, carbodies.js, fleet.js, homes.js, town.js, scooter.js, figure.js, figures.js, atlas.js, byways.js, tree-contact.js (kõik kaustas src/) ja Hiiumaa.exe.
  Kui viga on seal, ära paranda: kirjuta see raportisse, Pleo annab edasi.

## Ülesanded, tee selles järjekorras
Sinu käes on KESKMISED tööd: üks süsteem korraga, paar faili ja test juurde.
Eelmine nimekiri (klahvid, saare helid, vangla, Selver, Pitsu, kõrvaltööd, sündmused, telefon, loomad) on tehtud ja mängus. Aitäh! Siit läheb edasi:

UUS, TEE ENNE TEISI: KOHTUMISED TEE ÄÄRES. Nagu lammas ja tühja rehviga rattur: veel kuus juhuslikku olukorda (nt kütuseta auto, eksinud turist, heinakoorem teel, kalamees küüti ootamas, lahti pääsenud lehm, maha kukkunud kast).
- Kasuta olemasolevat lamba ja ratturi loogikat, ära tee uut süsteemi. Korraga üks kohtumine, mitte tihedamini kui praegu.
- Üks kohtumine = üks PR koos testiga. Keegi ei saa viga.

1. LOOMADE VÄLIMUS (src/wildlife-model.js). Põder, metskits ja koer Pitsu (src/coastlife.js) peavad välja nägema nagu päris loomad: õige kehakuju, jalad liigestega, karv ja sarved. Tee mudel Blenderis ilma aknata (skript kausta tools/, nagu tools/make_cars.py) või ainult CC0 mudelist. Kõnd ja põgenemine peavad jääma tööle. Üks loom = üks PR, pilt enne ja pärast.
2. LIIKLUS (src/drivers.js). Sõida tunni aja jagu testiga kaasa ja otsi: autod üksteise sees, seisma jäänud autod, vales suunas ringi sõitmine, möödasõit kurvis. Paranda põhjus.
3. LIIKLUS ÖÖSEL JA VIHMAS (src/drivers.js, src/lamps.js). Teised autod panevad pimedas tuled põlema, sõidavad vihmas aeglasemalt ja hoiavad pikemat vahet.
4. ILM (src/atmosphere.js). Üleminek päikesest vihma ja udusse peab olema sujuv. Lisa äike: harv välk ja kaja, mis tuleb hiljem kui valgus. Säästlikus vaates ilma lisakuluta.
5. PAADID JA SADAM (src/craft.js, vabastan selle faili sulle). Paat peab lainetel kõikuma, pöördel kalduma ja tühikäigul aeglaselt peatuma. Rannast ja kaist ei tohi läbi sõita.
6. SÕIDU HELID (src/sounds.js). Kruus, asfalt, rohi ja märg tee peavad kõlama erinevalt, piduri- ja libisemisheli peab algama ja lõppema sujuvalt.
7. LAHTISED ESEMED. Tee ääres kastid, prügikastid ja koonused, mida auto lükkab ja mis veerevad edasi. Kasuta InstancedMesh'i ja ühte korduvat massiivi, kuni 40 eset mängija ümber. Tee alguses üks lühike PR ainult kastidega.
8. KIIRUS PÄRIS ARVUTIS. Ainult siis, kui sul on päris graafikakaart. Tee tools/measure_fps.py: täisgraafika 1920x1080, 20 sekundit igas kohas (Selver, tihe mets, rand, kiire maantee, öö linnas, kümme inimest lähedal). Tabel: keskmine FPS, 1% madalaim, pikim kaader, kaardi nimi. SwiftShader ei loe.
9. WINDOWSI PROGRAMM. Ainult Windowsi arvutis. Käi läbi tests/windows-qa.md ja jooksuta test_*.ps1 failid. Paranda launcher.zig ainult siis, kui viga on tõestatud.
10. RING, KORDA SEDA LÕPUTULT. Vali üks koht või süsteem, mida keegi pole viimase nädala jooksul puutunud. Mängi seda 10 mänguminutit testiga: jalgsi, autoga, öösel, halva ilmaga ja pärast uuesti avamist. Leia üks päris viga, paranda see ja lisa test. Kui viga ei ole, kirjuta ühe reaga, mida kontrollisid, ja vali järgmine koht.

## Pärast iga ülesannet
Kirjuta PR-i kirjeldusse lühike eestikeelne raport:

  Ülesanne: ...
  Leidsin: ...
  Tegin: ...
  Testid: mitu läbi / mitu kokku
  PR: link
  Kontrollimata või vajab Pleod: ...
Siis võta kohe järgmine ülesanne.
