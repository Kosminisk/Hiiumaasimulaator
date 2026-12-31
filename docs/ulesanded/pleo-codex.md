# Ülesanded: Pleo Codex (dot)

Tööta selle nimekirja järgi ise edasi, kuni kõik on tehtud. Küsi ainult siis, kui sa tõesti edasi ei saa.

## Enne iga ülesannet
1. Loe `AGENTS.md` algusest lõpuni.
2. `git fetch origin` ja uus haru värskest `origin/main`'ist: `pleo-codex/<teema>`. Vanad `codex/` harud jäävad oma nimega.
3. Vaata lahtisi PR-e. Kui keegi muudab sama kohta, võta järgmine ülesanne.

## Kuidas töötada
- Üks ülesanne = üks haru = üks PR. Korraga kuni 2 uut lahtist PR-i.
- Näita viga enne parandamist testiga või täpsete sammudega. Kui viga ei leia, kirjuta seda ausalt ja mine edasi.
- Paranda põhjus väikseima muudatusega. Ära vorminda koodi, mis ülesandesse ei puutu.
- Sul ei ole päris graafikakaarti: ära tee FPS-i järeldusi. Loenda selle asemel joonistuskutseid, geomeetriaid ja objekte.
- PR jääb mustandiks, kuni kõik testid on läbi. Valmis PR võib pärast rohelist kontrolli ise `main`'i minna.

## Keelatud
- Otse `main`'i pushimine, force-push ja teiste harud.
- Versiooni avaldamine, sildid ja release'id enne, kui Pleo kirjutab „avalda“.
- Testi nõrgemaks tegemine või vahele jätmine.
- `Hiiumaa.exe` mängumuudatusega samas PR-is.
- Teiste failid: Kosmi ja Okkerveski ülesanded on samas kaustas. Pleo Claude'i käes on `work.js`, `workbench.js`, `cargo.js`, `look.js`, `body.js`, `pose.js`, `world.js`, `bodywork.js` (kaustas `src/`).

## Ülesanded, tee selles järjekorras
1. **PR #87, vanade salvestuste kontroll.** Too uusim `main` sisse, jooksuta testid ja märgi valmis.
2. **Kiirem kontroll GitHubis** (`.github/workflows/check.yml`). Praegu jooksevad kõik komplektid üksteise järel ja see võtab üle 12 minuti. Jaga need paralleelseteks töödeks. Kõik praegused testid peavad alles jääma, EXE ehitatakse ikka ja `publish` tohib alata alles siis, kui kõik osad on rohelised. Kirjuta PR-i aeg enne ja pärast. Pleo Claude vaatab selle üle ja ühendab käsitsi.
3. **Uue Kärdla kontroll.** Kosmi ehitas kesklinna ümber (`src/kardla.js`, `kardla-houses.js`, `kardla-port.js`, `square.js`). Kirjuta test: ükski sein, puu ega ese ei tohi olla teel ega ülesande kohas, majadest ei saa läbi sõita ega kõndida ning Keskväljakult pääseb jalgsi ja autoga välja. Leitud vead kirjuta PR-i, parandab Kosmi, sest need on tema failid.
4. **Muudetavad klahvid, uus haru `pleo-codex/klahvid`.** Asendab PR-i #66, mis on `main`'iga konfliktis. Võta sealt ainult see, mida vaja: klahvide muutmine, topeltklahvi hoiatus, vaikeseadete taastamine, hiire Y pööramine ja vaatevälja laius. Kui uus PR on lahti, sulge #66.
5. **Kokkupõrked üle saare.** Käi testiga läbi kõik majad, aiad, kivid ja bussipeatused. Iga nähtav takistus peab peatama auto ja inimese ning takistus ei tohi olla suurem kui ese ise. Kirjuta nimekiri vigadest koos kohaga, enne kui midagi parandad.
6. **Mälu ja joonistuskutsed.** Tee test, mis sõidab ringi ümber saare ja kontrollib, et geomeetriate, tekstuuride ja objektide arv ei kasva. Kosmi pikk katse mõõdab tavalist mängu, sina ainult liikumist läbi maailma.
7. **Versioon 1.1.1.** Uuenda `docs/releases/v1.1.1.md`, kui mõni töö jõuab `main`'i. Ainult see, mida mängija märkab. Ära avalda.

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
