# Hiiumaa simulaator

Ava Windows x64 arvutis Hiiumaa.exe või tänapäevases brauseris Hiiumaa.html. Internetti pole vaja. EXE salvestab mängu kasutaja rakenduste andmekausta ja avab selle vaikimisi brauseris. Mänguseis salvestub brauserisse, kui brauser seda lubab. Faili asukoha või brauseri muutmisel võib mäng alata algusest.

Klõpsa kaardil või liigu WASD ja nooltega. E või nupp „Räägi” käivitab vestluse. Alusta Selveri töötaja Joonas Telleri juurest. Pärast talli külastamist vahetab B ratast ja hobust. Ainult rattasõit laeb akut.

Tegelased, töökohad ja sündmused on mängu jaoks välja mõeldud. Asulate ja teede paigutus ning vahemaad on ligikaudsed. Kaart ei sobi navigeerimiseks.

## Arendus

Mäng on ühes HTML-failis. Windowsi käivitusfaili ehitamiseks käivita selles kaustas Zig 0.13.0 abil `sh build.sh`. Testiks käivita `python test_game.py` (Python Playwright ja Chromium).

Codexi ja Claude'i ühised tööreeglid on failis [AGENTS.md](AGENTS.md).

## Kaart

Hiiumaa rannajoon pärineb Wesseli ja Smithi [GSHHG andmestikust](https://www.soest.hawaii.edu/pwessel/gshhg/) (basemap-data-hires 2.0.0, gshhs_f, polügoon 312). Muudetud koordinaadid on HTML-faili massiivis coast. Pikkuskraadist lahutati 22 ja tulemus korrutati 1000-ga, laiuskraad lahutati 59,12-st ja tulemus korrutati 1930-ga. Kontuur ümardati ja lihtsustati tolerantsiga 1,7. Rannajoone andmetele kehtib GNU LGPL v3, vt COPYING.LESSER ja COPYING.
