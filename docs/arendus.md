# Arendamine

Käivita käsud projekti juurkaustas. Mängu lähtekood asub kaustas [src](../src).


Kampaania peatükid on failis `story.js`, päevik failides `journal.html` ja `journal.js`, minimängud failides `arcade.js`, `puzzles.js` ja `tables.js`. Kõigi lähtefailide nimekiri ja juhend ülesannete lisamiseks on failis [AGENTS.md](../AGENTS.md). Käsk `python3 tools/pack.py` pakib need koos Three.js 0.160.0 teegiga faili `Hiiumaa.html`. Teegi MIT-litsents on failis [THREE-LICENSE](../vendor/THREE-LICENSE) ja mängu sees. Joodikute ja jalakäijate liikumine (`moves.js`) pärineb CMU liikumissalvestuste kogust: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Windowsi käivitusfaili ehitamiseks käivita projekti juurkaustas Zig 0.13.0 abil `sh tools/build.sh`. Testiks käivita `python3 tests/test_game.py` (Python Playwright ja Chromium).

Codex ja Claude järgivad mõlemad faili AGENTS.md. Tegelaste hääled teeb `python3 tools/make_voices.py` Tartu Ülikooli TartuNLP kõnesünteesiga. Uute saarelugude ja tööotste dialoogis on ka eSpeak NG-ga salvestatud repliike.

Käsuga `python3 tests/test_tour.py` kontrollid surfiautot, kaamerat, kükitamist, patrulle, kaldteid, poode ja telefoni tööotsi.

Kampaania kontrollimiseks käivita pärast pakkimist `python3 tests/test_arcade.py`, `python3 tests/test_puzzles.py` ja `python3 tests/test_campaign.py`. Viimane test alustab pärast dünamoülesannet ning kasutab voorude läbimiseks simuleeritud aega, ideaalseid sisendeid ja mõistatuste vihjeid. See ei mõõda inimese mänguaega.

## Kaart

Hiiumaa rannajoon pärineb Wesseli ja Smithi [GSHHG andmestikust](https://www.soest.hawaii.edu/pwessel/gshhg/) (basemap-data-hires 2.0.0, gshhs_f, polügoon 312). Muudetud koordinaadid on HTML-faili massiivis coast. Pikkuskraadist lahutati 22 ja tulemus korrutati 1000-ga, laiuskraad lahutati 59,12-st ja tulemus korrutati 1930-ga. Kontuur ümardati ja lihtsustati tolerantsiga 1,7. Rannajoone andmetele kehtib GNU LGPL v3, vt [COPYING.LESSER](../COPYING.LESSER) ja [COPYING](../COPYING).

## Kärdla kaardi lähtekohad

Keskväljaku asukoha ja Selveri suuna võrdluseks kasutasime [Eesti poodide asukohapunkte](https://github.com/GpxFeed/campgrounds/blob/bf909deb686a3087353c803fc1749e0ab62f5455/gpx-stripped/estonia-supermarkets.gpx) ja [avalikke aadressiandmeid](https://github.com/okestonia/opendata.riik.ee/tree/HEAD/_orgregister). [© OpenStreetMapi kaastöölised, ODbL](https://www.openstreetmap.org/copyright). Hiiu Konsumi lähtepunkt on ligikaudu 58,99856° N, 22,74699° E. Väljakut nihutati veidi läände, et see mahuks mängus kooli ja Selveri vahele. Vahemaad, hooned, kalakai ning Samaaria asukoht on mängu jaoks kohandatud. Dialoogides on hiiu kõnepruugist inspireeritud vorme.
