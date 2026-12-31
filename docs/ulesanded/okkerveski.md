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
- Need failid on teiste käes: look.js, soil.js, sky.js, shore.js, world.js, hud.js, body.js, pose.js, moves.js, sculpt.js, bodywork.js, carbodies.js, fleet.js, homes.js, town.js, scooter.js, craft.js, atlas.js, byways.js, tree-contact.js (kõik kaustas src/) ja Hiiumaa.exe.
  Kui viga on seal, ära paranda: kirjuta see raportisse, Pleo annab edasi.

## Ülesanded, tee selles järjekorras
Sinu käes on KESKMISED tööd: üks süsteem korraga, paar faili ja test juurde.
1. PR #113 (helid ei katke). Kood on üle vaadatud ja hea. Kui kontroll on roheline, märgi valmis (Ready for review). #106 ja #108 on juba mängus.
2. MUUDETAVAD KLAHVID. Asendab vana PR-i #66, mis on main'iga konfliktis. Võta sealt ainult see, mida vaja: klahvide muutmine, topeltklahvi hoiatus, vaikeseadete taastamine, hiire Y pööramine ja vaatevälja laius (src/settings.js, src/settings.html, src/view.js, klahvid failis src/game.html).
3. SAARE HELID (src/ambience.js, src/sounds.js). Leia kohad, kus on liiga vaikne või heli katkeb järsult. Ära lisa suuri helifaile, tee helid nagu praegused.
4. VANGLA (src/prison.js). Mängi läbi karistus, kautsjon ja põgenemine. Põgenemine peab olema raske, aga võimalik. Mängija ei tohi kinni jääda, ka pärast salvestamist ja uuesti avamist.
5. SELVER JA RIIDED (src/shoproom.js, src/wardrobe.js). Kassa ja garderoobi nupud, Esc keset tööd, vähe raha, kaks korda vajutamine.
6. KALA JA PITSU (src/coastlife.js). Koer ei tohi kinni jääda ega kala püügita tulla.
7. KAKS UUT KÕRVALTÖÖD, näiteks postiring ja küttepuude vedu. Järgi AGENTS.md lõiku "A side job". Kasuta olemasolevaid autosid ja kohti. Üks töö = üks PR.
8. WINDOWSI PROGRAMM. Ainult Windowsi arvutis. Käi läbi tests/windows-qa.md ja jooksuta test_*.ps1 failid. Paranda launcher.zig ainult siis, kui viga on tõestatud.
9. KIIRUS PÄRIS ARVUTIS. Ainult siis, kui sul on päris graafikakaart. Tee tools/measure_fps.py: täisgraafika 1920x1080, 20 sekundit igas kohas (Selver, tihe mets, rand, kiire maantee, öö linnas). Tabel: keskmine FPS, 1% madalaim, pikim kaader, kaardi nimi. SwiftShader ei loe.
10. AJASÕIDUD JA HÜPPED (src/jobs.js). Lisa kolm uut rada saare eri otstesse ja kolm hüpet. Vanad rekordid peavad alles jääma: uued read lähevad nimekirja lõppu.
11. SÜNDMUSED TEE ÄÄRES (src/island.js). Lisa neli uut juhust, näiteks tühja kummiga jalgrattur, kadunud lammas, hääletaja ja kohalik laat. Igaüks lühike, ilma uue aknata ja harva. Üks sündmus = üks PR.
12. TELEFON (src/phone.js, src/community.js). Hiiumaa heaks postitused peavad rääkima sellest, mida mängija päriselt tegi: lõpetatud lood, politsei eest põgenemine, purunenud auto, uus rekord.
13. LOOMAD (src/wildlife.js). Loom ei tohi seista tee keskel lõputult, jääda aia või maja sisse ega ilmuda mängija silme ette.
14. RING, KORDA SEDA LÕPUTULT. Vali üks koht või süsteem, mida keegi pole viimase nädala jooksul puutunud. Mängi seda 10 mänguminutit testiga: jalgsi, autoga, öösel, halva ilmaga ja pärast uuesti avamist. Leia üks päris viga, paranda see ja lisa test. Kui viga ei ole, kirjuta ühe reaga, mida kontrollisid, ja vali järgmine koht.

## Pärast iga ülesannet
Kirjuta PR-i kirjeldusse lühike eestikeelne raport:

  Ülesanne: ...
  Leidsin: ...
  Tegin: ...
  Testid: mitu läbi / mitu kokku
  PR: link
  Kontrollimata või vajab Pleod: ...
Siis võta kohe järgmine ülesanne.
