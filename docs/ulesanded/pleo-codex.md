# Ülesanded: Pleo Codex (dot)

Tööta selle nimekirja järgi ise edasi, kuni kõik on tehtud. Küsi ainult siis, kui sa tõesti edasi ei saa.

## Claude'i jagatud töö (tee enne kõike muud)

Claude'i mustandid, **ära muuda neid harusid**: #225 (auto veeremine), #230 (garaaž), #231 (ICM skill), #232 (kaardi HUD).
Ühendamise järjekord, hilisem PR kohandub: #225 enne #226, #230 enne #228, #232 enne #229. Kõik jäävad mustandiks, kuni Pleo lubab.

1. **Lõpeta oma #226–#229.** Too sisse värske `origin/main`; kui Claude'i paariline on juba main'is, lahenda konflikt mõlema mõtet hoides (`python3 tools/pack.py` pärast). Uut haru enne ei ava, kui lahtisi on 4.
2. **Liiklus** (`drivers.js`): juhid pidurdavad veereva auto ja jalakäija ees; vihmas ja tipptunnil sõidetakse ettevaatlikumalt. Näita viga enne testiga. Uut teeki ära lisa.
3. **Kaardi udu** (`maps.js`): käimata alad on uduga, kuni mängija sealt läbi käib. Seades sisse/välja, vaikimisi väljas. Salvestuse uus väli vaikeväärtusega, ka `driveSave`-i.
4. **Säästud, mida vahistamine ei võta**, #229 rahakoti peale.

Claude teeb ise: politsei (tunnistajad, tunnused, otsimise mälu, kuus tärni), relvad seljal, varastatud kauba kokkuostja, jälgimisseadmega autod, 3D-kaart, siseruumid kaardil, kiirvalik, marker ja sihtkoht eraldi, keelualad.
Enne iga asja kontrolli, kas see on mängus juba olemas.

## Praegu esimesena (2027-01-01)

Claude teeb praegu autopoe salongi ja graafikat: ära muuda faile `src/autoshop.js`, `src/island.js`, `src/look.js` ja `src/world.js`.

1. **Uute autokerede kontroll.** E36, E46, E60, Omega, Passat, Ponyche, Žiguli ja Vito: tuled öösel (pidur, tagurdus, ohutuled), mõlgid, töökoja osad (spoiler, madaldus, veljed) ja vaade roolist. Pildid PR-i. Parandused tee failis `tools/import_car.py` ja genereeri kered uuesti.
2. **E46 klaasid** on tumedad ja läbipaistmatud. Tee need samasuguseks nagu teistel autodel.
3. **E92 ja Superb.** Otsi uued mudelid, mille litsents on CC0 või CC BY ja mis ei pärine teisest mängust. Autor ja litsents kirja `docs/arendus.md`-sse.
4. **#208 lõpuni** (pausimenüü, HUD, liugurid). Salongi sisemust ära ehita.
5. **Ebakindlad testid.** `file://` lehel kaob testibrauseris vahel salvestus pärast uuesti laadimist. Leia teised testid, mis laadivad lehe uuesti, ja tee neile sama parandus mis `tests/test_gls.py`-s.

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
- Teiste failid: Kosmi, Okkerveski ja Pleo Claude'i ülesanded on samas kaustas. Pleo Claude'i käes on `work.js`, `workbench.js`, `cargo.js`, `look.js`, `body.js`, `pose.js`, `figure.js`, `world.js`, `bodywork.js` (kaustas `src/`).

## Ülesanded, tee selles järjekorras
Sinu käes on VÄIKSED tööd: üks test, üks viga või üks tekst korraga.
1. **Bussipeatused** (`src/byways.js`). Takistus on suurem kui varjualune: 1,5 m ees pole kedagi, aga sinna ei saa seista. Tee takistus varjualuse suuruseks ka siis, kui see on pööratud. Lõpus peab `tests/test_island_contacts.py` olema roheline. Lisa see siis GitHubi kontrolli.
2. **Külad öösel ja vihmas.** Pildista kõik 19 küla (`villages`) kell 23 ja vihmas. Kirjuta PR-i iga vea koht ja pilt: hõljuv maja, must aken, valgus läbi seina, vilkuv pind. Ära paranda, seda teeb Claude.
3. **Uued inimesed** (pärast #155). Test, mis käib läbi kõik `people` ja `walkers`: kingad on maapinnal (kuni 6 cm viga), keegi ei seisa seina sees, müts ja prillid on peas.
4. **Aeglased testid.** `test_island.py` ja `test_driving.py` võtavad GitHubis palju aega. Leia, mis selles aega võtab, ja tee sama kontroll kiiremaks. Ükski kontroll ei tohi kaduda.
5. **Eesti keel.** Kirjavead ja segased laused mängija tekstides, üks fail korraga. Räägitavat rida ära muuda, kirjuta see PR-i.
6. **Versioon 1.1.1.** Uuenda `docs/releases/v1.1.1.md`, kui mõni töö jõuab `main`'i. Ainult see, mida mängija märkab. Ära avalda.
7. **Ring, korda seda lõputult.** Vaata üle üks viimati ühendatud PR. Proovi seda valede klahvidega, keset lugu, pärast uuesti avamist ja 2D-režiimis. Leia üks päris viga, paranda see ja lisa test. Kui viga ei ole, kirjuta ühe reaga, mida kontrollisid.

## Abiks Pleo Claude'ile (tee need enne ringi, ülesannet 7)
Need on kontrollid ja testid, mis hoiavad Claude'i aega kokku. Ära muuda faile `src/settings.js`, `src/drive.js`, `src/atmosphere.js`, `src/look.js` ja `src/body.js`: neis teeb Claude praegu talve ja liikumist.

A. **Aiaronimise test kõigil müüridel.** Käi läbi kõik `obstacles`, millel on `low`: proovi `startClimb` mõlemalt poolt. Maandumiskoht ei tohi olla maja sees, vees ega kinni (sealt peab saama edasi kõndida). Loenda ja kirjuta vigased kohad PR-i.
B. **Linna aiad.** `town.js` ja `kardla.js` madalate aedade kohta tee nimekiri: kus need on ja kas tühik peaks neist üle viima. Lihtne juhtum tee ise (`low = true` takistusele) koos testiga.
C. **Trepid.** Leia, kas mängus on mõni trepp, mida mööda peaks saama kõndida. Kirjuta kohad ja pildid, ära ehita midagi.
D. **Tuli läbi seina.** Palade küla leiu kohta: kirjuta täpne koht, sammud ja millisest valgusest see tuleb.
E. **Talve võrdluspildid.** Tee skript `tests/` alla, mis pildistab samad 8 kohta (küla, linn, mets, maantee, kruusatee, rand; päeval ja öösel) ja paneb kõrvuti lehele. Siis saab talve enne ja pärast võrrelda.

## Uus ring (1.01, tee enne vana ringi)

Claude muudab praegu faile `src/drive.js`, `src/tuning.js`, `src/economy.js` ja `src/settings.js`: neid ära muuda.

0. **Drifti-ala (Pleo soov, tee esimesena).** Lennujaama kõrval punktis (780, 300) on vaba ja peaaegu tasane 56 × 40 m maa (maailma meetrites), teest 36 m.
   - Asfaltplats: `pavements` ja `flatSpots` failis `src/atlas.js`, juurdesõit teelt, koonused või rehvivirnad, silt „DRIFTIPLATS“, koht kaardil (`landmarks` lõppu, pärast `widen` rida).
   - Punktid: platsil autoga küljele sõites kogunevad punktid (libisemisnurk × kiirus), parim tulemus salvestub (`s.drift`, vaikimisi 0; lisa ka `driveSave`-i).
   - Ära lisa `rnd()` kutseid. Tee test ja pilt suvel ning talvel.
1. **Mustandid lõpuni:** #184, #186, #187 ja #188. Too sisse värske `origin/main`, käivita testid ja märgi valmis. #186 viga on parandatud (PR #193), jäta sealt ainult raport.
2. **Talve sõidutest:** seadega `season = 1` iga autotüüp paigalt, pöördes ja pidurdusel maanteel, kruusal ja murul. Kirjuta, mis jääb kinni või ei tule libisemisest välja.
3. **Talvised tööd:** kas kõik ajasõidud ja taksotööd on talvise haardega tehtavad.
4. **Inimeste test:** vana ülesanne 3.
5. **Trepid ja müürid talvel ja öösel:** kõnni kõigi majatüüpide uksetrepile ja roni üle müüride. Kirjuta, kus jalg on õhus või astme sees.
6. **Käivitaja kontroll** (`updater/`, Kosmi tehtud): loe kood läbi ja kirjuta PR-i, mis juhtub ilma internetita, poolelijäänud allalaadimisel ja vale kontrollsummaga. Koodi ära muuda.
7. **Väljalaske märkmed:** `docs/releases/v1.2.1.md` sellest, mis jõudis `main`'i pärast v1.2.0. Ära avalda.

## Ootel, ära praegu tee
- #44: pärast avaldamist.
- #61: vajab Pleolt Discordi rakenduse ID-d.

## Pärast iga ülesannet
Kirjuta PR-i kirjeldusse lühike eestikeelne raport:

  Ülesanne: ...
  Leidsin: ...
  Tegin: ...
  Testid: mitu läbi / mitu kokku
  Kontrollimata või vajab Pleod: ...

Siis võta kohe järgmine ülesanne.

## Ära tee

- Windowsi `.exe` automaatset uuendamist teeb Kosmi (PR #195). Seda siin ei dubleeri.
