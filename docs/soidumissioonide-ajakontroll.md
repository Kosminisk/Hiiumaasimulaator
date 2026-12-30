# Suurendatud saare sõidumissioonide ajalimiidid

Kontrollitud `main` @ [`a59cc8d`](https://github.com/maidla63/Hiiumaasimulaator/commit/a59cc8d9ba63cf9fb33a634f39dff0c9f05cc081), pärast [#68](https://github.com/maidla63/Hiiumaasimulaator/pull/68) saare suurendamist ja [#69](https://github.com/maidla63/Hiiumaasimulaator/pull/69) kruusateede lisamist. Need ajad asendavad väikese saare võrdlusmõõtmise (`5a5791c`): seal oli väikseim varu Sõru ja Kõpu vahel, suurel saarel on see Sõru ja Ristna vahel.

## Alla 15% ajavaru

Märg tee, täis paagiga tuunimata Žiguli sedaan, sihtkiirus u 40 km/h. Aeg algab takso sihtkoha kuvamisest ja lõpeb peatumistingimuse täitmisel. Varu = (limiit − mõõdetud aeg) / limiit.

| Sõit | Aeg / limiit | Varu |
| --- | ---: | ---: |
| Takso Sõru → Ristna | 221,92 / 260 s | 38,08 s (14,65%) |
| Takso Ristna → Sõru | 221,50 / 260 s | 38,50 s (14,81%) |

Samadel suundadel jäi Passatile 15,63% ja 15,87%, E36-le 16,09% ja 16,24%. Kõpu–Sõru suundadel jäi Žigulile vähemalt 18,40%. Liiklus, valed pöörded või peatused võivad varu vähendada. Mängus tasub esimesena proovida mõlemat Ristna–Sõru taksosõitu märjal teel.

## Kuidas kontrollisin

- **Marsruudimudel:** 31 autoga sõidetavat ajastatud looetappi ja 90 kõrvalotsa (9 kulleri- ning 81 taksosuunda), kokku 1003 katset. Kõik mahtusid limiiti, ükski ei jäänud alla 15%. Mudel hoiab auto arvutatud marsruudi keskel; tabeli ajad on täpsemast roolimiskatsest.
- **60 Hz roolimissimulatsioon:** 270 kõrvalotsa (Žiguli, Passat ja E36) ning 31 looetappi (Žiguli või etapil nõutud auto), lisaks 9 ajastatud tööetappi. Kasutasin mängu suurendatud teid ja rada valivat GPS-i, jõuülekannet, `stepTime`-i ja `getSurfaceAt`-i, sh #69 kruusa- ja metsarajavälju. Simuleeritud rool, gaas ja pidur liigutasid auto X/Y-tasandil; 165 katses oli vähemalt ühe meetri ulatuses valdav pind kruus. Kõik 270 kõrvalotsa lõpetati ja ainult tabeli kaks tulemust jäid alla 15%.
- **Tööetapid:** kõik üheksa jõudsid töö alustamise piirini (alla 6 m sihtkohast ja alla 1 m/s). Väikseim varu 65,11% („Hiiumaa tuled”, Sõru valgustus, 192,25 / 551 s). Töölaua dialoogi ajal taimer seisab; mõistatuste lahendamist eraldi ei testitud.
- **Reigi kiirusvärav:** „Lääneranniku ekspressi” 2. etapil saavutas aeglane piloot märja teega vaid 45,97 km/h ning ei täitnud 50 km/h nõuet. Muutmata finišitingimustega korduskatses, sihtkiirusega 55 km/h, läbis Žiguli värava 8,83 / 65 s kiirusega 50,09 km/h; Passat 7,97 s ja E36 7,88 s. Ajalimiidi viga ei kordunud.
- **Piirangud:** mänguaknas käsitsi ei sõidetud. Liiklust, politseid, kütuse lõppemist, kõiki hooneid/takistusi (sh praamijärjekorra platsi) ega mängija vigu simulatsioon ei katnud. Jala, rattaga ja ilma taimerita etapid ei kuulu kontrolli. Mängukoodi, füüsikat ega ajalimiite ei muudeta.
