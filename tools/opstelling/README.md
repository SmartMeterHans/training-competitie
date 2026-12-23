# Opstellingen via Excel

Captains krijgen per team een Excel met een opstellingsvoorstel, passen dat aan en sturen het terug. De organisator laat het inlezen en invoeren. Alleen voor competities met de opstellingsregel `vrij` (duo 1, 2 of 3 per speler).

Deze scripts bevatten geen namen. De invoer- en uitvoerbestanden wel: zet ze nooit in de repository (gebruik de kladmap van de sessie).

## 1. Excel per team maken
1. Haal de documenten van de competitie op (Supabase-koppeling, alleen lezen):
   `select jsonb_object_agg(path, data) from tc_private.cdocs where comp_id = '<id>' and (path = 'config/main' or path like 'rosters/%' or path like 'lineups/%');`
   Sla het resultaat op als `docs.json`.
2. `node tools/opstelling/plan.js docs.json <id> <map> [titel]` maakt `plan.json`, `rosters.json` en `opstellingen.json`. Het speelschema komt uit de app zelf, dus de wedstrijdnummers kloppen.
3. `python3 tools/opstelling/maak_excel.py <map>/plan.json <map>/rosters.json <map>/uit [<map>/opstellingen.json]` maakt per team `Opstelling <team>.xlsx`:
   - een kolom per ronde met de tegenstander, vrije rondes grijs en vast;
   - alleen de gele cellen zijn te wijzigen (keuzelijst 1, 2, 3), met een controle per ronde en een vak voor opmerkingen;
   - een verborgen blad `_app` met competitie, teamnummer en speler-id's, zodat het inlezen niet van namen afhangt.
   - met `opstellingen.json` staat de opstelling uit de app erin, anders een voorstel op handicap.
4. Controleer met de xlsx-skill (`recalc.py`: 0 fouten).
5. Wedstrijdoverzicht: `python3 tools/opstelling/maak_overzicht.py <map> <map>/Wedstrijdoverzicht.docx ["13 maart 2027"]` (python-docx), daarna `soffice --headless --convert-to pdf`. Speelschema, uitleg en de opstelling per team uit de app. Met `captains.json` in `<map>` (team, captain, speeldag, email, telefoon) komen de contactgegevens erin; dat bestand nooit in de repository zetten.

## 2. Teruggestuurde bestanden inlezen
`VAN=<map>/opstellingen.json UIT=<map>/lineups.json python3 tools/opstelling/lees_excel.py <bestanden.xlsx>`
- `VAN` is de `opstellingen.json` van het moment dat de Excels zijn gemaakt (bewaar die). Alleen rondes die de captain in de Excel wijzigde komen mee, zodat een latere wijziging in de app niet wordt teruggedraaid.
- Verslag per team en ronde: OK of NIET GOED (met de aantallen per duo), en de opmerkingen van de captain.
- Alleen rondes met precies 2 spelers in elk duo komen in `lineups.json` en `lineups.sql`.

## 3. Invoeren (pas na akkoord van de organisator)
1. Back-up van de bestaande opstellingen: `select path, data from tc_private.cdocs where comp_id = '<id>' and path like 'lineups/%';`
2. Meld opstellingen die een captain intussen zelf in de app heeft gezet en die overschreven zouden worden.
3. Voer `lineups.sql` uit (één transactie; verhoogt het versienummer zodat open apparaten het ophalen).
4. Controleer in de database en in de app (Opstelling, controle per team en ronde).

Proef zonder echte gegevens: maak een `docs.json` met verzonnen teams en spelers en doorloop stap 1 en 2.
