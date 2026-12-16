---
name: qa-center
description: QA-Center van Hans' apps (hans-kit) - bepaalt welke controles, tests en review-skills op welk moment draaien (node qa/qa.js snel, auto, volledig, publiceren) en hoe je lessen vastlegt en het QA-Center uitbreidt. Gebruik deze skill bij elke codewijziging in een app met een qa/-map of qa.config.json - vóór een commit, vóór een merge of push naar main, na publiceren, bij een databasewijziging, bij handleidingen of schermafdrukken - en ook als Hans vraagt om te testen, te controleren, te reviewen, iets "naar main" te zetten, een app op het QA-Center aan te sluiten, een QA-stap toe te voegen of een les vast te leggen, ook als hij het woord QA niet noemt.
---

# QA-Center

Het QA-Center bundelt alles wat resultaten controleert en tests uitvoert. Het doel: op het juiste moment precies de
controles die ertoe doen, niet alles altijd. Elke ronde werk levert lessen op die het centrum beter maken.

Het generieke deel komt uit `hans-kit` (`qa/`, deze skill, de hook); wat per app verschilt staat in `qa.config.json`
van de app. Uitleg: `qa/README.md`. Deze skill zegt vooral *wanneer* je wat doet en *waarom*.

## Momenten

| Moment | Doe dit | Waarom |
|---|---|---|
| Na een codewijziging, vóór de commit | `/simplify` op de wijziging | Dubbele en dode code vallen het goedkoopst nu op, niet na de merge. |
| Bij de commit | Niets extra: de hook draait het blok uit `bijCommit` (meestal `snel`) | Snelle controles (seconden) bij elke commit; faalt er iets, los het op vóór je verder gaat. |
| Vóór een merge naar main | `node qa/qa.js auto` op de branch, dan `/code-review` (medium; high bij database of rekenregels) | `auto` kiest de blokken bij wat er gewijzigd is: tekst alleen → `snel`; code of tests → ook `volledig`. De review vindt fouten die tests missen. |
| Databasewijziging | Eerst de database bijwerken (Hans, bijv. Supabase SQL Editor), daarna direct de app naar main, buiten gebruikstijd | Omgekeerd roept de nieuwe app iets aan dat nog niet bestaat en ligt hij plat. |
| Naar main | Alleen met akkoord van Hans, fast-forward. Skill `anthropic-skills:publish-github-site`. Eerst mergen (of de branch klaarzetten), dan **in een aparte opdracht** pushen | Publiceren is zichtbaar voor alle gebruikers. De hook beoordeelt een opdracht vóórdat hij draait: staan checkout, merge en push in één opdracht, dan kijkt hij naar het oude main en meldt hij ten onrechte dat blokken ontbreken. |
| Direct na de push naar main | `node qa/qa.js publiceren` | Controleert byte voor byte dat de live versie gelijk is aan main. |
| Schermen of functies gewijzigd | Het handleidingblok van de app (als dat er is), skill `anthropic-skills:docx` en `qa/hulp/docxhulp.py` | De handleiding moet kloppen met wat gebruikers zien. |
| Na afloop van een blok werk | Nieuwe les in `qa/LESSEN.md` van de app, met liefst meteen een controle of regel | Claude onthoudt niets tussen sessies: alleen wat in bestanden staat, wordt hergebruikt. |

De hook (`qa/hook.js`) herinnert aan de meeste van deze momenten, maar blokkeert niets (tenzij `"blokkeren": true`).
Volg de momenten dus ook zonder herinnering, en meld Hans kort welk blok of welke skill je hebt gedraaid en wat eruit kwam.

## Een app aansluiten
1. In de app: `node <pad-naar>/hans-kit/tools/qa-naar-app.js .` Dat kopieert `qa/`, deze skill en de hook, en zet een startconfiguratie neer.
2. Vul `qa.config.json` in met wat de app al heeft aan tests en controles. Geen tests? Begin klein met `snel`; de rest komt erbij uit lessen.
3. Laat de GitHub Action van de app `node qa/qa.js snel` (en `volledig`) draaien en zet in `CLAUDE.md` van de app een kopje QA-Center.
4. Draai `node qa/qa.js auto`, dan `/code-review`, dan naar main met akkoord van Hans. Vraag Hans daarna `/hooks` te openen of een nieuwe sessie te starten.

## Bij een mislukking
- Lees de laatste regels die de runner toont, of draai het blok zonder `--stil`. Repareer de oorzaak; schakel nooit een test uit om groen te krijgen.
- `node qa/qa.js controleer` faalt: iemand heeft de QA-kopie in de app gewijzigd. Breng de verbetering naar `hans-kit/qa/` en kopieer opnieuw.
- Werkt de hook niet na een wijziging in `.claude/settings.json`? Claude Code leest die bij de start: laat Hans `/hooks` openen of een nieuwe sessie starten. Test de hook los: `echo '{"tool_input":{"command":"git commit -m x"}}' | node qa/hook.js`.
- Faalt een GitHub Action op een externe pakketbron (bijv. 403 bij het installeren van een browser), start de mislukte job dan één keer opnieuw.

## Uitbreiden
Kies de lichtste vorm die het probleem voortaan vangt:
1. **Controle** in een blok van `qa.config.json`: `{ "naam", "cmd" }`, eventueel `overslaanAls`. Voorkeur: dan draait het vanzelf.
2. **Regel** bij `regels`: paden die een blok of een `let_op` opleveren voor `auto` en de hook.
3. **Hulpmiddel** in `qa/hulp/` als het herbruikbaar is: in Node of Python, nooit alleen bash (moet ook op Windows werken). Algemeen bruikbaar? Dan in `hans-kit/qa/hulp/`.
4. **Les** in `qa/LESSEN.md`: probleem → oorzaak → oplossing → waar → borging. Geldt hij voor meer apps, zet hem dan ook in `hans-kit/LESSEN.md`.
5. **Het QA-Center zelf** verbeteren: in `hans-kit/qa/`, versie in `qa/qa.js` ophogen, `node test/qa-naar-app.test.js`, en per app opnieuw kopiëren.

Schrijf meldingen in documentatie op basis van wat de gebruiker in zijn versie van de app echt ziet: zoek de tekst op in de code van die versie.

## Privacy
Repositories zijn vaak openbaar. In controles, testgegevens en schermafdrukken alleen verzonnen namen; nooit codes, echte namen of sleutels.
