# QA-lessen

Wat we geleerd hebben, in het formaat van `hans-kit/LESSEN.md`: **probleem → oorzaak → oplossing → waar**.
Een les is pas af als er een controle of regel uit volgt (kolom "Borging"). Lessen met *kit* zijn ook bruikbaar
voor andere apps en staan ook in `hans-kit/LESSEN.md` (Kwaliteit, testen en publiceren).

| # | Probleem | Oorzaak | Oplossing | Waar | Borging | Kit |
|---|---|---|---|---|---|---|
| 1 | Handleiding noemde een foutmelding ("deze versie is verouderd") die een oude app nooit toont | Tekst geschreven vanuit de nieuwe code, niet vanuit wat de gebruiker op een oud apparaat ziet | Meldingen in documentatie altijd opzoeken in de code van de versie die de gebruiker heeft | training-competitie, script 6 (dec 2026) | `/simplify`-review ving het; regel in de skill `qa-center` | kit |
| 2 | Volgorde database-script en app is bepalend; omgekeerd ligt de app plat | Nieuwe app roept een functie aan die nog niet bestaat | Eerst het script in de SQL Editor, dan direct de app naar main, op een moment dat er niet wordt gespeeld | training-competitie, script 5 en 6 | Regel "supabase/" in `qa.config.json` (let op) | kit |
| 3 | GitHub Action faalt op "Failed to install browsers" (403 van een pakketbron) | Storing bij een externe pakketbron, niet de code | Eén keer de mislukte job opnieuw starten | GitHub Actions, dec 2026 | Staat in de skill `qa-center` | kit |
| 4 | Hook werkte niet op Windows | Geschreven in bash met `jq` | Hooks en hulpscripts in Node schrijven | `.claude`-hook, dec 2026 | `/code-review`; `qa/test.js` | kit |
| 5 | Testdatabase weg na een nieuwe cloudcontainer | De container is tijdelijk | De controle "Testdatabase" start hem zelf als hij ontbreekt (`overslaanAls`) | `qa.config.json` | Blok `volledig` | kit |
| 6 | Schermafdrukken voor documenten met testadres, meldingen in beeld en wazig | Standaard browser-opzet voor tests | `open()` met `base` (live adres), `scale: 2`, meldingen verborgen; verzonnen namen | `tests/handleiding-schermen.js` | Blok `handleiding` | kit |
| 7 | Script met verkeerde regels (dubbele functie, dode code) na snel bouwen | Geen vaste reviewstap | `/simplify` na een wijziging, `/code-review` vóór main | hele sessie dec 2026 | Blok `volledig` (skills) en de hook | kit |
| 8 | Een Postgres-functie met een extra parameter met standaardwaarde botst met de oude versie | Twee overloads die dezelfde aanroep kunnen bedienen | Overloads zonder standaardwaarde; documenteer dat oudere scripts daarna opnieuw moeten | `supabase/6_ronde_uitslagen.sql` | Kop van script 6; `CLAUDE.md` | kit |
| 9 | Word-bestand ongeldig na `updateFields` | Element op de verkeerde plek in `settings.xml` (schemavolgorde) | `update_fields_on_open()` in `qa/hulp/docxhulp.py` zet het op de juiste plek; altijd valideren | handleidingen dec 2026 | docx-skill (valideren) | kit |
| 10 | Geslaagde tests golden na een commit als niet gedraaid, zodat de e2e-tests opnieuw moesten | Resultaat gekoppeld aan het commitnummer, dat bij elke commit verandert | Resultaat koppelen aan de inhoud (git tree-hash) | `qa/qa.js`, dec 2026 | `/simplify` (efficiëntie); `qa/test.js` | kit |
| 11 | App-eigen keuzes (main, blok bij commit, melding) in generieke code | Eerst voor één app gebouwd | Alles wat per app verschilt in `qa.config.json`; `qa/` ongewijzigd kopieerbaar | QA-Center, dec 2026 | `/simplify` (diepte) | kit |
| 12 | Tests konden stil worden overgeslagen | Lukt `git diff` met de hoofdtak niet (ondiepe kloon), dan leek er niets gewijzigd | Bij een mislukte vergelijking eerst ophalen, anders alles als gewijzigd tellen | `qa/qa.js`, dec 2026 | `/code-review`; `qa/test.js` | kit |
| 13 | Een nieuwe hookinstelling werkt pas na herladen | Claude Code leest `.claude/settings.json` bij de start | Na een wijziging `/hooks` openen of een nieuwe sessie starten; met een pipe-test controleren | QA-Center, dec 2026 | skill `qa-center` | kit |
| 14 | Hook meldde bij de push naar main dat `snel` ontbrak, terwijl alles geslaagd was | Checkout, merge en push stonden in één opdracht; de hook beoordeelt vóór uitvoering en zag het oude main | Eerst mergen, dan in een aparte opdracht pushen | publiceren QA-Center v1.2, 16 dec 2026 | Skill `qa-center` (moment "Naar main") | kit |
