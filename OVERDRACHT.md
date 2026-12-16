# Overdracht

Stand van zaken en openstaande punten. Opzet, spelregels en werkwijze staan in `CLAUDE.md`; de tests in `tests/README.md`.

## Stand per 15 december 2026
- **Live:** GitHub Pages vanuit `main`, https://smartmeterhans.github.io/training-competitie/.
- **Functies live:** stand volgens NGF Competitiereglement 2026 art. 7.12–7.14, vergrendeling bij nieuwe competitieronde, herstelde tester-bevindingen, huisstijl hans-kit v0.11 (zie `CLAUDE.md`), één melding per wedstrijd voor een onvolledige opstelling, winnend duo vet, finaleplaatsen in de stand.
- **Database leeg sinds 16 december 2026:** geen competities meer (Zondag en Vrijdag verwijderd, ook de oude tabel `docs`); beheercode staat nog. Volgende stap (Hans): nieuwe competities aanmaken via Beheer, het snelst met een import van de teamindeling uit Excel of CSV, en de nieuwe links en invoercodes aan de captains geven. Reservekopie van de oude gegevens: `backup-wintercompetities-2026-12-16.json` (bij Hans, niet in de repo).
- **Teamindeling winter 2026-2027 (16 december):** importbestand klaar uit Hans' verbeterde lijst met handicaps: `Wintercompetitie Zondag` (Dames 1, Heren 1 t/m 4; 37 spelers) en `Wintercompetitie Vrijdag` (Heren 50+ S.2, Heren 65+ S.1, S.2, S.3 en de donderdagteams Dames S.1 en S.2; 43 spelers). Correcties op de lijst: bij Heren 4 waren dag en teamnummer per speler doorgenummerd (Maandag/Heren 5 … Zaterdag/Heren 10), behandeld als Zondag/Heren 4. Proefimport in de testomgeving volledig geslaagd. Het bestand staat bij Hans (met namen, niet in de repo). Volgende stap (Hans): importeren via Beheer met eigen invoercodes, dan speeldagen en tijden instellen. Poulewedstrijden plannen de teams zelf, dus niet per se op één datum per ronde (zie open punt hieronder).
- **Database (Supabase):** scripts 1, 3, 4, 5 en 6 uitgevoerd. Script 5 (`tc_put` weigert een config met een lagere ronde) staat live sinds 4 december 2026. Script 6 (uitslagen en opstellingen alleen in de huidige ronde; een oude app kan niets meer opslaan) staat live sinds 15 december 2026, samen met de app die `p_round` meestuurt. Daarmee is het restrisico bij een nieuwe competitieronde gesloten.
- **Tests:** draaien bij elke push en pull request via GitHub Actions (`.github/workflows/tests.yml`). Faalt de stap die de browser installeert op een pakketbron (403), dan ligt het aan GitHub: de mislukte job één keer opnieuw starten.
- **Clubregels naast het reglement (op verzoek van de wedstrijdcommissie):** bonuspunt bij een gelijk aantal holes 0,5 elk; "onderling" bij 3 of meer gelijke teams telt alleen tegen de gelijk staande teams. Staat in de handleiding (hoofdstuk 11).
- **QA-Center (stap 1 en 2, 15 en 16 december 2026):** alle controles en tests in blokken met vaste momenten: `qa.config.json`, `node qa/qa.js snel|auto|volledig|publiceren|handleiding`, hook `qa/hook.js`, skill `qa-center`, lessen in `qa/LESSEN.md`. De GitHub Action draait dezelfde blokken. Het generieke deel komt sinds 16 december uit hans-kit (QA-Center v1.3, `tools/qa-naar-app.js`). Zie `qa/README.md`.
- **Handleidingen (Word):** bijgewerkt op 15 december 2026 naar "versie december 2026": nieuwe look, alle schermafdrukken, bonuspunt, Stand volgens art. 7.13 met Loting, wachtscherm, eigen keuzes van de club, script 5 en de keep-alive. De installatiehandleiding is ook gecorrigeerd: de SQL-scripts staan wel in de repo en de map `kit` moet mee bij uploaden.

## Openstaand

- **Datum per wedstrijd (gebouwd, 16 dec):** standaard per ronde; zie CLAUDE.md, Spelregels.
- **Poules (gebouwd, 17 dec):** één Wintercompetitie met poule A (Heren 1-4, Dames 1) en B (Heren 50+ S.2, 65+ S.1-3, Dames S.1), 20 poulewedstrijden en 4 finales op één finaledag. Oude competities Zondag en Vrijdag verwijderd (back-up naar Hans). De poules zijn na de import met SQL gezet, omdat de import ze niet had opgeslagen (vermoedelijk oude app in de browsercache).
- **Idee voor later (Hans, 17 dec):** het importvoorbeeld bij Beheer per team de herkende poule laten tonen ("Heren 1 · poule A"), zodat ontbrekende poules vóór het importeren opvallen. Vriendschappelijke wedstrijden van vrije teams komen bewust niet in de app.
- **QA-Center stap 3:** andere apps aansluiten (ritboek, reparatie-bonnen, the-dividend), elk in een eigen sessie op die repo met `node <hans-kit>/tools/qa-naar-app.js .` (zie skill `qa-center`, "Een app aansluiten"). Hook nog testen op Hans' Windows-pc (vraagt Git Bash vanwege `$CLAUDE_PROJECT_DIR`).
- **QA-Center verbeterpunten (in hans-kit):** tekst met `&& git commit` binnen aanhalingstekens telt nog als git-opdracht (alleen een overbodige herinnering). Skill `publish-github-site` bijwerken: pushen vanuit de cloud kan nu wel (staat op claude.ai).

## Handleidingen bijwerken
1. Hans uploadt de huidige .docx-bestanden in de sessie.
2. `bash tests/setup-db.sh && node tests/handleiding-schermen.js` maakt alle afbeeldingen opnieuw, één per plaatsaanduiding (naam = hoofdstuk, bijv. `4-2-wedstrijd.png`).
3. De Word-bestanden met python-docx bijwerken: tekst per alinea, afbeeldingen op de plaatsaanduidingen. De opmaak van het document blijft staan. Daarna controleren met de docx-skill (valideren en als pdf bekijken).

## Publiceren
1. Werk op een branch, nooit direct op `main`.
2. Na de wijziging en vóór de commit: `/simplify`. Vóór de merge: `node qa/qa.js auto` en `/code-review` (zie QA-Center in `CLAUDE.md`).
3. Wacht tot de GitHub Action **Tests** groen is (die draait de QA-blokken `snel` en `volledig`).
4. Een databasewijziging: eerst het nieuwe script in de Supabase SQL Editor uitvoeren.
5. Alleen fast-forward naar `main`, na akkoord van Hans.
6. Controleer de live versie: `node qa/qa.js publiceren`. Les geleerd? In `qa/LESSEN.md`.
