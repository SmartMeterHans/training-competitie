# Tests

De app (`index.html`) heeft geen build-stap. Deze tests draaien lokaal; er gaan geen gegevens naar Supabase.

| Bestand | Wat | Vereist |
|---|---|---|
| `lib.js` | Herbruikbaar: haalt functies uit `index.html` (`pick`), rekenkern van de stand met nagebootste toestand (`loadLogic`), uitslag-helper `match` | Node |
| `unit.js` | Speelschema (rondsysteem 2–10 teams, 4-teams-schema ongewijzigd), namen verkorten, teams plakken | Node |
| `stand.js` | Telling en rangorde volgens NGF-reglement art. 7.12–7.14 (elk criterium apart), finale-indeling, eindrangschikking | Node |
| `setup-db.sh` | Lokale PostgreSQL met de scripts uit `supabase/`, beheercode `beheer-geheim`, testcompetitie `test` (invoercode `invoer-test-1`, fictieve spelers) | PostgreSQL 15+ |
| `srv.js` | Nagebootste Supabase-API: voert `public.tc_*` uit als rol `anon` via `psql` | psql |
| `browser.js` | Herbruikbaar voor e2e: `open` (opties `scale`, `viewport`, `base`), `login` (met verwachte knoptekst, ook voor de beheercode), `click`, `tab`, `login`, `state`, `put`, `importDocs`, `reset` (beginstand testcompetitie) | Playwright |
| `e2e-speeldag.js` | Chromium-test: inloggen, uitslag invoeren, speeldag starten/afronden/heropenen | Playwright + `setup-db.sh` |
| `e2e-datum.js` | Datum en speelvorm per wedstrijd: invoeren in kaart en speelschema, standaard = eerst ingevoerde datum in dezelfde ronde, startlijst per datum, wissen | Playwright + `setup-db.sh` |
| `e2e-poules.js` | Poules: poule kiezen per team, schema per poule met vrije teams, stand en finales per poule, poule vast na uitslagen | Playwright + `setup-db.sh` |
| `e2e-beveiliging.js` | Script (XSS) in elk veld dat een captain mag schrijven: database weigert het, app voert het nergens uit | Playwright + `setup-db.sh` |
| `e2e-excelimport.js` | Excel-import in de browser: SheetJS uit `vendor/` laadt met integrity, voorbeeld getoond, achternamen verkort | Playwright + `setup-db.sh` |
| `rechten-adapter.js` | Rechtentest per rol (QA-Center 1.5): voert elke actie uit `qa.config.json` → `rechten` echt uit als zonder code, kijker, captain of beheerder en controleert in de database of het lukte; aangeroepen door `qa/rechten.js` (blok `beveiliging`) | `setup-db.sh` |
| `seizoen.js` | `tools/seizoen`: importvoorbeeld past bij de app; SQL voor oefencompetitie, opstellingen op handicap en teams eruit op de testdatabase | `setup-db.sh` |
| `e2e-competitieronde.js` | Nieuwe competitieronde: archief, wissen, behouden, oudere archieven, uitslag die nog onderweg is, tweede apparaat (wachtscherm), servercontrole op verouderde config, uitslagen uit een andere ronde of van een oude app (script 6) | Playwright + `setup-db.sh` |

Normaal via het QA-Center (skill `qa-center`, plugin hans-toolbox): `node qa/qa.js snel`, `node qa/qa.js auto`. Los:

```bash
node tests/unit.js && node tests/stand.js
bash tests/setup-db.sh && node tests/e2e-speeldag.js && node tests/e2e-competitieronde.js
```

Omgevingsvariabelen (optioneel): `PGTEST_DIR` (standaard `/var/tmp/pgt`), `PGPORT` (5499).
Gebruik nooit echte spelersnamen of codes in tests of fixtures: de repository is openbaar.

Elke e2e-test zet de testcompetitie eerst terug met `reset()`, zodat de volgorde niet uitmaakt.

## Schermafdrukken
`node tests/schermafdrukken.js [map]` maakt na `bash tests/setup-db.sh` van elk tabblad een schermafdruk (breed en telefoon) met fictieve gegevens. Standaardmap `schermafdrukken/` (in `.gitignore`). Handig om een ontwerpwijziging te bekijken.

`node tests/handleiding-schermen.js [map]` maakt de afbeeldingen voor de Word-handleidingen: één scherpe PNG (2x) per plaatsaanduiding, genoemd naar het hoofdstuk (bijv. `4-2-wedstrijd.png`). Het script zet een vast scenario met verzonnen namen klaar en maakt tijdelijk een tweede competitie aan; aan het eind zet het de testcompetitie terug. Standaardmap `schermafdrukken/handleiding/`.

## Kitkopie
`node kit/controleer.js` controleert of `kit/` nog gelijk is aan de hans-kit-versie in `kit/KIT-VERSIE.json`. Draait ook in de GitHub Action.
