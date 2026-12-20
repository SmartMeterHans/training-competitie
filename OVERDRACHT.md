# Overdracht

Stand van zaken en openstaande punten. Opzet, spelregels en werkwijze staan in `CLAUDE.md`; de tests in `tests/README.md`. Een nieuwe sessie leest eerst dit bestand.

## Wintercompetitie 2026-2027 (stand 20 december 2026)
- **App:** https://sandurgolf.github.io/winter/?c=c17cf21 (competitie "Wintercompetitie", id `c17cf21`). De invoercode heeft Hans; nooit in de repo of in een chat.
- **Indeling:** 10 teams in twee poules op sterkte (gemiddelde handicap van de beste 6 spelers):
  - Poule A: Heren 1, Heren 2, Heren 3, Heren 4, Dames 1 (zondagteams).
  - Poule B: Heren 50+ S.2, Heren 65+ S.1, Heren 65+ S.2, Heren 65+ S.3, Dames S.1 (vrijdag- en donderdagteams).
  - 5 rondes, 20 poulewedstrijden; per ronde is in elke poule één team vrij. Daarna één finaledag met per poule grote finale en troostfinale (4 wedstrijden).
- **Afspraken met de captains:**
  - Teams plannen zelf datum en teetimes, in overleg met de tegenstander.
  - Speelvorm per wedstrijd: greensome (standaard) of fourball; zonder overeenstemming geldt greensome.
  - Wijzigingen in de opstelling vóór **23 december 2026**; geen reactie = het voorstel geldt.
  - Finale: **13 maart 2027** (vaste datum); poulewedstrijden vóór eind februari.
  - Vrije teams mogen vriendschappelijk tegen elkaar spelen; dat telt niet mee en komt niet in de app.
- **Verstuurd aan de captains (Hans, 17-18 december):** wedstrijdoverzicht (PDF) plus een Excel per team met het opstellingsvoorstel; daarna een aanvulling met contactgegevens van de captains en de speelvorm. De bestanden bevatten namen en staan bij Hans, niet in de repo.
- **Namen:** zes dubbele verkorte namen zijn op 17 december in de database uniek gemaakt (op aanwijzing van Hans).

## Volgende stap: woensdag 23 december 2026
1. Oefencompetitie `c093f53` verwijderen (Beheer, of `tc_admin` delete), na akkoord van Hans.
2. Wijzigingen in opstellingen die captains nog doorgeven (mail of Excel, zie `tools/opstelling/README.md`): eerst een back-up van `lineups/` van `c17cf21` (staan er al, ingevuld op handicap), dan alleen de goedgekeurde wijzigingen schrijven.
3. Mail aan de captains met de echte link (https://sandurgolf.github.io/winter/?c=c17cf21) en de echte invoercode (staat in `docs/BasisData-Winter.docx` op de laptop). Concept in Gmail, versturen doet Hans.
4. Daarna gaan wijzigingen via de app.

## Openstaand
- **Oefencompetitie `c093f53` verwijderen op woensdag 23 december 2026** (oranje, `cfg.oefen`; zelfde teams, eigen oefencode). De echte competitie c17cf21 blijft daar buiten.
- **Stand 20 december:** oefenmail aan de captains verstuurd (oefenlink, oefencode, korte uitleg-pdf, film 1). selecties bijgewerkt uit een CSV van Hans (wijzigingen bij Heren 1 en Heren 65+ S.2). Opstellingen in beide competities ingevuld op handicap (laagste twee in duo 1, de 6 laagste spelen); wijzigingen lopen via Hans. Invoer- en beheercode vervangen (alleen in `docs/` op de laptop).
- **Beveiliging (20 december, live):** een captain kon via de speeldatum script laten draaien bij iedereen, ook bij de beheerder. Gerepareerd in de app (`fmtDate`) en de database (script 10, uitgevoerd na reservekopie); test `tests/e2e-beveiliging.js`. Bewust open, keuze van Hans: geen kijkcode op c17cf21 (iedereen met de link ziet verkorte namen en handicaps), één gedeelde invoercode voor alle captains, beheercode alleen op eigen apparaten. Klein: SheetJS 0.18.5 (bekende CVE's, alleen beheerimport) bijwerken bij de grote revisie.
- **Grote revisie (wens Hans 20-12-2026, na de start):** rondes en de knop Speeldag afronden in een vaste balk onderin, zodat de invoervelden in beeld blijven (zoals de andere apps). Let op: de kit (sectie 20, onderbalk) zegt "niet samen met tabbladen bovenaan"; kies dus eerst de indeling (tabbladen naar de onderbalk en rondes bovenaan vast, of een aparte rondebalk) met skill zakelijke-ui, en werk daarna handleiding en films bij.
- **AppInfo en handleiding:** noemen nog de oude link; bijwerken na akkoord van Hans.
- **Gmail-concepten:** werken (20 december); concepten komen in Hans' eigen Gmail, hij kiest zelf het Van-adres.
- **Word-handleiding en films (20 december):** handleiding (poules, speeldatum, speelvorm, beheercode) en drie films met stem staan in `docs\` en `docs\films\` op de laptop; de oude link en latere wijzigingen (scripts 9 en 10, oefencompetitie) staan er nog niet in. Hans verwijdert de vier kopieën van 20 december in de Drive-map `…\Appje\handleidingen`.
- **Installatiehandleiding (Word):** nog bijwerken voor scripts 7 t/m 10.
- **Keep-alive:** GitHub zet de wakker-workflow uit na 60 dagen zonder repo-activiteit (rond 18 februari 2027, vóór de finale van 13 maart). Rond 10 februari controleren of hij nog draait (Actions) en zo nodig aanzetten.
- **Klein (code-review 20 december):** een niet-beheerder kan via de API nog `closing` in config/main zetten (wachtscherm tot 2 minuten); de database weigert daarna de nieuwe ronde wel. Alleen oplossen als het misbruikt wordt.
- **Idee voor later:** het importvoorbeeld bij Beheer per team de herkende poule laten tonen ("Heren 1 · poule A"), zodat ontbrekende poules vóór het importeren opvallen. Aanleiding: op 17 december sloeg een import de poules niet op (vermoedelijk een oude app in de browsercache); de poules zijn daarna met SQL gezet.
- **QA-Center stap 3:** andere apps aansluiten (ritboek, reparatie-bonnen, the-dividend), elk in een eigen sessie op die repo met `node <hans-kit>/tools/qa-naar-app.js .` (zie skill `qa-center`, "Een app aansluiten"). Hook nog testen op Hans' Windows-pc (vraagt Git Bash vanwege `$CLAUDE_PROJECT_DIR`).
- **QA-Center verbeterpunten (in hans-kit):** tekst met `&& git commit` binnen aanhalingstekens telt nog als git-opdracht (alleen een overbodige herinnering). Skill `publish-github-site` bijwerken: pushen vanuit de cloud kan nu wel.

## Werken in sessies en projecten
- Per app één project in Claude Code (Wintercompetitie, hans-kit, reparatie-bonnen, ritboek). Nieuwe klus = nieuwe sessie in dat project; klaar = archiveren.
- Afsluiten met `/afronden` (skill in hans-toolbox 1.3.0, sinds 19 december): controleert GitHub, werkt dit bestand bij en zegt of de sessie gearchiveerd kan worden. Werkt zodra Hans de zip van 1.3.0 in claude.ai heeft geüpload (en op de laptop `/plugin marketplace update hans-kit`).
- Alles wat een volgende sessie moet weten, staat in `CLAUDE.md` (vast) en dit bestand (stand van zaken). Werk dit bestand bij aan het eind van een klus, vóór het archiveren.
- Bestanden met namen of contactgegevens (Excel, PDF, mails, back-ups) staan nooit in de repo; Hans bewaart ze.

## Achtergrond
- **Live:** GitHub Pages vanuit `main`. Sinds 16-19 december live: datum per wedstrijd, poules binnen één competitie (met kolom Poule bij de import), speelvorm per wedstrijd. Sinds 20 december: nieuwe competitieronde en Export terugzetten alleen met de beheercode.
- **Database (Supabase):** scripts 1, 3 t/m 8 uitgevoerd (script 6 sinds 15 december, 7 en 8 sinds 20 december 2026). Reservekopie: elke nacht automatisch in `tc_private.backups` (zie `CLAUDE.md`); de eerste is gemaakt op 20 december. Op 16 december leeggemaakt voor de wintercompetitie (back-up bij Hans); op 17 december de oude competities Zondag en Vrijdag verwijderd (back-up bij Hans). Claude kan via de Supabase-koppeling lezen en, na akkoord en back-up, wijzigen (zie `CLAUDE.md` en les 15 in `qa/LESSEN.md`).
- **Tests:** draaien bij elke push en pull request via GitHub Actions (`.github/workflows/tests.yml`). Faalt de stap die de browser installeert op een pakketbron (403), dan de mislukte job één keer opnieuw starten.
- **Clubregels naast het reglement (wedstrijdcommissie):** bonuspunt bij een gelijk aantal holes 0,5 elk; "onderling" bij 3 of meer gelijke teams telt alleen tegen de gelijk staande teams.
- **QA-Center:** blokken in `qa.config.json`, `node qa/qa.js snel|auto|volledig|publiceren|handleiding`; skill en hook uit de plugin hans-toolbox; in `qa/` alleen een scriptkopie voor de GitHub Action.
- **Oude claude.ai-versie:** de artifacts "Training Competitie" en "Handleiding Training Competitie-app" (oktober) zijn op 19 december verwijderd; back-up bij Hans.

## Handleidingen bijwerken
Stand 20 december: de handleiding, AppInfo en drie films met Nederlandse stem staan in `C:\Users\KardolH\Apps\golf-competitie\docs\` (films met draaiboeken in `docs\films\`), buiten git.
1. Bestanden lezen via de gekoppelde laptop (map `docs\`); uploaden is niet nodig.
2. `bash tests/setup-db.sh && node tests/handleiding-schermen.js` maakt alle schermafdrukken opnieuw (Wintercompetitie-opzet met poules, Nederlandse datums).
3. Word: een kopie van `qa/handleiding/bijwerken-2026-12b.py` aanpassen en draaien; controleren als pdf.
4. Films: draaiboeken in `docs\films\`; de stem (edge-tts) werkt alleen op de laptop zelf: `node C:\Users\KardolH\Apps\_kit\tools\docs\film.js <draaiboek>.json` (Remote Control).

## Publiceren
1. Werk op een branch, nooit direct op `main`.
2. Na de wijziging en vóór de commit: `/simplify`. Vóór de merge: `node qa/qa.js auto` en `/code-review` (zie QA-Center in `CLAUDE.md`).
3. Wacht tot de GitHub Action **Tests** groen is.
4. Een databasewijziging: eerst het nieuwe script in de Supabase SQL Editor uitvoeren.
5. Alleen fast-forward naar `main`, na akkoord van Hans; merge en push in aparte opdrachten.
6. Controleer de live versie: `node qa/qa.js publiceren`. Les geleerd? In `qa/LESSEN.md`.
