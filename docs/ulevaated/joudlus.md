# Jõudluse lähtejoon

Mõõdetud Intel Arc B580-l Windowsis, Direct3D11-ga Chromiumis ja Three.js 0.160-ga. Brauseri vaateala ja sisemine WebGL-puhver olid 1920 × 1080. Mäng ise valib sama vaateala juures vaikimisi 1680 × 945 puhvri. Mõõtmistööriist seadis puhvri katseks 1920 × 1080-le. Automaatne kvaliteedilangetus oli väljas.

Igas fikseeritud asukohas mõõtsin päevavalguses 5 sekundit ja viskasin enne seda ära 1,1 sekundit. Sõit algas Selveri juurest ja kulges mängu enda marsruudiga Kõpu suunas. 60 sekundiga läbis E36 ligi 1491 m. Keskmine FPS on kaadrivahede keskmise pöördväärtus. Halvim 1% on aeglaseima ühe protsendi kaadrivahede keskmise pöördväärtus. Joonistuskutsed ja kolmnurgad sisaldavad samal kaadril tehtud Three.js-i lisaläbimisi.

| Vaade | Keskmine kaadrit/s | Aeglaseim 1% | Draw call'i/kaader | Kolmnurka/kaader |
| --- | ---: | ---: | ---: | ---: |
| Selver | 96.4 | 2.9 | 997 | 2464947 |
| Kärdla keskväljak | 144.0 | 140.8 | 703 | 2214606 |
| Palade küla | 144.0 | 140.8 | 533 | 1706776 |
| Tubala metsatee | 144.0 | 140.8 | 344 | 1550713 |
| Maantee Kõpu poole | 144.0 | 140.8 | 263 | 1587853 |
| Sarve kruusatee | 144.0 | 140.4 | 152 | 1482082 |
| Sääretirbi rand | 144.0 | 139.4 | 91 | 1398175 |
| Kärdla sadam | 144.0 | 140.8 | 145 | 1514727 |
| Selver kordusel | 144.0 | 140.8 | 967 | 2423740 |
| 60 s sõit | 144.0 | 140.8 | 487 | 1981507 |

Selveri esimesel mõõtmisel jäi üks pikk laadimiskatkestus mõõteaknasse. Kordus samas kohas oli sujuv. Ühtlane ligikaudu 144 kaadrit/s tähendab, et brauseri kaadrisageduse lagi tuli vastu. Esimese vaate 1% tulemus jääb alla 60 sihi.

## Selver, üks efekt korraga väljas

Tabelis on fikseeritud stseeni renderduskäsu ja GPU sünkroniseerimise summaarne seinakella mediaan. See ei ole ainult GPU taimer ega esituse kaadrisagedus.

| Selver, sama kaamera | Mediaan ms | Draw call'i/kaader | Kolmnurka/kaader |
| --- | ---: | ---: | ---: |
| Kõik sees | 2.40 | 604 | 1877120 |
| Varjud väljas | 2.00 | 547 | 1800631 |
| Peegeldused väljas | 2.20 | 531 | 1633655 |
| Ruumiline udu väljas | 2.20 | 604 | 1877120 |
| Valguskuma väljas | 2.20 | 598 | 1872763 |

Varjud maksid selles katses umbes 0,40 ms ja 57 joonistuskutset kaadri kohta. Veepeegeldus maksis umbes 0,20 ms ja 73 kutset ning ligi 243 000 kolmnurka. Valguskuma ja ruumiline udu olid mõõtmise täpsusega viigis umbes 0,20 ms juures. Valguskuma lisas keskmiselt kuus kutset, ruumiline udu töötas olemasolevas lõppkaadris. Neid erinevusi ei saa liita, sest renderduskäsud ja GPU töö kattuvad.

## Kordamine

Paigalda Pythonile Playwright ja Pillow ning Playwrighti Chromium. Käivita repo juurest:

```sh
python tools/pack.py
python tests/joudlus.py --foto ../pleo-gfx-foto/tests/foto.py --output ../joudlus.json
```

`--foto` viitab PR-i #210 fikseeritud vaadete skriptile seni, kuni see jõuab samasse harusse. [Toorandmed](joudlus-andmed.json) sisaldavad mõõdetud HTML-i SHA-256 väärtust ja draiveri identifikaatorit. Mõõtsin Chromiumis, mitte EXE-s. Tulemus ei luba sama jõudlust teisel GPU-l.
