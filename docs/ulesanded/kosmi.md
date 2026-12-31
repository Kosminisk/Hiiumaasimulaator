# Ülesanded: Kosmi Codex

Sa oled Kosmi Codex projektis maidla63/Hiiumaasimulaator (3D-mäng, Three.js).
Tööta selle nimekirja järgi ise edasi, kuni kõik on tehtud. Küsi ainult siis, kui sa tõesti edasi ei saa.
Pleo on need ülesanded sulle andnud, ka uued mänguosad.

## Enne iga ülesannet
1. Loe AGENTS.md algusest lõpuni. See kehtib alati.
2. git fetch origin ja tee uus haru värskest origin/main'ist: kosmi-codex/<teema>.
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
6. TÄHTIS: sinu PR läheb pärast rohelist kontrolli ISE main'i, kui see pole mustand. Märgi see valmis (Ready for review) alles siis, kui kõik testid on läbi ja oled muudatuse ise üle vaadanud.

## Keelatud
- src/work.js, src/workbench.js ja src/cargo.js on Pleo Claude'i käes, kuni haru pleo-claude/otsimine on main'is.
- Otse main'i pushimine, force-push, ise merge'imine, versiooni avaldamine, sildid (tag) ja release'id.
- Teiste harud: pleo-claude/, pleo-codex/, okkerveski-codex/, gemini/.
- Testi nõrgemaks tegemine või vahele jätmine.
- Paroolid, võtmed ja tokenid koodis, PR-is või Discordis.
- Need failid on teiste käes: look.js, soil.js, sky.js, shore.js, world.js, view.js, settings.js, hud.js, body.js, pose.js, moves.js, sculpt.js, bodywork.js, carbodies.js, fleet.js, homes.js, town.js, scooter.js, craft.js, atlas.js, byways.js, tree-contact.js (kõik kaustas src/) ja Hiiumaa.exe.
  Kui viga on seal, ära paranda: kirjuta see raportisse, Pleo annab edasi.

## Ülesanded, tee selles järjekorras
0. PÄRIS HIIUMAA LUGU (Kosmi soov, kõige tähtsam). Juhend on failis docs/ulesanded/paris-hiiumaa.md. Haru A (allikate kontroll) tee kohe.
1. LOOD (src/saarelood.js). Mängi testiga läbi kõik lood alates "Pudelipost" kuni viimaseni. Iga siht peab olema kättesaadav, tekst arusaadav ja tasu õige. Proovi ka: katkestamine, auto kaotamine poole pealt, salvestamine ja uuesti avamine igas etapis. Ära muuda lugude järjekorda.
2. PEALUGU (src/saga.js). Vestlused, peatükid, hääletus lõpus ja leht "Minu lugu". Kõik valikud peavad lõpuni jõudma.
3. PÕNEVUS LUGUDES (src/saarelood.js). Pleo otsus: lugudes ei ole enam kaardi-, sorteerimis- ega nuputamisaknaid, tegelane teeb tööd mängumaailmas. Ära lisa uusi aknaid. Võta 6 kõige igavamat lugu ja asenda igaühes üks 'sõida kohale' samm põnevama sammuga, mis on mootoris juba olemas: ajapiirang (time), minimaalne kiirus (speed), politsei eest põgenemine (stars + lose), teise auto võtmine (take), peidetud ese (hide: true, tuleb haruga pleo-claude/otsimine). Alusta seda ülesannet alles siis, kui see haru on main'is, sest see muudab sama faili. Lugude järjekord, tasu ja tegelaste laused jäävad samaks. Üks lugu = üks PR. Albumi 11 minimängu (journal, arcade, puzzles, tables) jäta rahule: need on nüüd ainult 2D-kaardil.
4. PIKK KATSE. Test, mis mängib automaatselt vähemalt 20 mänguminutit: sõidab, kõnnib, vahetab autot, avab kaardi, telefoni ja seaded. Kontrolli, et vigu ei teki ning geomeetriate, tekstuuride ja helide arv ei kasva lõputult. Paranda leitud lekked lubatud failides.
5. POLITSEI (src/patrol.js ja politsei osa failis src/play.js). Politseiauto ei tohi kinni jääda, läbi majade sõita ega mängija kõrval tühja seista. Tagaajamine peab lõppema, kui oled piisavalt kaua peidus. Liida ei ole kunagi sihtmärk.
6. VANGLA (src/prison.js). Mängi läbi karistus, kautsjon ja põgenemine. Põgenemine peab olema raske, aga võimalik. Mängija ei tohi seina taha ega aia sisse kinni jääda, ka pärast salvestamist ja uuesti avamist.
7. TEISED JUHID (src/drivers.js, src/traffic.js). Leia kohad, kus autod jäävad ristmikul kinni, sõidavad üksteisesse või pööravad teelt välja. Mõõda 10 mänguminutit enne ja pärast.
8. SELVER JA RIIDED (src/shoproom.js, src/wardrobe.js). Kassa ja garderoobi nupud, Esc keset tööd, vähe raha, kaks korda vajutamine.
9. KALA, KAUP JA PITSU (src/coastlife.js, src/cargo.js). Koer ei tohi kinni jääda, kaup kaduda ega kala püügita tulla.
10. WINDOWSI PROGRAMM. Ainult Windowsi arvutis. Käi läbi tests/windows-qa.md ja jooksuta test_*.ps1 failid. Paranda launcher.zig ainult siis, kui viga on tõestatud. Ära lisa Hiiumaa.exe faili PR-i.
11. KAKS UUT KÕRVALTÖÖD. Näiteks postiring ja küttepuude vedu. Järgi AGENTS.md lõiku "A side job". Kasuta olemasolevaid autosid ja kohti. Üks töö = üks PR.
12. EESTI KEEL. Kontrolli mängija tekste nendes failides, mis on sinu ülesannetes: kirjavead, segased laused, sama asi eri nimega. Kui muudad räägitavat rida, tee uus häälesalvestus AGENTS.md järgi või jäta rida muutmata ja pane see raportisse.

## Pärast iga ülesannet
Kirjuta PR-i kirjeldusse lühike eestikeelne raport:

  Ülesanne: ...
  Leidsin: ...
  Tegin: ...
  Testid: mitu läbi / mitu kokku
  PR: link
  Kontrollimata või vajab Pleod: ...
Siis võta kohe järgmine ülesanne.
