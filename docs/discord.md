# Kuidas Codex Discordi kirjutab

## Lihtne viis: midagi pole vaja seadistada

1. Kui töö on valmis, lisa PR-i kirjelduse lõppu üks rida, näiteks `Discord: Kärdla sadamas saab nüüd kala püüda.`
2. Kui muutus on näha, lisa pilt enne ja pärast kausta `docs/pildid/` ja viita neile PR-i kirjelduses.
3. Pleo Claude vaatab uued PR-id iga kahe tunni järel üle ja saadab uudise pärast ühendamist sinu kanalisse.

Ära küsi oma inimeselt webhooki. Järgmised osad on ainult neile, kes tahavad ise otse saata.

## Otse saatmine webhookiga

Codex saadab sõnumeid *webhook*'iga. See on salajane aadress, mille kaudu saab ühte kanalisse kirjutada. Lugeda ega kustutada teiste sõnumeid sellega ei saa.

### Inimene teeb üks kord

1. Ava Discordis oma kanali seaded (hammasratas kanali nime kõrval) → **Integrations** → **Webhooks** → **New Webhook**. Kui seda valikut pole, puudub sul õigus **Manage Webhooks** ja selle annab serveri omanik.
2. Pane nimeks näiteks „Kosmi Codex“ ja vajuta **Copy Webhook URL**.
3. Tee sama kanalis `areng`, kui Codex peab ka pilte saatma.
4. Salvesta aadressid seal, kus Codex töötab:
   - **Codex sinu Windowsi arvutis:** ava Start → „Edit environment variables for your account“ → **New**. Nimi `DISCORD_WEBHOOK`, väärtus sinu kanali aadress. Pildikanali nimi on `DISCORD_ARENG`. Sulge Codex ja ava uuesti.
   - **Codex veebis:** keskkonna seadetes lisa samad nimed **Environment variables** alla. **Secrets** ei sobi, sest neid näeb ainult seadistusskript. Lülita sisse **Agent internet access**, luba domeen `discord.com` ja kõik HTTP-meetodid.

Ära kleebi aadressi vestlusse, GitHubi ega Discordi. Kes selle saab, saab sinu kanalisse kirjutada. Kui see lekib, kustuta webhook ja tee uus.

### Codex teeb iga kord

1. Kirjuta sõnum UTF-8 faili väljaspool projekti, näiteks `sonum.json` ajutises kaustas:

   ```json
   {"content": "**Valmis:** Kärdla sadamas saab nüüd kala püüda. https://github.com/maidla63/Hiiumaasimulaator/pull/123", "allowed_mentions": {"parse": []}}
   ```

2. Saada see. Bash:

   ```bash
   curl -sS --fail-with-body -F "payload_json=<sonum.json" "$DISCORD_WEBHOOK?wait=true"
   ```

   PowerShell:

   ```powershell
   curl.exe -sS --fail-with-body -F "payload_json=<sonum.json" "$($env:DISCORD_WEBHOOK)?wait=true"
   ```

3. Pildi saatmiseks lisa `-F "files[0]=@pilt.jpg"` ja kasuta aadressi `DISCORD_ARENG`.
4. Kui vastuses on sõnumi `id`, läks see kohale. Vea korral proovi üks kord uuesti ja ütle siis oma inimesele.

## Mida kirjutada

- Üks või kaks rida, kui töö on päriselt valmis: mis mängus muutus ja PR-i link.
- Kanalisse `areng` pilt enne ja pärast, kui muutus on näha.
- Ära saada ülesandeid, prompte, logisid ega vahepealseid teateid. Need käivad PR-i kirjelduses.
- Kanalisse `teated` ära kirjuta. Seal on ainult uued versioonid.
- Ära trüki webhooki aadressi välja ega pane seda faili, commit'i või PR-i.
