# 19 küla kell 23.00 vihmas

Ülesanne: kontrollida kõigi `villages` loendis olevate külade maju öösel tugevas vihmas.

Tegin: pildistasin igas külas tee poole jäävat majakülge. Tabelis on maja ja kaamera asukohad mängumaailma meetrites (x, z). Kell 23.00, sadu ja teekatte märgus olid kõigil võtetel samad. Alus oli `7e41971`, vaade tavalises 3D-maailmas. Kasutasin Chromiumi tarkvaralist WebGL-i.

## Leidsin

- Paladel valgustab auto esituli maja vastaskülje treppi ja aknaraami läbi palkmaja. Maja keskpunkt on 1096,88 / 457,83. Paigutasin tule 7 m tagaseinast eemale ja suunasin selle otse maja poole. Kaamera oli 4 m esiseina ees, 3 m kõrgusel. Mõlemal pildil on sama vaade. [Tuli väljas](palade-tuled-valjas.jpg) ja [tuli sees](palade-tuled-sees.jpg).
- Lehtmas on kollase maja katuse taga tugeva heleda valgusega sirge serv [pildil 05](05.jpg). Nähtus vajab liikuva vaatega kordamist. Kaadrist üksi ei selgu, kas see on majaka valgusvihk.
- Valgus jätab Suuremõisa tumeda maja märgadele katustele [heledad lainelised ribad](08.jpg). Valgu palkmaja esiseinal on [katkendlik hele riba sokli kohal](18.jpg). Nendel piltidel nähtav muster ei tõenda vilkumist.
- Esikülgedel olid nähtavad aknad valgustatud. Pildistatud majade nelja vundamendinurga kõrguse võrdluses ulatus sokli alumine serv maapinnani. Hõljuvat maja neil esikülgedel ei leidnud.

## Pildid

| Küla | Maja (x, z) | Kaamera (x, z) | Pilt |
| --- | --- | --- | --- |
| Kõrgessaare | 80,14 / 404,75 | 84,22 / 419,65 | [Kaader](01.jpg) |
| Reigi | 251,95 / 347,42 | 256,03 / 362,32 | [Kaader](02.jpg) |
| Luidja | -122,77 / 553,67 | -128,91 / 537,17 | [Kaader](03.jpg) |
| Kalana | -828,91 / 573,33 | -834,91 / 557,08 | [Kaader](04.jpg) |
| Lehtma | 494,77 / -64,00 | 510,87 / -70,72 | [Kaader](05.jpg) |
| Palade | 1096,88 / 457,83 | 1081,13 / 465,75 | [Kaader](06.jpg) |
| Hellamaa | 1250,21 / 583,15 | 1233,71 / 589,30 | [Kaader](07.jpg) |
| Suuremõisa | 1268,78 / 787,23 | 1285,03 / 781,23 | [Kaader](08.jpg) |
| Sarve | 1493,08 / 927,22 | 1476,98 / 933,94 | [Kaader](09.jpg) |
| Vaemla | 1007,08 / 930,78 | 1015,00 / 946,53 | [Kaader](10.jpg) |
| Kassari | 960,05 / 1175,10 | 966,20 / 1191,60 | [Kaader](11.jpg) |
| Orjaku | 1004,58 / 1200,16 | 998,58 / 1183,91 | [Kaader](12.jpg) |
| Jausa | 599,86 / 1338,62 | 583,76 / 1345,34 | [Kaader](13.jpg) |
| Emmaste | 449,15 / 1509,84 | 433,40 / 1517,76 | [Kaader](14.jpg) |
| Nurste | 199,91 / 1295,98 | 183,41 / 1302,12 | [Kaader](15.jpg) |
| Mänspäe | 205,41 / 1159,43 | 189,16 / 1165,43 | [Kaader](16.jpg) |
| Männamaa | 504,34 / 916,06 | 497,62 / 899,96 | [Kaader](17.jpg) |
| Valgu | 563,48 / 983,65 | 579,23 / 975,73 | [Kaader](18.jpg) |
| Tubala | 725,11 / 459,84 | 708,61 / 465,98 | [Kaader](19.jpg) |

Reigi ja Orjaku puhul on vaadeldav maja keskusest kaugemal. Jäädvustasin ka [Reigi keskuse Eiffeli torni juures](reigi-keskus.jpg) asukohast 164,25 / 398,75 ja [Orjaku keskuse sadama juures](orjaku-keskus.jpg) asukohast 919,00 / 1219,50.

Testid: 19/19 küla ekraanipilti avatud ja vaadatud. Kontrollisin iga küla kaadri juures kella, sadu ja märga teekatet. Lisaks vaatasin üle kaks keskusevaadet ja kordasin Palade valgusleket kahe võrreldava kaadriga.

Kontrollimata või vajab Pleod: päris graafikakaart, majade kõik küljed ja vilkumine liikuva mängukaameraga. Mängukoodi ei muudetud.
