# Graafikaastmed

Seadetes saab valida **Madal**, **Keskmine**, **Kõrge** või **Ultra**. Automaatne valik jääb alles. Vana Detailne seade avaneb Kõrgena ja Säästlik Madalana. Madal vähendab rohuhulka ning lülitab välja varjud ja raskemad järeltöötlusefektid. Keskmine, Kõrge ja Ultra kasutavad samu efekte ning erinevat sisemist pildisuurust.

## Mõõtmine

Intel Arc B580, Chromium 159, WebGLRenderer r160 ja Windows. Vaateaken oli kõigil juhtudel 1920 × 1080. Mõõtsime viis sekundit pärast vaate soojendamist Selveri juures, selge ilmaga keskpäeval. 1% FPS põhineb kõige aeglasematel kaadritel. Kuvaseade piiras rütmi ligikaudu 144 FPS-ni. Kolmnurgad ja draw call’id on kaadri keskmised ning võivad liikluse tõttu veidi erineda.

| Aste | Renderduspuhver | Keskmine FPS | 1% FPS | Draw call’id | Kolmnurgad |
| --- | ---: | ---: | ---: | ---: | ---: |
| Detailne enne | 1680 × 945 | 137,7 | 28,8 | 1072 | 2 556 024 |
| Madal | 900 × 506 | 141,0 | 49,7 | 512 | 632 545 |
| Keskmine | 1280 × 720 | 141,0 | 64,0 | 1136 | 2 622 534 |
| Kõrge | 1680 × 945 | 123,6 | 24,0 | 1191 | 2 710 141 |
| Ultra | 1920 × 1080 | 134,5 | 19,8 | 1143 | 2 636 890 |

Ultra keskmine ületas 60 FPS-i, kuid aeglaseimad kaadrid jäid alla eesmärgi. See on üks lühike brauserimõõtmine. EXE ja sõidu ajal tekkivad jõnksud vajavad eraldi FPS-mõõtmist.

Windowsis ehitasime samadest allikatest 39 728 640 baidise EXE. See avas WebView2 akna isoleeritud profiiliga, eraldas lähtefailiga SHA-256 järgi identse HTML-i ja sulgus veakoodiga 0. Graafikaastmete nuppe kontrollisime brauseris.

[Võrdluspildid](../pildid/graafikaastmed-enne-parast.jpg) · [Mõõtmise toorandmed](graafikaastmed.json)
