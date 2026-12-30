# Sõidumissioonide ajalimiitide kontroll

Alus: `main` @ `5a5791c46701c823a4144fb79fec49e3146cdfe0`, pärast [#64](https://github.com/maidla63/Hiiumaasimulaator/pull/64) uut sõidufüüsikat. Liitmise järel jooksnud [GitHubi Check](https://github.com/maidla63/Hiiumaasimulaator/actions/runs/52853995295) läbis kõik seitse testikogumit. Need testid annavad regressiooni baasjoone, aga paljud kampaania etapid liigutavad mängija testis etteantud asukohta ega mõõda kogu sõidu aega.

## Tulemus

Testitud marsruutidel ei kordunud ükski ajalimiidi ületamine. Väikseim mõõdetud varu oli aeglase Žiguliga märjal teel Sõru ja Kõpu vahelistel taksosõitudel, umbes 15 sekundit. See ei tähenda, et sama varu jääb liikluses või vale pöörde korral.

- Marsruudimudelis: 31 autoga sõidetavat ajastatud looetappi (162 katset, 0 ületamist) ning 9 kulleri- ja 81 taksosõidu suunda (810 katset, 0 ületamist). Proovisin Žigulit, Passatit ja E36; ülesande nõudel ka universaali, kaubikut ja pikapit. Marsruudimudel kasutab mängu veojõudu, pinda ja finišitingimusi, kuid hoiab auto arvutatud marsruudil. Kiiruseesmärgid olid kuival umbes 70 km/h, märjal 55 km/h ja aeglase sõidu stressikatsel 40 km/h; kiirusväravate jaoks kasutasin vastava värava nõuet.
- Eraldi 60 Hz roolimissimulatsioonis sõitis auto X/Y-tasandil mööda arvutatud teekonda päriselt välja: mängu roolimine, kiirendus, pidurdus, märja tee külglibisemine, pinnas ja maastik. Kaheksa looetappi ning kuus kõrvalotsa läbisid tähtaja. Ühelgi neist 14 katsest ei läinud auto mudelis üle lubatud maastikupiiri. Kampaania tööetappe (9; näiteks peale- ja mahalaadimine), jala või rattaga tehtavaid etappe, taksokliendi otsimise aega enne sihtkoha taimerit, täielikku takistusgeomeetriat, liiklust, politseid ega mängija eksimusi ei mõõdetud. Need on sünteetilised, mitte mänguaknas käsitsi sõidetud tulemused.

## Eelisjärjekord mängus kordamiseks

Märg tee, Žiguli sedaan, sihtkiirus umbes 40 km/h, aeg sõiduetapi algusest finišitingimuseni.

| Sõit | Aeg / limiit | Varu |
| --- | ---: | ---: |
| Takso Sõru → Kõpu | 81,88 / 97 s | 15,12 s |
| Takso Kõpu → Sõru | 81,65 / 97 s | 15,35 s |
| Takso Ristna → Sõru | 94,98 / 111 s | 16,02 s |
| Takso Käina tall → Pompsud | 53,38 / 71 s | 17,62 s |
| Kuller Selver → Käina tee | 43,05 / 68 s | 24,95 s |
| Takso Käina tee → Pompsud | 23,97 / 50 s | 26,03 s |

Looetappide näited samast roolimiskatsest märjal teel: Žiguli **Pompsude proovisõidu** 3. etapp Käina tee kandist Selverisse **15,18 / 50 s**; E36 Selveri parklast Kärdla kooli **9,17 / 60 s**; kaubik Heltermaalt Vaemlasse **11,05 / 95 s**; Žiguli Ristnast Heltermaale **86,08 / 240 s**. **Lääneranniku ekspressi** Luidja kiirusvärav läbiti Žiguliga **7,32 / 50 s**, kiirusega **58,88 km/h** (nõue 55 km/h).

Järgmine kontroll on kaks Kõpu–Sõru taksosõitu mängus tavaliiklusega. Aeg käima panna siis, kui sihtkoht ja taimer ilmuvad; kirja panna ilm, auto, tegelik aeg ning peatumised või valed pöörded. Selle raporti põhjal ajalimiite, sõidufüüsikat ega muud mängukoodi ei muudeta.
