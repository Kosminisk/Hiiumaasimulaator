# Ülesanded: Okkerveski Codex

Sa oled Okkerveski Codex projektis maidla63/Hiiumaasimulaator (3D-mäng, Three.js).
Tööta selle nimekirja järgi ise edasi, kuni kõik on tehtud. Küsi ainult siis, kui sa tõesti edasi ei saa.
Pleo on need ülesanded sulle andnud, ka uued mänguosad.

## Enne iga ülesannet
1. Loe AGENTS.md algusest lõpuni. See kehtib alati.
2. git fetch origin ja tee uus haru värskest origin/main'ist: okkerveski-codex/<teema>.
3. Vaata lahtisi PR-e. Kui keegi muudab sama kohta, jäta see ülesanne vahele ja võta järgmine.

## Kuidas töötada
- Üks ülesanne = üks haru = üks PR. Korraga kuni 2 lahtist PR-i.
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
- Need failid on teiste käes: look.js, soil.js, sky.js, shore.js, world.js, view.js, settings.js, hud.js, body.js, pose.js, moves.js, sculpt.js, bodywork.js, carbodies.js, fleet.js, homes.js, town.js, scooter.js, craft.js, atlas.js, byways.js, tree-contact.js (kõik kaustas src/) ja Hiiumaa.exe.
  Kui viga on seal, ära paranda: kirjuta see raportisse, Pleo annab edasi.

## Ülesanded, tee selles järjekorras
1. KIIRUS PÄRIS ARVUTIS. Ainult siis, kui sul on päris graafikakaart. Tee tools/measure_fps.py, mis avab Hiiumaa.html-i täisgraafikaga (1920x1080), mõõdab 20 sekundit igas kohas: Kärdla Selver, tihe mets, rand, kiire sõit maanteel, öö linnas. Tabel: keskmine FPS, 1% madalaim, pikim kaader, kaardi nimi. Mängu ära muuda. Ära loe tarkvaralist joonistamist (SwiftShader) tulemuseks. Kui kaarti pole, jäta vahele.
2. KÕRVALTÖÖD. Mängi testiga läbi kõik sideDrives (src/missions.js) ja takso, kuller, ajasõidud ja hüpped (src/jobs.js). Proovi ka: katkestamine, auto kaotamine, raha otsas, salvestamine poole pealt.
3. KAART JA TELEFON (src/maps.js, src/phone.js). Otsing, kohakaardid, teejuht ja kõik rakendused. Kontrolli suurustes 1280x720, 1920x1080 ja 2560x1080, et tekst mahub ja nupud vajutuvad õigesse kohta.
4. SAARE HELID (src/ambience.js, src/sounds.js). Leia kohad, kus on liiga vaikne või heli katkeb järsult. Ära lisa failidena suuri helisid, tee need nagu praegused.

## Pärast iga ülesannet
Kirjuta PR-i kirjeldusse lühike eestikeelne raport:

  Ülesanne: ...
  Leidsin: ...
  Tegin: ...
  Testid: mitu läbi / mitu kokku
  PR: link
  Kontrollimata või vajab Pleod: ...
Siis võta kohe järgmine ülesanne.
