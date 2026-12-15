---
name: qa-center
description: QA-Center van Hans' apps - bepaalt welke controles, tests en review-skills op welk moment draaien (node qa/qa.js snel, auto, volledig, publiceren, handleiding) en hoe je lessen vastlegt. Gebruik deze skill bij elke codewijziging in een app met een qa/-map of qa.config.json - vóór een commit, vóór een merge of push naar main, na publiceren, bij een database-script, bij werk aan handleidingen of schermafdrukken - en ook als Hans vraagt om te testen, te controleren, te reviewen, iets "naar main" te zetten, een QA-stap toe te voegen of een les vast te leggen, ook als hij het woord QA niet noemt.
---

# QA-Center

Het QA-Center bundelt alles wat resultaten controleert en tests uitvoert. Het doel: op het juiste moment precies de
controles die ertoe doen, niet alles altijd. Elke ronde werk levert zo ook lessen op die het centrum beter maken.

De definitie staat in `qa.config.json` (blokken, controles, regels) en de uitleg in `qa/README.md`. Lees die als je
twijfelt; deze skill zegt vooral *wanneer* je wat doet en *waarom*.

## Momenten

| Moment | Doe dit | Waarom |
|---|---|---|
| Na een codewijziging, vóór de commit | `/simplify` op de wijziging | Dubbele code en dode code vallen het goedkoopst nu op, niet na de merge. |
| Bij de commit | Niets extra: de hook draait `node qa/qa.js snel` | Snelle controles (seconden) bij elke commit; faalt er iets, los het op vóór je verder gaat. |
| Vóór een merge naar main | `node qa/qa.js auto` op de branch, dan `/code-review` (medium; high bij database of telling) | `auto` kiest de blokken op grond van wat er gewijzigd is: tekst alleen → `snel`; app-code, database of tests → ook `volledig`. De review zoekt fouten die tests missen. |
| Database-script in `supabase/` | Hans voert het eerst uit in de SQL Editor, daarna direct de app naar main | Omgekeerd ligt de app plat (les 2 in `qa/LESSEN.md`). |
| Naar main | Alleen met akkoord van Hans, fast-forward. Skill `anthropic-skills:publish-github-site` | Publiceren is zichtbaar voor de hele club. |
| Direct na de push naar main | `node qa/qa.js publiceren` | Controleert byte voor byte dat de live site gelijk is aan main. |
| Schermen of functies gewijzigd | `node qa/qa.js handleiding`, dan de handleidingen bijwerken met skill `anthropic-skills:docx` en `qa/hulp/docxhulp.py` | De handleiding moet kloppen met wat gebruikers zien. |
| Na afloop van een blok werk | Nieuwe les? Zet hem in `qa/LESSEN.md` en voeg liefst meteen een controle of regel toe | Claude onthoudt niets tussen sessies: alleen wat in bestanden staat, wordt hergebruikt. |

De hook (`qa/hook.js`) herinnert aan de meeste van deze momenten, maar blokkeert niets (tenzij `"blokkeren": true` in
`qa.config.json`). Volg de momenten dus ook zonder herinnering, en meld Hans kort welk blok of welke skill je hebt
gedraaid en wat eruit kwam.

## Bij een mislukking
- Werkt de hook niet na een wijziging in `.claude/settings.json`? Claude Code leest die bij de start: laat Hans `/hooks` openen of een nieuwe sessie starten. Test de hook los met `echo '{"tool_input":{"command":"git commit -m x"}}' | node qa/hook.js`.
- Lees de laatste regels die de runner toont, of draai het blok zonder `--stil`. Repareer de oorzaak; schakel nooit een test uit om groen te krijgen.
- Faalt de GitHub Action op het installeren van de browser met een 403 van een pakketbron, dan ligt het aan GitHub: start de mislukte job één keer opnieuw.
- De testdatabase verdwijnt bij een nieuwe cloudcontainer; de controle "Testdatabase" start hem zelf opnieuw.

## Uitbreiden
Het QA-Center groeit mee. Kies de lichtste vorm die het probleem voortaan vangt:
1. **Controle** in een blok van `qa.config.json`: `{ "naam", "cmd" }`, eventueel `overslaanAls`. Voorkeur, want dan draait het vanzelf.
2. **Regel** bij `regels`: paden die een blok of een `let_op` opleveren voor `auto` en de hook.
3. **Hulpmiddel** in `qa/hulp/` als iets herbruikbaar is (in Node of Python, nooit alleen bash: het moet ook op Windows werken).
4. **Les** in `qa/LESSEN.md`: probleem → oorzaak → oplossing → waar → borging. Markeer met *kit* wat ook voor andere apps geldt; dat gaat naar `hans-kit/LESSEN.md`.

Schrijf meldingen in documentatie altijd op basis van wat de gebruiker in zijn versie van de app echt ziet; zoek de tekst op in de code (les 1).

## Privacy
De repositories zijn vaak openbaar. In controles, testgegevens en schermafdrukken alleen verzonnen namen; nooit codes, echte spelersnamen of sleutels.
