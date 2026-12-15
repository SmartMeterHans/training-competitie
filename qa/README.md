# QA-Center

Alles wat controleert en test, op één plek, in logische blokken. Niet alles altijd: elk blok heeft een vast moment.

| Opdracht | Wanneer | Wat |
|---|---|---|
| `node qa/qa.js snel` | Bij elke commit (de hook doet dit zelf) | Kitkopie, unit-tests, stand, test van het QA-Center (`qa/test.js`). Seconden. |
| `node qa/qa.js auto` | Vóór een merge naar main | Kiest de blokken op grond van de gewijzigde bestanden (`regels` in `qa.config.json`) en noemt aandachtspunten. |
| `node qa/qa.js volledig` | Bij app-code, database of tests | `snel`, `testdb` (testdatabase) en de e2e-tests. Skills: `/simplify`, `/code-review`. |
| `node qa/qa.js publiceren` | Direct na de push naar main | Live versie byte voor byte gelijk aan main. Daarna: les vastleggen. |
| `node qa/qa.js handleiding` | Als schermen of functies veranderen | Schermafdrukken voor de Word-handleidingen. Skill: docx. |
| `node qa/qa.js lijst` | Altijd | Overzicht van de blokken. |

## Automatisch
- **Hook** (`qa/hook.js`, ingesteld in `.claude/settings.json` als `node "$CLAUDE_PROJECT_DIR/qa/hook.js"`): bij `git commit` draait hij `snel`; bij een merge in of push naar main (wat er echt naartoe gaat, niet de werkmap) controleert hij of de blokken die bij de wijzigingen horen, voor precies die inhoud zijn geslaagd (git tree-hash in `qa/.laatste.json`; een commit van geteste inhoud houdt zijn resultaat), en noemt hij de skills. Hij herinnert en blokkeert niets, tenzij `"blokkeren": true` in `qa.config.json` staat.
- **GitHub Action** (`.github/workflows/tests.yml`) draait dezelfde blokken `snel` en `volledig`: één definitie.
- **Skill** `qa-center` (`.claude/skills/qa-center/`) vertelt Claude de momenten.

## Per app instellen (`qa.config.json`)
`hoofdtak` (bijv. `origin/main`), `altijd` (blokken die `auto` altijd draait), `bijCommit` (blok dat de hook bij een commit draait), `blokkeren` (hook mag weigeren), `naarMainSkills` (altijd genoemd bij een merge of push naar de hoofdtak), `naarMainMelding`, `live` (adres en bestand voor `publiceren`), `blokken` en `regels`. De code in `qa/` is generiek en kan ongewijzigd naar een andere app.

## Uitbreiden
- **Nieuwe controle:** voeg in `qa.config.json` bij het juiste blok `{ "naam", "cmd" }` toe (optioneel `overslaanAls`: een opdracht die slaagt als de stap al in orde is). De runner hoeft niet te veranderen.
- **Nieuw moment:** voeg een blok toe met `wanneer`, `controles`, eventueel `ook`, `skills` en `daarna`.
- **Nieuwe regel voor `auto`:** voeg bij `regels` paden toe met een `blok` en/of een `let_op`. Met `behalve` (bijv. `[".md"]`) tellen tekstbestanden in die paden niet mee.
- **Nieuwe les:** in `LESSEN.md`, en liefst meteen een controle of regel die het voortaan vangt.

## Herbruikbare hulpmiddelen
- `qa/hulp/live-check.js`: is de live site gelijk aan main?
- `qa/hulp/docxhulp.py`: Word-bestanden bijwerken met behoud van opmaak (tekst met **vet**, afbeelding op een plaatsaanduiding, tabelrijen, inhoudsopgave laten bijwerken).
- `qa/handleiding/bijwerken-2026-12.py`: voorbeeld van een complete handleiding-update met `docxhulp.py`.
- `tests/browser.js`: `open` (met `viewport`, `base`, `scale`), `login`, `click`, `tab`, `state`, `put`, `reset`.

## Op Windows
`snel`, de hook, `publiceren` en `node qa/test.js` werken met alleen Node. `volledig` en `handleiding` hebben PostgreSQL en Playwright nodig en draaien in de cloud of in de GitHub Action.
