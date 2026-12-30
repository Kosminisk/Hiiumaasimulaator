# Hiiumaa simulaator 3D

![Rattur Kärdla Selveri ees](Hiiumaa.png)

Ava Windows x64 arvutis Hiiumaa.exe või tänapäevases brauseris Hiiumaa.html. Internetti pole vaja. EXE salvestab mängu kasutaja rakenduste andmekausta ja avab selle vaikimisi brauseris. Mänguseis salvestub brauserisse, kui brauser seda lubab. Faili asukoha või brauseri muutmisel võib mäng alata algusest.

3D-vaade vajab WebGL 2 tuge. Kui see puudub, avaneb 2D-kaart, kus saab läbida põhiülesande. Kasuta arvutit ja klaviatuuri.

Alusta Selveri töötaja Joonas Telleri juurest. Too koolist dünamo ning lase Pompsudel see rattale kinnitada. Ainult rattasõit laeb akut.

| Klahv | Tegevus 3D-vaates |
| --- | --- |
| W ja S | Edasi ja tagasi |
| A ja D | Pööra vasakule ja paremale |
| Shift | Vänta kiiremini |
| E | Räägi või kasuta talli |
| B | Vaheta ratast ja hobust pärast talli külastamist |
| M | Ava või sulge saarekaart. Sihtkohta klõpsates algab automaatsõit |
| R ja X | Sõida ülesande juurde või peata automaatsõit |
| T | Alusta Selveri juures Heltermaa sprinti või katkesta võistlus |
| C ja Q | Vaheta kaamerat või graafika kvaliteeti |
| F ja H | Täisekraan ja rattakell |

Kogu teelt viis kuldset kristalli, et saada kümneks sekundiks kiirendus. Sprindis sõida läbi nelja värava. Võistluse ajal on automaatsõit ja kristallide kogumine välja lülitatud. Rekord salvestub mänguseisuga. Uut mängu saab alustada kaardilt.

Tegelased, töökohad ja sündmused on mängu jaoks välja mõeldud. Asulate ja teede paigutus ning vahemaad on ligikaudsed. Kaart ei sobi navigeerimiseks.

## Vaba mäng

Vajuta kohe pärast käivitamist **V** või klõpsa kollasel nupul **Tegevused**. Kõik 11 mängu on kohe saadaval. Vali raskusaste ja mäng. Iga mängu ja raskusastme parim aeg salvestub eraldi. Vaba mäng ei muuda kampaania järge.

## Reisipäevik

Pärast külmikute päästmist vajuta Selveri juures **E**. Kui oled vana versiooni põhiülesande juba lõpetanud, saad samast salvestusest kohe jätkata. **J** avab reisipäeviku, **R** viib järgmise ülesande juurde. Päeviku peatükkide kaardid näitavad peatuste järjekorda. Sõidutee leiad mängu minikaardilt.

Aita Maril korraldada Kärdla Põhikoolis Hiiumaa näitus. Kümnes peatükis ootab kokku 60 ülesannet. Igas ülesandes on neli vooru, kolmandas proovid teist tegevust. Ülesannete seas on rannalindude pildistamine, kohviku tellimused, praamikauba sortimine, takistussõit, kalapüük, purjetamine, mustri kudumine, vooluringid, märgutuled, kaardipusle ja pildipaarid. Peatüki lõpetamisel saad albumisse mälestuse ja 3D-vaatesse uue kiivrivärvi.

Brauser salvestab iga lõpetatud vooru. Pooleli jäänud voor algab uuesti. Enne mängufaili või arvuti vahetamist vali päevikust **Laadi varukoopia alla**. Seejärel ava uues mängus **J → Taasta failist** ja vali JSON-fail. Taastamine asendab praeguse mänguseisu pärast kinnitamist.

## Arendus

Muuda lähtefaile `game.html` ja `world.js`. Kampaania peatükid on failis `story.js`, päevik failides `journal.html` ja `journal.js`, minimängud failides `arcade.js`, `puzzles.js` ja `tables.js`. Käsk `python3 pack.py` pakib need koos Three.js 0.160.0 teegiga faili `Hiiumaa.html`. Teegi MIT-litsents on failis `THREE-LICENSE` ja mängu sees. Windowsi käivitusfaili ehitamiseks käivita selles kaustas Zig 0.13.0 abil `sh build.sh`. Testiks käivita `python3 test_game.py` (Python Playwright ja Chromium).

Codexi ja Claude'i ühised tööreeglid on failis [AGENTS.md](AGENTS.md).

Kampaania kontrollimiseks käivita pärast pakkimist `python3 test_arcade.py`, `python3 test_puzzles.py` ja `python3 test_campaign.py`. Viimane test alustab pärast dünamoülesannet ning kasutab voorude läbimiseks simuleeritud aega, ideaalseid sisendeid ja mõistatuste vihjeid. See ei mõõda inimese mänguaega.

## Kaart

Hiiumaa rannajoon pärineb Wesseli ja Smithi [GSHHG andmestikust](https://www.soest.hawaii.edu/pwessel/gshhg/) (basemap-data-hires 2.0.0, gshhs_f, polügoon 312). Muudetud koordinaadid on HTML-faili massiivis coast. Pikkuskraadist lahutati 22 ja tulemus korrutati 1000-ga, laiuskraad lahutati 59,12-st ja tulemus korrutati 1930-ga. Kontuur ümardati ja lihtsustati tolerantsiga 1,7. Rannajoone andmetele kehtib GNU LGPL v3, vt COPYING.LESSER ja COPYING.
