# Overdracht

Stand van zaken en openstaande punten. Opzet, spelregels en werkwijze staan in `CLAUDE.md`; de tests in `tests/README.md`.

## Stand per 13 december 2026
- **Live (`main`):** stand volgens NGF Competitiereglement 2026 art. 7.12–7.14, vergrendeling bij nieuwe competitieronde, herstelde tester-bevindingen, huisstijl hans-kit (SAP Fiori-stijl) met meer contrast, één melding per wedstrijd voor een onvolledige opstelling, winnend duo vet, finaleplaatsen in de stand.
- **Huisstijl als standaard:** hans-kit v0.11 staat op `main` van de kit (13 december 2026), met `voorbeeld/tabbladen.html` als startpunt voor nieuwe apps en `tools/naar-app.js` om de kit naar een web-app te kopiëren. Deze app gebruikt v0.11; `node kit/controleer.js` (ook in de Action) bewaakt dat de kopie ongewijzigd is.
- **Reparatiebonnen:** kit v0.11 staat op branch `claude/kind-hamilton-c2yica` (tests groen), nog niet live; live zetten via de `clasp`-procedure van die app.
- **Database (Supabase):** scripts 1, 3, 4 en 5 uitgevoerd. Script 5 (`tc_put` weigert een config met een lagere ronde) staat live sinds 4 december 2026.
- **Tests:** draaien bij elke push en pull request via GitHub Actions (`.github/workflows/tests.yml`).

## Openstaand
- **Skills installeren:** `zakelijke-ui` en `hans-bouwstenen` (uit hans-kit `skills/`) uploaden op claude.ai, anders gebruiken nieuwe sessies ze niet.
- **Handleidingen (Word):** bijwerken voor de nieuwe look (alle hoofdstukken), Uitslagen (bonuspunt, melding opstelling, winnend duo), Stand (Wedstr., Saldo, volgorde art. 7.13, Loting, finaleplaatsen) en Nieuwe competitieronde (wachtscherm). Ze staan buiten de repo, zie `CLAUDE.md`. Nieuwe schermafdrukken: `node tests/schermafdrukken.js` (na `bash tests/setup-db.sh`).
- **Restrisico nieuwe competitieronde:** een apparaat met een oude, gecachte versie van de app kent de vergrendeling niet. Een uitslag van zo'n apparaat kan dan nog in de nieuwe ronde terechtkomen. Het archief zelf is beschermd door script 5.
- **Eigen keuze, niet uit het reglement:** bonuspunt bij een gelijk aantal holes 0,5 elk; "onderling" bij 3 of meer gelijke teams telt alleen tegen de gelijk staande teams.

## Publiceren
1. Werk op een branch, nooit direct op `main`.
2. Wacht tot de GitHub Action **Tests** groen is (of draai de tests lokaal, zie `tests/README.md`).
3. Een databasewijziging: eerst het nieuwe script in de Supabase SQL Editor uitvoeren.
4. Alleen fast-forward naar `main`, na akkoord van Hans.
5. Controleer de live versie: zoek een nieuwe functienaam in de opgehaalde `index.html`.
