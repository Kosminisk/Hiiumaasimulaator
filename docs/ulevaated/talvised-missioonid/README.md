# Talviste ajapiiranguga sõitude kontroll

Kontrollisin pakitud 3D-mängu versioonis `ff831c5`, seade `season=1`. Sõiduk oli tehaseseades WMB E36. Kontroller sõitis punktide vahel ise, kasutades mängu roolimist, rehvifüüsikat ja missiooni kella. Kontrollisin teelõike ükshaaval, alustades eelmise eesmärgi juurest. Täispikka lugu, kliendi pealekorjamist ega sihtpunktis käsitööd ma sellega läbi ei mänginud.

## Telefonis olevad ajavõtud

Võrdluskatses kasutasin `tests/test_jobs.py` ajavõtu kontrollerit talvega ning katsetasin väiksemat kurvikiirust. Sõidu aeg ja väravad tulid mängust. Selles katses olid trajektoori kokkupõrked välja jäetud, nagu olemasolevas ajavõtu testis.

| Rada | E36 | Edukas lisakatse |
| --- | --- | --- |
| Kõpu maantee | Finiš 89,98 s. Pronksipiir on 52 s. Algse seadistusega jäi katse 200 s järel väravale indeksiga 2, asukohas −527 / 614. | Pikap 36,48 s (hõbe). |
| Emmaste metsatee | Kontroller ei registreerinud esimest väravat. Finiš ja 64 s pronksipiir jäid kinnitamata. | Pikap 42,40 s (hõbe). |
| Heltermaa lõpp | Finiš 59,58 s (pronks). | WMB E92 58,43 s ja Ponyche 911 59,37 s (mõlemad pronks). |

## Taksotööd ja lood

Läbisin takso 81 lähte- ja sihtkoha kombinatsiooni paigaltvõtust sihtkoha peatuseni. Rehvihaarde katses jõudis tähtajaks kohale 77 sõitu. Kordasin nelja aegunud sõitu mõlemal aastaajal ja pidurdasin sihile lähenedes varem. Käina tallist ja Heltermaalt Ristnasse jõudsin nii talvel kui ka suvel. Need sõidud vajasid aeglasemat lõpulähenemist.

| Lõik | Algus ja siht (x / z m) | E36 kordus talvel ja suvel |
| --- | --- | --- | --- |
| Ristna → Sõru | −881 / 530,50 → 388,63 / 1565,88 | Talvel sai 260 s täis 178,6 m enne sihti. Suvel jõudis kohale. |
| Sõru → Ristna | 388,63 / 1565,88 → −881 / 530,50 | Talvel sai 260 s täis 75,5 m enne sihti. Suvel jõudis kohale. |
| Loo 18.3 Luidja värav vähemalt 55 km/h | Reigi värav → Luidja värav | Talvel sai 166 s täis 33,6 m enne väravat kiirusel 32,8 km/h. Suvel jõudis väravast läbi. |

Tehasepikapiga õnnestusid talvel ka kolm E36-ga aegunud lõiku. Ristnast Sõrru kulus 214,6 s, Sõrust Ristnasse 197,4 s ja Reigist Luidja kiirusväravani 13,7 s. E92 läbis Sõru–Ristna 258,1 sekundiga ja Luidja väravani kulus 15,2 s.

E36 korduskatses läbisin 30/31 ajapiiranguga loo sõidulõiku ja jõudsin kõigi üheksa ajapiiranguga tööpunkti juurde töö tegemiseks jäetud ajavaruga. Jalgrattaetapid ning peidetud poi otsimine jäid sellest autokatsest välja. Kontrollisin ka kokkupõrgetega sõiduvarianti. Kontroller lõikas neis katsetes kurve ja sõitis takistustesse. Nende katsete järgi ei saa otsustada, kas aegunud või kokkupõrkega lõigud on mängijale talvel läbimatud.

Kordamiseks lülita seadetes sisse talv. Taksosõidul alusta kliendi pealekorjamise kohast ja peatu sihtmärgist kuni 9 m kaugusel alla 3 m/s. Loo 18.3 kordamiseks jätka pärast Reigi 50 km/h väravat Luidja suunas ja läbi Luidja värav vähemalt 55 km/h. Ajavõtul vali vastav rada telefonist ja kasuta tehaseosadega WMB E36. Võrdle Kõpu ja Emmaste rajal tehasepikapiga ning Heltermaal WMB E92-ga.
