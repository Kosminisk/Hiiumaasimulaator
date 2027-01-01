# Palade majast läbi paistev esituli

[PR #193](https://github.com/maidla63/Hiiumaasimulaator/pull/193) parandas vea. Allpool on algne juhtumi kirjeldus ja võrdluspildid enne parandust.

Palade palkmaja keskpunkt on **1096,88 / 457,83** (mängumaailma x ja z meetrites).

1. Vali 3D-vaade ja võta auto. Sõida maja tagaküljele koordinaatidele **1109,53 / 457,83** ja suuna auto otse läbi maja esikülje poole. Kontrollkaadris oli kell 23.00.
2. Vaata maja eest koordinaatidelt **1089,13 / 457,83**. Võrdluspiltidel on kaamera maast 3 m kõrgusel. Trepp, aknaraam ja sokkel jäävad maja taha pargitud auto vaates seinaga varjatuks.
3. [Tulega kaadris](https://github.com/maidla63/Hiiumaasimulaator/blob/cc868079e016b9bde718758331930b3cd6587f4d/docs/ulevaated/palade-valgus/tuli-sees.jpg) on need pinnad heledad. [Ilma tuleta kaadri](https://github.com/maidla63/Hiiumaasimulaator/blob/cc868079e016b9bde718758331930b3cd6587f4d/docs/ulevaated/palade-valgus/tuli-valjas.jpg) jaoks nullisin samas stseenis ainult ühe valgusallika intensiivsuse. Kaamera, akende enda valgus ja liikluse valgus jäid samaks.

Allikas on mängija auto `headlamp` failis `src/atmosphere.js` funktsioonis `lights`. Tegemist on 70 m ulatusega Three.js SpotLightiga. Kontrolli ajal oli intensiivsus 210 ja `castShadow` oli väär. Auto lampide teekatte kumad tulevad eraldi funktsioonist `carGlows`. Piltide erinevuse tekitas mängija valgusallika väljalülitamine.

Kontrollisin kahte sama kaamera kaadrit Chromiumi tarkvaralise WebGL-iga. Mängufaile ei muudetud.
