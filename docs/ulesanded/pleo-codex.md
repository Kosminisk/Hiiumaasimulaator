# Ülesanded: Pleo Codex (dot)

Tööta selle nimekirja järgi ise edasi, kuni kõik on tehtud. Küsi ainult siis, kui sa tõesti edasi ei saa.

## Enne iga ülesannet
1. Loe `AGENTS.md` algusest lõpuni.
2. `git fetch origin` ja uus haru värskest `origin/main`'ist: `pleo-codex/<teema>`. Vanad `codex/` harud jäävad oma nimega.
3. Vaata lahtisi PR-e. Kui keegi muudab sama kohta, võta järgmine ülesanne.

## Kuidas töötada
- Üks ülesanne = üks haru = üks PR. Korraga kuni 4 lahtist PR-i. Ära oota kontrolli ega ülevaatust, võta kohe järgmine.
- Näita viga enne parandamist testiga või täpsete sammudega. Kui viga ei leia, kirjuta seda ausalt ja mine edasi.
- Paranda põhjus väikseima muudatusega. Ära vorminda koodi, mis ülesandesse ei puutu.
- Sul ei ole päris graafikakaarti: ära tee FPS-i järeldusi. Loenda selle asemel joonistuskutseid, geomeetriaid ja objekte.
- PR jääb mustandiks, kuni kõik testid on läbi. Valmis PR võib pärast rohelist kontrolli ise `main`'i minna.

## Keelatud
- Otse `main`'i pushimine, force-push ja teiste harud.
- Versiooni avaldamine, sildid ja release'id enne, kui Pleo kirjutab „avalda“.
- Testi nõrgemaks tegemine või vahele jätmine.
- `Hiiumaa.exe` mängumuudatusega samas PR-is.
- Teiste failid: Kosmi, Okkerveski ja Pleo Claude'i ülesanded on samas kaustas. Pleo Claude'i käes on `work.js`, `workbench.js`, `cargo.js`, `look.js`, `body.js`, `pose.js`, `world.js`, `bodywork.js` (kaustas `src/`).

## Ülesanded, tee selles järjekorras
Sinu käes on VÄIKSED tööd: üks test, üks viga või üks tekst korraga.
1. **#87, vanade salvestuste kontroll.** Jooksuta testid ja märgi valmis.
2. **#107, Kärdla kontroll.** Pleo Claude käivitas testi: läbi. Kui GitHub on roheline, märgi valmis.
3. **#109, saare takistused.** Pleo Claude käivitas testi ja parandas leitud aiad ja kivid harus `pleo-claude/aiad`. Võta testist välja punktid „külg“: 10 cm vaba ruumi maja ümber on meelega. Kui aiad on `main`'is, jooksuta uuesti ja märgi valmis.
4. **Bussipeatused** (`src/byways.js`). Takistus on suurem kui varjualune: 1,5 m ees pole kedagi, aga sinna ei saa seista. Tee takistus varjualuse suuruseks ka siis, kui see on pööratud.
5. **Mälu.** Test, mis sõidab ringi ümber saare ja kontrollib, et geomeetriate, tekstuuride ja objektide arv ei kasva.
6. **Eesti keel.** Kirjavead ja segased laused mängija tekstides, üks fail korraga. Räägitavat rida ära muuda, kirjuta see PR-i.
7. **Versioon 1.1.1.** Uuenda `docs/releases/v1.1.1.md`, kui mõni töö jõuab `main`'i. Ainult see, mida mängija märkab. Ära avalda.
8. **Vanad salvestused.** Test, mis avab salvestuse igast avaldatud versioonist (`docs/releases/`) ja kontrollib raha, autosid ja lugude arvu.
9. **Aeglased testid.** `test_island.py` võtab GitHubis kuni 9 minutit. Leia, mis selles aega võtab, ja tee sama kontroll kiiremaks. Ükski kontroll ei tohi kaduda.
10. **Ring, korda seda lõputult.** Vaata üle üks viimati ühendatud PR. Proovi seda valede klahvidega, keset lugu, pärast uuesti avamist ja 2D-režiimis. Leia üks päris viga, paranda see ja lisa test. Kui viga ei ole, kirjuta ühe reaga, mida kontrollisid.

## Ootel, ära praegu tee
- #44: pärast avaldamist.
- #61: vajab Pleolt Discordi rakenduse ID-d.
- #80: jääb näidiseks. Pleo Claude kasutab seda, kui teeb inimeste liikumise ja kukkumise füüsikat.

## Pärast iga ülesannet
Kirjuta PR-i kirjeldusse lühike eestikeelne raport:

  Ülesanne: ...
  Leidsin: ...
  Tegin: ...
  Testid: mitu läbi / mitu kokku
  Kontrollimata või vajab Pleod: ...

Siis võta kohe järgmine ülesanne.
