# Overdracht

Stand van zaken en openstaande punten. Opzet, spelregels en werkwijze staan in `CLAUDE.md`; de tests in `tests/README.md`. Een nieuwe sessie leest eerst dit bestand.

## Wintercompetitie 2026-2027 (stand 23 december 2026)
- **App:** https://sandurgolf.github.io/winter/?c=c17cf21 (competitie "Wintercompetitie", id `c17cf21`). De invoercode heeft Hans; nooit in de repo of in een chat.
- **Indeling (sinds 23 december, 17:12):** 8 teams in twee poules op sterkte; Dames 1 en Heren 65+ S.1 hebben zich teruggetrokken.
  - Poule A: Heren 1, Heren 2, Heren 3, Heren 4.
  - Poule B: Heren 50+ S.2, Heren 65+ S.2, Heren 65+ S.3, Dames S.1.
  - 3 rondes, 12 poulewedstrijden, niemand vrij. Daarna één finaledag met per poule grote finale en troostfinale (4 wedstrijden).
  - Doorgevoerd met SQL (versie 11, 32 opstellingen); de versie met 10 teams staat als versie 10 in `tc_private.backups`.
  - Het wedstrijdoverzicht en de Excels van 17-18 december en de mail van 23 december over de poulekeuze zijn daarmee vervallen; de captains moeten het nieuwe schema nog krijgen.
- **Afspraken met de captains:**
  - Teams plannen zelf datum en teetimes, in overleg met de tegenstander.
  - Speelvorm per wedstrijd: greensome (standaard) of fourball; zonder overeenstemming geldt greensome.
  - Wijzigingen in de opstelling vóór **23 december 2026**; geen reactie = het voorstel geldt.
  - Finale: **13 maart 2027** (vaste datum); poulewedstrijden vóór eind februari.
  - Vrije teams mogen vriendschappelijk tegen elkaar spelen; dat telt niet mee en komt niet in de app.
- **Verstuurd aan de captains (Hans, 17-18 december):** wedstrijdoverzicht (PDF) plus een Excel per team met het opstellingsvoorstel; daarna een aanvulling met contactgegevens van de captains en de speelvorm. De bestanden bevatten namen en staan bij Hans, niet in de repo.
- **Namen:** zes dubbele verkorte namen zijn op 17 december in de database uniek gemaakt (op aanwijzing van Hans).

## Volgende stap: woensdag 23 december 2026
Stand 23 december, 's ochtends (in de database nagekeken): stap 1 is gedaan, de rest nog niet. `c17cf21` was schoon (0 uitslagen); de indeling is 's middags gewijzigd, zie hierboven. `c093f53` bestaat nog, er is op 22 december nog in geoefend; de nachtelijke reservekopie van 23 december bevat de laatste versie.
1. **Gedaan:** invoercontrole live (script 11 in de database na een reservekopie, app op `main`; PR #6 en #7). De database weigert nu scripts, HTML, formules en onbekende velden bij spelers; de app zet een geweigerde waarde terug.
2. Wijzigingen in opstellingen die captains nog doorgeven (mail of Excel, zie `tools/opstelling/README.md`): eerst een back-up van `lineups/` van `c17cf21` (staan er al, ingevuld op handicap), dan alleen de goedgekeurde wijzigingen schrijven.
3. Oefencompetitie `c093f53` (oranje, `cfg.oefen`) verwijderen via Beheer of `tc_admin` delete, alleen na akkoord van Hans. De echte competitie `c17cf21` blijft daar buiten.
4. Mail aan de captains met de echte link (https://sandurgolf.github.io/winter/?c=c17cf21) en de echte invoercode (staat in `docs/BasisData-Winter.docx` op de laptop). Op 23 december is geen concept in Gmail gevonden. Claude zet het concept klaar, versturen doet Hans.
5. Daarna gaan wijzigingen via de app.

## Openstaand
- **Draaiboek volgende competitie (23 december):** `tools/seizoen/` met stappen, tijdlijn, mailteksten, formaten en scripts (oefencompetitie, opstellingen, teams eruit). Word-versie voor Hans: `docs/Draaiboek wintercompetitie.docx` op de laptop, gemaakt met `word.sh`. Na de finale bijwerken met wat we hebben geleerd.
- **Gedaan op 20 december:** oefenmail aan de captains verstuurd (oefenlink, oefencode, korte uitleg-pdf, film 1). Selecties bijgewerkt uit een CSV van Hans (wijzigingen bij Heren 1 en Heren 65+ S.2). Opstellingen in beide competities ingevuld op handicap (laagste twee in duo 1, de 6 laagste spelen); wijzigingen lopen via Hans. Invoer- en beheercode vervangen (alleen in `docs/` op de laptop).
- **Beveiliging (20 december, live):** een captain kon via de speeldatum script laten draaien bij iedereen, ook bij de beheerder. Gerepareerd in de app (`fmtDate`) en de database (script 10, uitgevoerd na reservekopie); test `tests/e2e-beveiliging.js`. Bewust open, keuze van Hans: geen kijkcode op c17cf21 (iedereen met de link ziet verkorte namen en handicaps), één gedeelde invoercode voor alle captains, beheercode alleen op eigen apparaten. SheetJS 0.18.5 vervangen door 0.20.3 uit `vendor/` met integrity (21 december).
- **Grote revisie (wens Hans 20-12-2026, na de start):** rondes en de knop Speeldag afronden in een vaste balk onderin, zodat de invoervelden in beeld blijven (zoals de andere apps). Let op: de kit (sectie 20, onderbalk) zegt "niet samen met tabbladen bovenaan"; kies dus eerst de indeling (tabbladen naar de onderbalk en rondes bovenaan vast, of een aparte rondebalk) met skill zakelijke-ui, en werk daarna handleiding en films bij.
- **Gmail-concepten:** werken (20 december); concepten komen in Hans' eigen Gmail, hij kiest zelf het Van-adres.
- **Word-handleiding en films (20 december):** handleiding (poules, speeldatum, speelvorm, beheercode) en drie films met stem staan in `docs\` en `docs\films\` op de laptop; de handleiding en AppInfo noemen nog de oude link en de latere wijzigingen (scripts 9 en 10, oefencompetitie) staan er nog niet in; bijwerken na akkoord van Hans. Hans verwijdert de vier kopieën van 20 december in de Drive-map `…\Appje\handleidingen`.
- **Installatiehandleiding (Word):** nog bijwerken voor scripts 7 t/m 11.
- **Keep-alive:** GitHub zet de wakker-workflow uit na 60 dagen zonder repo-activiteit (rond 18 februari 2027, vóór de finale van 13 maart). Rond 10 februari controleren of hij nog draait (Actions) en zo nodig aanzetten.
- **Twee knoppen in Beheer (keuze Hans 23 december, bouwen na de start in januari):** "Team terugtrekken" en "Oefencompetitie maken". Geen aparte beheerpagina: stappen en mails blijven in het draaiboek. Uitgangspunt is de geteste logica in `tools/seizoen/maak-sql.js` en `tests/seizoen.js`; eerst de rechten per rol vastleggen in `qa.config.json`.
- **Klein (code-review 20 december):** een niet-beheerder kan via de API nog `closing` in config/main zetten (wachtscherm tot 2 minuten); de database weigert daarna de nieuwe ronde wel. Alleen oplossen als het misbruikt wordt.
- **Idee voor later:** het importvoorbeeld bij Beheer per team de herkende poule laten tonen ("Heren 1 · poule A"), zodat ontbrekende poules vóór het importeren opvallen. Aanleiding: op 17 december sloeg een import de poules niet op (vermoedelijk een oude app in de browsercache); de poules zijn daarna met SQL gezet.
- **QA-Center:** deze app is sinds 23 december aangesloten op 1.6.0 met de invoertest (PR #4 t/m #7, live). Werk aan het QA-Center zelf en aan andere apps hoort in het project Standaarden.
- **Branches op GitHub:** al het werk staat op `main`. De oude `claude/*`-branches mogen weg na akkoord van Hans (`claude/project-thread-lb7dmy` is een eerdere, vervangen versie van de aansluiting op QA-Center 1.5.0).

## Werken in sessies en projecten
- Per app één project in Claude Code (Wintercompetitie, hans-kit, reparatie-bonnen, ritboek). Nieuwe klus = nieuwe sessie in dat project; klaar = archiveren.
- Afsluiten met `/afronden` (skill in hans-toolbox): controleert GitHub, werkt dit bestand bij en zegt of de sessie gearchiveerd kan worden.
- Alles wat een volgende sessie moet weten, staat in `CLAUDE.md` (vast) en dit bestand (stand van zaken). Werk dit bestand bij aan het eind van een klus, vóór het archiveren.
- Bestanden met namen of contactgegevens (Excel, PDF, mails, back-ups) staan nooit in de repo; Hans bewaart ze.

## Achtergrond
- **Live:** GitHub Pages vanuit `main`. Sinds 16-19 december live: datum per wedstrijd, poules binnen één competitie (met kolom Poule bij de import), speelvorm per wedstrijd. Sinds 20 december: nieuwe competitieronde en Export terugzetten alleen met de beheercode.
- **Database (Supabase):** scripts 1, 3 t/m 12 uitgevoerd (12 en de herziene 11 op 24 december; script 6 sinds 15 december, 7 t/m 10 sinds 20 december, 11 sinds 23 december 2026). Reservekopie: elke nacht automatisch in `tc_private.backups` (zie `CLAUDE.md`); de eerste is gemaakt op 20 december. Op 16 december leeggemaakt voor de wintercompetitie (back-up bij Hans); op 17 december de oude competities Zondag en Vrijdag verwijderd (back-up bij Hans). Claude kan via de Supabase-koppeling lezen en, na akkoord en back-up, wijzigen (zie `CLAUDE.md` en les 15 in `qa/LESSEN.md`).
- **Wijzigingenlog (script 12, live sinds 24 december):** elke opslag in een echte competitie staat met tijdstip, oude en nieuwe waarde in `tc_private.changes`. Bewust niet in de app (keuze Hans 23 december). Claude stuurt Hans elke dag om 00:00 een melding als er iets is bijgekomen; het leesscript en het logboek staan in de projectbestanden, niet in de repo (namen). Na de finale vragen of het log weg mag (opdracht in de kop van script 12).
- **Sudden death (24 december):** script 11 weigerde de hoofdletters L en R van de app; aangepast in de database en getest in `tests/e2e-poules.js` (les 24).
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
2. Na de wijziging en vóór de commit: `/simplify`. Vóór de merge: `node qa/qa.js naar-main`, `/code-review` en `/security-review` (zie QA-Center in `CLAUDE.md`).
3. Wacht tot de GitHub Action **Tests** groen is.
4. Een databasewijziging: eerst het nieuwe script in de Supabase SQL Editor uitvoeren.
5. Alleen fast-forward naar `main`, na akkoord van Hans; merge en push in aparte opdrachten.
6. Controleer de live versie: `node qa/qa.js publiceren`. Kan een cloudsessie sandurgolf.github.io niet bereiken, kijk dan of de Actions-run "pages build and deployment" voor die commit is geslaagd. Les geleerd? In `qa/LESSEN.md`.
