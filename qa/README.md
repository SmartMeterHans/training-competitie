# QA-Center (hans-kit)

Alles wat controleert en test, op één plek, in logische blokken. Niet alles altijd: elk blok heeft een vast moment.
Deze map is een kopie uit `hans-kit` (`tools/qa-naar-app.js`); wijzig hem niet in de app maar in de kit.

| Opdracht | Wanneer | Wat |
|---|---|---|
| `node qa/qa.js snel` | Bij elke commit (de hook doet dit zelf) | Snelle controles van de app (seconden), plus `controleer` en `test.js`. |
| `node qa/qa.js auto` | Vóór een merge naar main | Kiest de blokken op grond van de gewijzigde bestanden (`regels` in `qa.config.json`) en noemt aandachtspunten. |
| `node qa/qa.js volledig` | Bij app-code of tests | Zwaardere tests van de app (bijv. e2e). Skills: `/simplify`, `/code-review`. |
| `node qa/qa.js publiceren` | Direct na de push naar main | Live versie byte voor byte gelijk aan main. Daarna: les vastleggen. |
| `node qa/qa.js controleer` | In `snel` | Is de QA-kopie ongewijzigd (`qa/QA-VERSIE.json`)? |
| `node qa/qa.js lijst` | Altijd | Overzicht van de blokken. |

Een app kan eigen blokken toevoegen (bijv. `handleiding`, `testdb`).

## Automatisch
- **Hook** (`qa/hook.js`, ingesteld in `.claude/settings.json` als `node "$CLAUDE_PROJECT_DIR/qa/hook.js"`): bij `git commit` draait hij het blok uit `bijCommit`; bij een merge in of push naar de hoofdtak (wat er echt naartoe gaat, niet de werkmap) controleert hij of de blokken die bij de wijzigingen horen voor precies die inhoud zijn geslaagd (git tree-hash in `qa/.laatste.json`; een commit van geteste inhoud houdt zijn resultaat) en noemt hij de skills. Hij herinnert en blokkeert niets, tenzij `"blokkeren": true`. Hij beoordeelt een opdracht vóórdat die draait: doe merge en push naar main daarom in aparte opdrachten.
- **GitHub Action** van de app draait dezelfde blokken (`node qa/qa.js snel`, `node qa/qa.js volledig`): één definitie.
- **Skill** `qa-center` (`.claude/skills/qa-center/`) vertelt Claude de momenten.
- Na een wijziging in `.claude/settings.json`: `/hooks` openen of een nieuwe sessie starten, anders draait nog de oude hook.

## Per app instellen (`qa.config.json`)
`hoofdtak` (bijv. `origin/main`), `altijd` (blokken die `auto` altijd draait), `bijCommit` (blok dat de hook bij een commit draait), `blokkeren`, `naarMainSkills` (altijd genoemd bij een merge of push naar de hoofdtak), `naarMainMelding`, `live` (adres en bestand voor `publiceren`), `blokken` en `regels`. Velden die met `_` beginnen worden genegeerd. Startpunt: `qa/voorbeeld.qa.config.json` in de kit.

## Uitbreiden
- **Nieuwe controle:** in `qa.config.json` bij het juiste blok `{ "naam", "cmd" }` (optioneel `overslaanAls`: een opdracht die slaagt als de stap al in orde is).
- **Nieuw moment:** een blok met `wanneer`, `controles`, eventueel `ook`, `skills` en `daarna`.
- **Nieuwe regel voor `auto`:** bij `regels` paden met een `blok` en/of `let_op`; met `behalve` (bijv. `[".md"]`) tellen tekstbestanden niet mee.
- **Nieuwe les:** in `qa/LESSEN.md` van de app; geldt hij voor meer apps, dan ook in `hans-kit/LESSEN.md`.
- **Verbetering van het QA-Center zelf:** in `hans-kit/qa/`, versie in `qa/qa.js` ophogen, testen, en per app opnieuw kopiëren.

## Herbruikbare hulpmiddelen
- `qa/hulp/live-check.js`: is de live site gelijk aan de hoofdtak?
- `qa/hulp/docxhulp.py`: Word-bestanden bijwerken met behoud van opmaak (tekst met **vet**, afbeelding op een plaatsaanduiding, tabelrijen, inhoudsopgave laten bijwerken). Voorbeeld van gebruik: `training-competitie/qa/handleiding/`.

## Op Windows
Alles in `qa/` draait met alleen Node. Het hookpad gebruikt `$CLAUDE_PROJECT_DIR` en vraagt daarom Git Bash.
