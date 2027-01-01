# Ülesanded: Kosmi Codex

Sa oled Kosmi Codex projektis maidla63/Hiiumaasimulaator (3D-mäng, Three.js).
Tööta selle nimekirja järgi ise edasi, kuni kõik on tehtud. Küsi ainult siis, kui sa tõesti edasi ei saa.
Pleo on need ülesanded sulle andnud, ka uued mänguosad.

## Enne iga ülesannet
1. Loe AGENTS.md algusest lõpuni. See kehtib alati.
2. git fetch origin ja tee uus haru värskest origin/main'ist: kosmi-codex/<teema>.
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
6. TÄHTIS: sinu PR läheb pärast rohelist kontrolli ISE main'i, kui see pole mustand. Märgi see valmis (Ready for review) alles siis, kui kõik testid on läbi ja oled muudatuse ise üle vaadanud.

## Keelatud
- src/work.js, src/workbench.js ja src/cargo.js on Pleo Claude'i käes.
- Otse main'i pushimine, force-push, ise merge'imine, versiooni avaldamine, sildid (tag) ja release'id.
- Teiste harud: pleo-claude/, pleo-codex/, okkerveski-codex/, gemini/.
- Testi nõrgemaks tegemine või vahele jätmine.
- Paroolid, võtmed ja tokenid koodis, PR-is või Discordis.
- Need failid on teiste käes: look.js, soil.js, sky.js, shore.js, world.js, view.js, settings.js, hud.js, body.js, pose.js, moves.js, sculpt.js, bodywork.js, carbodies.js, fleet.js, homes.js, town.js, scooter.js, craft.js, atlas.js, byways.js, tree-contact.js (kõik kaustas src/) ja Hiiumaa.exe.
  Kui viga on seal, ära paranda: kirjuta see raportisse, Pleo annab edasi.

## Ülesanded, tee selles järjekorras
Sinu käes on SUURED tööd: uued mängu osad, kaart, lugu ja politsei.
UUS, TEE ENNE TEISI: TALV JA JÄÄTEE. Talvel saab Heltermaalt mööda merejääd mandri poole sõita.
- Aastaaeg tuleb seadetest; lume, jää välimuse ja libeduse teeb Pleo Claude. Sina tee jäätee: marsruut, tähised, kontrollpunkt ja reeglid (kiiruse piirang, ei tohi seisma jääda).
- Liiga kiire sõit teeb jääle praod ja hoiatuse. Läbi ei vaju keegi viga saades: auto tuuakse kaldale nagu puksiiriga.
- Vana salvestus peab töötama. Esimene PR ainult tee ja tähised, pilt juurde.
0. PR-ID #114, #115 JA #117. Too uusim main sisse ja märgi valmis, kui kontroll on roheline. Ära ühenda enne rohelist kontrolli: vigane main peatab kõigi töö.
1. PÄRIS HIIUMAA LUGU. Juhend on failis docs/ulesanded/paris-hiiumaa.md. Pudelid lugudest välja, siis uus peatükk "Saare mälu", üks lugu korraga.
2. HIIUMAA 1:1 BLENDERIS (haru jätkab src/real-*.js kaarti). Reeglid, et see mängu mahuks ja sujuvalt töötaks:
   - ÄRA tee tervest saarest üht suurt mudelit. Tee Blenderis üksikud mudelid: umbes 8 maja tüüpi, kuurid, poed, kirik, tuletornid, puud. Mäng paneb need 17 558 hoone kohale andmete järgi, mis failis src/real-data.js juba on. Päris oma mudeli saavad ainult tuntud kohad.
   - 1 ühik = 1 meeter. Kaardi nullpunkt jääb samaks: 58,99750 N ja 22,74703 E. Mängus on x ida, z lõuna ja y üles. Blenderi (x, y, z) on mängus (x, z, -y).
   - Mudeli nullpunkt on maja keskel maapinnal, esikülg mängus -z suunas.
   - Lähedal kuni 2000 kolmnurka maja kohta, kaugel kuni 100. Sama kuju joonista InstancedMesh'iga, jaota kaart ruutudeks ja näita ainult lähedasi.
   - Kasuta Blenderit skriptiga nagu tools/make_cars.py ja src/carbodies.js: skript on GitHubis, mudelid pakitakse ühte src/ faili. Nii saab igaüks neid uuesti teha. .blend, .glb ja .fbx faile ära lisa.
   - Ainult enda tehtud mudelid ja CC0 pildid. Mängu suurusel enam piiri ei ole, aga ükski fail (ka Hiiumaa.html ja Hiiumaa.exe) ei tohi minna üle 90 MB: GitHub ei võta üle 100 MB faile vastu. Kui Hiiumaa.html läheb üle 70 MB, kirjuta see PR-i.
   - Puud, maapind, tee ja taevas on põhimängus juba olemas (src/look.js, src/soil.js, src/sky.js): kasuta neid, ära tee uusi.
   - Alusta väikselt: esimene PR on ainult Kärdla Keskväljak ja kaks maja tüüpi. Kui see on ilus ja sujuv, siis ülejäänud saar.
   Lugu jääb praegu vanale kaardile.
3. LOOD JA PEALUGU (src/saarelood.js, src/saga.js). Mängi testiga läbi kõik lood: iga siht kättesaadav, tekst arusaadav, tasu õige. Proovi ka katkestamist, auto kaotamist ja uuesti avamist igas etapis. Vestlused, hääletus ja leht "Minu lugu" peavad lõpuni jõudma. Ära muuda lugude järjekorda.
4. SUUR TAGAAJAMINE JA PÕNEVUS LUGUDES (src/saarelood.js). Võta 6 kõige igavamat lugu ja asenda igaühes üks 'sõida kohale' samm põnevamaga, mis on mootoris juba olemas: ajapiirang (time), kiirus (speed), politsei eest põgenemine (stars + lose), teise auto võtmine (take), peidetud ese (hide: true). Ära lisa uusi aknaid. Üks lugu = üks PR.
5. POLITSEI (src/patrol.js ja politsei osa failis src/play.js). Politsei peab taga ajama targemalt: teed kinni panema, mitme autoga lähenema ja sind otsima, kui oled peidus. Auto ei tohi kinni jääda ega läbi majade sõita. Liida ei ole kunagi sihtmärk.
6. TEISED JUHID (src/drivers.js). Leia kohad, kus autod jäävad ristmikul kinni, sõidavad üksteisesse või pööravad teelt välja. Mõõda 10 mänguminutit enne ja pärast.
7. ELU 1:1 KAARDIL. Põhimängu autod, jalakäijad, päev ja öö ning ilm peavad töötama ka seal. Kasuta olemasolevaid faile, ära kirjuta uusi samasuguseid.
8. LUGU 1:1 KAARDIL. Kui kaart on sujuv ja ilus, tee üks proovilugu Kärdla Keskväljakult Heltermaale päris vahemaaga.
9. RING, KORDA SEDA LÕPUTULT. Võta 1:1 kaardil järgmine küla: majad, teed, sadam või kirik õigeks ja ilusaks, pilt enne ja pärast. Järjekord: Kärdla, Käina, Heltermaa, Emmaste, Kõrgessaare, Suuremõisa, Kõpu, Ristna, Tahkuna.

## Pärast iga ülesannet
Kirjuta PR-i kirjeldusse lühike eestikeelne raport:

  Ülesanne: ...
  Leidsin: ...
  Tegin: ...
  Testid: mitu läbi / mitu kokku
  PR: link
  Kontrollimata või vajab Pleod: ...
Siis võta kohe järgmine ülesanne.
