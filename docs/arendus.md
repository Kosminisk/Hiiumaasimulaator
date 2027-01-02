# Arendamine

Käivita käsud projekti juurkaustas. Mängu lähtekood asub kaustas [src](../src).


Kampaania peatükid on failis `story.js`, päevik failides `journal.html` ja `journal.js`, minimängud failides `arcade.js`, `puzzles.js` ja `tables.js`. Kõigi lähtefailide nimekiri ja juhend ülesannete lisamiseks on failis [AGENTS.md](../AGENTS.md). Käsk `python3 tools/pack.py` pakib need koos Three.js 0.160.0 teegiga faili `Hiiumaa.html`. Teegi MIT-litsents on failis [THREE-LICENSE](../vendor/THREE-LICENSE) ja mängu sees. Joodikute ja jalakäijate liikumine (`moves.js`) pärineb CMU liikumissalvestuste kogust: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Windowsi käivitusfaili ehitamiseks käivita projekti juurkaustas Zig 0.13.0 abil `sh tools/build.sh`. Testiks käivita `python3 tests/test_game.py` (Python Playwright ja Chromium).

Codex ja Claude järgivad mõlemad faili AGENTS.md. Tegelaste hääled teeb `python3 tools/make_voices.py` Tartu Ülikooli TartuNLP kõnesünteesiga. Uute saarelugude ja tööotste dialoogis on ka eSpeak NG-ga salvestatud repliike.

Käsuga `python3 tests/test_tour.py` kontrollid surfiautot, kaamerat, kükitamist, patrulle, kaldteid, poode ja telefoni tööotsi.

Kampaania kontrollimiseks käivita pärast pakkimist `python3 tests/test_arcade.py`, `python3 tests/test_puzzles.py` ja `python3 tests/test_campaign.py`. Viimane test alustab pärast dünamoülesannet ning kasutab voorude läbimiseks simuleeritud aega, ideaalseid sisendeid ja mõistatuste vihjeid. See ei mõõda inimese mänguaega.

## Taevas ja rannakivid

Mäng kasutab Poly Haveni [CC0-litsentsiga](https://polyhaven.com/license) materjale. Maapinna fotod on [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01) ja [Gravelly Sand](https://polyhaven.com/a/gravelly_sand), asfaldi foto on [Asphalt 02](https://polyhaven.com/a/asphalt_02), männikoore foto on [Pine Bark](https://polyhaven.com/a/pine_bark). [Kloofendal 48d Partly Cloudy PureSky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) annab taevavärvid ja ümbritseva valguse. Ülemine poolkera on failis `sky.js` mõõdus 512 × 128 valguse ja 4096 × 1024 nähtava taeva jaoks. [Coast Rocks 01](https://polyhaven.com/a/coast_rocks_01) on lihtsustatud kaheks mudeliks, mida näeb Ristna ja Tahkuna lähedal. Mõlemad on failis `shore.js`.

Detailvaates kasutab mäng sügavuskaarti kontaktvarjude ja liikumishägu jaoks. Päikese varjukaart määrab, kui palju valgust läbi udu paistab. Lehtedest läbikumav valgus on ligikaudne. Merel peegeldub ranniku lähedal teine kaameravaade kuni 24 korda sekundis. Säästlik vaade jätab need lisaarvutused ära ja vähendab vihmapiiskade hulka.

## GLS 600 mudel

GLS 600 kere, salong ja veljed pärinevad Black Snow’ mudelist [Mersedes- Benz Maybach GLS 600](https://sketchfab.com/3d-models/mersedes-benz-maybach-gls-600-34c4687ba8204efaa7551afea9f5689f). Kasutatud ZIP vastab [dairyearsi samanimelisele üleslaadimisele](https://sketchfab.com/3d-models/mersedes-benz-maybach-gls-600-0cc4ca24098c4c8891d7819eb733b411). Mõlemal kirjel on litsents [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Mängu import muudab teljestikku ja nullpunkti, eraldab rattad ning valib kattuvate salongidetailide seast ühe viimistluse. Blender 4.0-s taastab GLS-i pakitud andmed käsk `blender -b --python tools/import_gls.py -- --asset <FBX> --output src/carbodies.js`. Seejärel käivita `python3 tools/pack.py`.

## Imporditud autokered

Pakitud kered on failis `src/carmodels.js`. Blenderi import sobitas väliskered mängu teljevahega, jättis välja algsed rattad ja salongi, kohandas materjalid ja vähendas kolmnurkade arvu. Ponyche 911 kohandatud kere andmed on CC BY-SA 4.0 litsentsiga.

| Mudeli allikas | Autor | Litsents |
| --- | --- | --- |
| [BMW E36 M3](https://sketchfab.com/3d-models/bmw-e36-m3-762b90efd3dc413cb61c3e3c8097b8ac) | Martin Trafas | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Low Poly Car - BMW E46 1998](https://sketchfab.com/3d-models/low-poly-car-bmw-e46-1998-d9bfd8126e754164b48ded833c017bbf) | ROH3D | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [BMW M5 e60](https://sketchfab.com/3d-models/bmw-m5-e60-8e36837e02ea4b1c8f19fc45e7da53cb) | stangaub | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Opel Omega B 1999](https://sketchfab.com/3d-models/opel-omega-b-1999-40e57abf5e164ef6a5e5f1734417a219) | Nieve5677 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [2004 Volkswagen Passat 1.8T .OBJ](https://sketchfab.com/3d-models/2004-volkswagen-passat-18t-obj-7831001635b248fa8c5df741e312f753) | treyabanks | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [(FREE) Porsche 911 Carrera 4S](https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf) | Lionsharp Studios | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [VAZ 2101](https://sketchfab.com/3d-models/vaz-2101-95d34f63b5b14e2197fd41383776e031) | Javkal | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Mercedes Vito Utility Car](https://sketchfab.com/3d-models/mercedes-vito-utility-car-fe704a2aa87a4921990d4973a6eef36d) | solid3DDD | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Skoda Superb 2024](https://sketchfab.com/3d-models/skoda-superb-2024-64561439289e46499a74f1b51aa8c13e) | Sketchfabi mudel, ainult välisosad, lihtsustatud | [Sketchfab Free Standard](https://sketchfab.com/licenses) |

## Parvlaev avastseenis

Avastseeni autoparvlaev on sealandairi mudel [Korean LCT Type Car Ferry](https://sketchfab.com/3d-models/692f8369b39740cfab7feb962f1693c3), litsents [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Fail võeti [Objaverse'i kogust](https://huggingface.co/datasets/allenai/objaverse). Muudatused: `tools/make_ship.py` asendas tekstuurid ühtlaste värvidega, tegi aknaklaasi tumedamaks, eraldas vöörirambi liikuvaks ja kirjutas faili `src/shipmesh.js`; `src/arrivalship.js` lisab käsipuud, päästerõngad ja väljamõeldud nime „HIIU TUULED“.

## Kärdla fassaadid

Kärdla majade laudise ja krohvi allikad on Amal Kumari [Wood Planks](https://polyhaven.com/a/wood_planks) ja [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall). Kivikatuse allikas on Stephan Seeligeri [Roof Tiles](https://polyhaven.com/a/roof_tiles). Kõik kolm on [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Failis `src/soil.js` on 192 × 192 korduvad tekstuurid, mille kanalites on heledus, karedus ja reljeefi kaks komponenti. Pakitud PNG-andmeid on kokku 155 972 baiti enne Base64 kodeerimist.

## Inimesed

Tegelaste kehad, näod, juuksed ja riided on [MakeHumani](https://static.makehumancommunity.org/) põhivarad litsentsiga CC0 1.0 (Data Collection AB, Joel Palmius, Jonas Hauquier). `tools/make_people.py` seab need mängu liigestele, arvutab ilmed ja paneb kõik pildid ühte tekstuuri. Tulemus on failis `figures.js`, riietab `figure.js`.

## Kaart

Hiiumaa rannajoon pärineb Wesseli ja Smithi [GSHHG andmestikust](https://www.soest.hawaii.edu/pwessel/gshhg/) (basemap-data-hires 2.0.0, gshhs_f, polügoon 312). Muudetud koordinaadid on HTML-faili massiivis coast. Pikkuskraadist lahutati 22 ja tulemus korrutati 1000-ga, laiuskraad lahutati 59,12-st ja tulemus korrutati 1930-ga. Kontuur ümardati ja lihtsustati tolerantsiga 1,7. Rannajoone andmetele kehtib GNU LGPL v3, vt [COPYING.LESSER](../COPYING.LESSER) ja [COPYING](../COPYING).

## Kärdla kaardi lähtekohad

Kärdla tänavate, sadama ja saare teeviitade lähteandmed ning mõõtkava on kirjas [kaardi kirjelduses](kaart.md).
