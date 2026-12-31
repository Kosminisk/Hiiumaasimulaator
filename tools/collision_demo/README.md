# Kokkupõrgete proovirada

Tavaline mäng ei muutu. Katse avab hoidla enda `Hiiumaa.html`-i ajutises Chromiumi profiilis. See ei kasuta sinu salvestust ega muuda mängufaile. Käivita hoidla juurkaustas:

```sh
python -m pip install playwright
python -m playwright install chromium
python tools/collision_demo/demo.py tree
python tools/collision_demo/demo.py dummy
python tools/collision_demo/demo.py --check
```

Sulge pärast iga sõitu mänguaken. Hoia W all ja sõida otse kollase ringi poole.

- **tree**: auto peatub ühe päris männi tüvel. Võrdle tagurdamist (S) ja tüvest mööda sõitmist.
- **dummy**: oranži vestiga katsetegelane taarub kergel tõukel, tugevamal kukub küljele. Auto võib temast üle sõita. Ta tõuseb alles siis, kui auto eemaldub. Liida, õpilased ja teised mängutegelased katses ei osale.
- **--check**: kontrollib mõlema näite geomeetriat ja auto kahju sünteetiliste sammudega. See pole visuaalne sõidutest.

Ainult valitud sihtmärk reageerib. Kahju arvutab mängu enda `crashCar`. Katse kontrollib auto läbitud lõiku ühe fikseeritud suunaga sammu kohta, mitte pööramise kogu kaart. Tegu pole veel kõigi puude, liikluse ega lugude füüsikaga.
