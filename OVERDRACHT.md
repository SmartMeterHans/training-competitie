# Overdracht

Stand van zaken en openstaande punten. Opzet, spelregels en werkwijze staan in `CLAUDE.md`; de tests in `tests/README.md`.

## Stand per 15 december 2026
- **Live:** GitHub Pages vanuit `main`, https://smartmeterhans.github.io/training-competitie/.
- **Functies live:** stand volgens NGF Competitiereglement 2026 art. 7.12–7.14, vergrendeling bij nieuwe competitieronde, herstelde tester-bevindingen, huisstijl hans-kit v0.11 (zie `CLAUDE.md`), één melding per wedstrijd voor een onvolledige opstelling, winnend duo vet, finaleplaatsen in de stand.
- **Database (Supabase):** scripts 1, 3, 4 en 5 uitgevoerd. Script 5 (`tc_put` weigert een config met een lagere ronde) staat live sinds 4 december 2026.
- **Tests:** draaien bij elke push en pull request via GitHub Actions (`.github/workflows/tests.yml`). Faalt de stap die de browser installeert op een pakketbron (403), dan ligt het aan GitHub: de mislukte job één keer opnieuw starten.
- **Handleidingen (Word):** bijgewerkt op 15 december 2026 naar "versie december 2026": nieuwe look, alle schermafdrukken, bonuspunt, Stand volgens art. 7.13 met Loting, wachtscherm, eigen keuzes van de club, script 5 en de keep-alive. De installatiehandleiding is ook gecorrigeerd: de SQL-scripts staan wel in de repo en de map `kit` moet mee bij uploaden.

## Openstaand
- **Handleidingen neerzetten (Hans):** de bijgewerkte bestanden in `C:\Users\KardolH\Apps\golf-competitie\handleidingen` zetten (en op H:, zie `CLAUDE.md`). Bij openen in Word **Ja** kiezen bij velden bijwerken, dan vult de inhoudsopgave zich.
- **Restrisico nieuwe competitieronde:** een apparaat met een oude, gecachte versie van de app kent de vergrendeling niet. Een uitslag van zo'n apparaat kan dan nog in de nieuwe ronde terechtkomen. Het archief zelf is beschermd door script 5. Voorstel: script 6, waarin `tc_put` ook uitslagen en opstellingen weigert die niet bij de huidige ronde horen. Tot die tijd staat in de handleiding dat captains de app verversen vóór een nieuwe competitieronde.
- **Eigen keuze, niet uit het reglement:** bonuspunt bij een gelijk aantal holes 0,5 elk; "onderling" bij 3 of meer gelijke teams telt alleen tegen de gelijk staande teams. Staat nu in de handleiding (hoofdstuk 11); laten bevestigen door de wedstrijdcommissie.
- **Kleine weergavepunten (uit de schermafdrukken):** op de telefoon valt "Invoer aan · stoppen" naar een tweede regel als de keuzelijst van competities er staat; in de startlijst breekt "Wedstrijd 1" over twee regels.

## Handleidingen bijwerken
1. Hans uploadt de huidige .docx-bestanden in de sessie.
2. `bash tests/setup-db.sh && node tests/handleiding-schermen.js` maakt alle afbeeldingen opnieuw, één per plaatsaanduiding (naam = hoofdstuk, bijv. `4-2-wedstrijd.png`).
3. De Word-bestanden met python-docx bijwerken: tekst per alinea, afbeeldingen op de plaatsaanduidingen. De opmaak van het document blijft staan. Daarna controleren met de docx-skill (valideren en als pdf bekijken).

## Publiceren
1. Werk op een branch, nooit direct op `main`.
2. Wacht tot de GitHub Action **Tests** groen is (of draai de tests lokaal, zie `tests/README.md`).
3. Een databasewijziging: eerst het nieuwe script in de Supabase SQL Editor uitvoeren.
4. Alleen fast-forward naar `main`, na akkoord van Hans.
5. Controleer de live versie: zoek een nieuwe functienaam in de opgehaalde `index.html`.
