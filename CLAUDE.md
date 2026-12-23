# Wintercompetities-app (Golfparc Sandur)

Web-app om onderlinge teamcompetities van de golfclub bij te houden: opstellingen, uitslagen per duo, poulestand, finales en startlijst. Greensome over 9 holes, 3 duo's per wedstrijd. Eigenaar en organisator: Hans (communicatie in het Nederlands, je-vorm; de club tutoyeert).

## Architectuur
- **Website:** GitHub Pages vanuit `main` / root. Live: https://sandurgolf.github.io/winter/ (per competitie `?c=<id>`). Repository `sandurgolf/winter` (organisatie sandurgolf, eigenaar Hans; tot 20 december 2026 `SmartMeterHans/training-competitie`, verhuisd voor een neutrale link; de oude Pages-link werkt niet meer).
- **App-icoon:** sneeuwman met golfclub, `icons/icoon.svg` met PNG's (32, 180, 192, 512) en `manifest.webmanifest` (naam op het beginscherm "Wintergolf"). Geen `start_url` in het manifest, zodat het icoon de link met `?c=` opent.
- **`index.html`:** de hele app (HTML, CSS en vanilla JS in één bestand, geen build). Excel-import laadt SheetJS 0.20.3 (officieel van cdn.sheetjs.com, Apache-2.0) uit `vendor/`, met integrity, alleen bij gebruik; geen externe scripts (bewaakt door het QA-blok `beveiliging`). Huisstijl uit `kit/ui.css` (lettertype IBM Plex Sans uit `kit/fonts/`, niets van Google).
- **`config.js`:** Supabase-URL en publishable key. Die zijn openbaar bedoeld. **Niet overschrijven of committen met placeholders**, anders ligt de app plat.
- **Database:** Supabase-project `training-competitie` (Frankfurt), gratis abonnement. Alle data staat in schema `tc_private` (RLS aan, geen policies, niet via de API bereikbaar). De app praat alleen met SECURITY DEFINER-functies:
  - `tc_list(p_code)`: competities, plus `admin` en `adminSet`
  - `tc_state(p_comp, p_code, p_since)`: alle docs van een competitie, `canEdit` en `admin`; polling elke 3 seconden met versienummer
  - `tc_put(p_comp, p_code, p_path, p_data, p_round)` (via `putDoc` in de app) en `tc_import(p_comp, p_code, p_docs)`. `p_round` is de competitieronde van de invoer; uitslagen en opstellingen uit een andere ronde geven `verouderd`, zonder `p_round` (oude app) `app_verouderd` (script 6).
  - `tc_admin(p_code, action, args)`: whoami, create, codes, delete
  - Reservekopie (script 8): elke nacht 03:00 UTC via pg_cron `tc_private.make_backups()` in `tc_private.backups` (alleen bij een nieuwe versie, 365 dagen bewaard), terugzetten met `tc_private.restore_backup(id)`.
  - Fouten komen terug als JSON `{error: ...}`: `toegang_geweigerd`, `onbekende_competitie`, `ongeldige_gegevens`, `invoercode_te_kort` enzovoort.
- **Codes:** per competitie een invoercode (minstens 8 tekens) en een optionele kijkcode (minstens 6). Daarnaast één beheercode (minstens 10). Alles bcrypt via pgcrypto. Foute pogingen worden gelogd en afgeremd met pg_sleep. Beheercode zetten: `select tc_private.set_admin_code('…');` in de SQL Editor.
- **Document-paden (`valid_doc`):**
  - `config/main`
  - `rosters/t1..t10`
  - `lineups/t{1..10}r{1..12}`
  - `results/m{1..60}d{1..3}` en `results/m{n}sd`
  - `archive/r{1..99}`
  - maximaal 64 KB per document
- **SQL:** `supabase/1_database.sql`, dan `3_meerdere_competities.sql`, dan `4_archief.sql`, dan `5_ronde_bewaken.sql`, dan `6_ronde_uitslagen.sql` (opnieuw uitvoeren als 3 of 5 opnieuw is uitgevoerd), dan `7_ronde_beheercode.sql` (opnieuw na 3, 5 of 6), dan `8_reservekopie.sql`, dan `9_instellingen_beheercode.sql` (opnieuw na 3, 5, 6 of 7), dan `10_invoer_controleren.sql` (opnieuw na 9; captain-velden alleen met geldige waarde), dan `11_invoer_inhoud.sql` (opnieuw na 3 of 4; inhoud van elk document: nooit scripts, HTML of formules, geen onbekende velden bij spelers, uitslagen 0 t/m 9, opstelling A/B/C/X, grenzen aan namen en handicap; beschreven in `invoer.json`, getest door de QA-invoertest). Script `12_wijzigingen.sql` (na 3) houdt elke wijziging in een echte competitie bij in `tc_private.changes` (niet bij `oefen`; niet in de app; na afloop weggooien, zie de kop van het script; getest door `tests/wijzigingen.js`). Script 2 bestond alleen voor de eerste installatie en bevatte namen; het staat bewust niet in de repo.
- **Keep-alive:** `.github/workflows/supabase-wakker.yml` roept elke 3 dagen `tc_list` aan. Supabase Free pauzeert na 7 dagen zonder gebruik; dat is op 29 november 2026 gebeurd. GitHub schakelt geplande workflows uit na 60 dagen zonder repo-activiteit.

## Spelregels in de app
- **Rondsysteem** (`buildPlan`): team 1 staat vast, de rest roteert. Bij een oneven aantal teams is per ronde één team vrij. Het schema voor 4 teams moet identiek blijven (m1 1-4, m2 2-3, m3 1-3, m4 2-4, m5 1-2, m6 3-4, m7 troostfinale, m8 grote finale), want bestaande uitslagen hangen aan de wedstrijdnummers.
- **Poules** (`teams[i].poule` = A t/m D, leeg = geen poules; `buildPlan(N,finals,pl)`, `pouleGroups`): per poule iedereen tegen iedereen, de rondes van de poules lopen gelijk op, daarna één finaleronde met de finales per poule ("Grote finale A"). Stand, loting en eindrangschikking per poule (`standings(p)`, `standPoule`). Zonder poules blijft het schema ongewijzigd. Poule kiezen in Instellingen, alleen zonder uitslagen (maakt het speelschema opnieuw).
- **Finales:** `beide` (vanaf 4 teams, per poule), `groot` of `geen`. Teams toevoegen of verwijderen kan alleen zonder uitslagen; de finale-instelling wijzigen alleen zonder finale-uitslagen.
- **Telling** (NGF Competitiereglement 2026, art. 7.12, in duopunten; functie `tot`): per duo winst 1, gelijk 0,5, verlies 0. Een lege kant telt als 0. Zijn alle 3 duo's binnen, dan krijgt het team met de meeste gewonnen holes 1 bonuspunt (gelijk aantal holes: 0,5 elk; dat laatste is een clubregel op verzoek van de wedstrijdcommissie, het reglement zegt er niets over). Wedstrijdpunten: wedstrijd gewonnen 2, gelijk 1, verloren 0.
- **Rangorde** (art. 7.13; functie `rankTeams`): wedstrijdpunten, punten, onderlinge uitslag, totaal gewonnen holes, saldo holes, gewonnen holes onderling, saldo onderling, lot (`cfg.playoff`, 1 = hoogste; leeg = nog niet beslist). "Onderling" telt alleen tegen teams die op alle voorgaande criteria gelijk staan (clubregel op verzoek van de wedstrijdcommissie).
- **Onbesliste gelijke stand:** finale-teams en eindrangschikking blijven "nog niet bekend" (`seedTeam`). Gelijk in een finale: sudden-death (art. 7.14, `results/m{n}sd`).
- **Opstellingsregels:**
  - `vrij`: per speler duo 1, 2 of 3 (opgeslagen als A, B, C); de volgorde is de letter.
  - `laag2`: letters A, B, C; het duonummer volgt uit de gezamenlijke handicap; de twee laagste handicaps mogen niet in duo 3.
  - `auto`: 1+2, 3+4, 5+6 op handicap.
- **Speeldagen** (`cfg.sessions[i]`: `{label, date, start, end}`): starten vult de datum in. Een afgeronde speeldag (`end`) is vergrendeld. Heropenen kan.
- **Datum per wedstrijd** (`cfg.sched[m-1].date`, met `dateAt` = moment van eerste invoer; functie `wedDatum`): de teams plannen zelf. Zonder eigen datum geldt de datum van de wedstrijd in dezelfde ronde die als eerste een datum kreeg, anders de speeldagdatum. Invoeren in de wedstrijdkaart (Uitslagen) en in het speelschema (Instellingen); de startlijst groepeert per datum.
- **Speelvorm per wedstrijd** (`cfg.sched[m-1].vorm`: `greensome` standaard, of `fourball` = beste bal met eigen bal; `vormVan`, `vormVeld`): keuze van de captains (zonder overeenstemming geldt greensome), naast de speeldatum. Alleen een label (kaart, startlijst, speelschema); de telling is gelijk.
- **Nieuwe competitieronde:** vergrendelt eerst alle apparaten (`cfg.closing`, wachtscherm, vervalt na 2 minuten), wacht 5 seconden na de laatste vergrendeling, haalt de verse stand op en archiveert dan stand en uitslagen in `archive/r<n>`. Wist uitslagen en opstellingen en verhoogt `cfg.round`. Alleen met de beheercode (app en database, script 7; ook `tc_import`/Export terugzetten). `tc_put` weigert een config met een lagere ronde (`verouderd`, script 5) en uitslagen of opstellingen uit een andere ronde of van een oude app (script 6).

- **Rechten** (script 9, 20-12-2026): met de invoercode (captains) alleen uitslagen, opstellingen, speeldatum en speelvorm per wedstrijd en speeldag starten/afronden/heropenen. Naam, baan, teams, poules, speeldagen, tee times, loting en spelers alleen met de beheercode (app: velden uit; database: `tc_private.captain_cfg` neemt uit een config van een captain alleen die velden over, `rosters/` geeft `alleen_beheer`). Aanleiding: een captain hernoemde de oefencompetitie.

- **Oefencompetitie** (`cfg.oefen: true`, alleen via SQL of import): oranje kopbalk en achtergrond (`body.oefen`) en een waarschuwingsbalk in `banner()`. Zo kunnen captains oefenen zonder de echte competitie te vervuilen; daarna de oefencompetitie verwijderen.

## Privacy (hard)
- In de database staan alleen verkorte namen ("Rob H.", bij dubbelen "Jan Ko."). Volledige namen uit plakken of Excel-import worden alleen in de browser omgezet (`anonNames`, `parseTeams`).
- De repository is **openbaar** (vereist voor gratis Pages). Alles wat captains invoeren is onbetrouwbaar: in HTML altijd via `esc()` of een strikte opmaak (zoals `fmtDate`), getest in `tests/e2e-beveiliging.js`. Daarom nooit spelersnamen, codes, Excel-bestanden, exports of de secret key of het database-wachtwoord committen.

## Werkwijze
- AppInfo (regel van Hans 18-12-2026): AppInfo-<AppNaam>.docx en appinfo.json staan in docs/ van deze app (niet in git: docs/ staat in .gitignore omdat de repo openbaar is, besluit Hans 18-12-2026). docs/ is de vaste map voor alles voor gebruikers en beheerders (AppInfo, handleidingen, instructies, films); ontbreekt hij, maak hem aan. Bijwerken alleen aan het eind, als alle wijzigingen zijn doorgevoerd en getest, en pas na een ja op de vraag "AppInfo bijwerken?". Vraag dat op kritieke momenten: vóór live zetten/publiceren, en bij wijziging van opslag/reservekopie, gebruikers, apparaten, toegang, persoonsgegevens, koppelingen of import/export. Werkwijze: skill handleiding-en-film, kopje AppInfo.
- Testen via het QA-Center (zie hieronder): `node qa/qa.js snel` bij elke commit, `node qa/qa.js naar-main` vóór een merge naar `main` (draait bij logica-, UI- of databasewijzigingen ook de e2e-tests). Herbruikbare testhulpen: `tests/lib.js` en `tests/browser.js`.
- Een databasewijziging gaat via een nieuw genummerd script in `supabase/` (bijvoorbeeld `5_….sql`), idempotent (`create or replace`, `if not exists`). Hans voert het uit in de Supabase SQL Editor, of Claude via de Supabase-koppeling als die in de sessie beschikbaar is (project-id `dzcjvyaokxclnjntorvx`). Wijzigen of verwijderen in de database alleen na expliciet akkoord van Hans en na een reservekopie (het gratis abonnement maakt er geen). Zet het script live vóórdat de app die het nodig heeft online komt.
- Na een push staat GitHub Pages binnen ongeveer een minuut live. Controleer de live versie, bijvoorbeeld door een nieuwe functienaam op te zoeken in de opgehaalde `index.html`.
- Stijl: huisstijl hans-kit v0.11 (zie de kit en zijn `README.md`). `kit/` is een ongewijzigde kopie, gemaakt met het kopieergereedschap van de kit; `node kit/controleer.js` bewaakt dat. Niet in `kit/` wijzigen: verbeteringen eerst in de kit, dan opnieuw kopiëren. App-eigen stijl (wedstrijdpanelen, stappers) staat in `<style>` in `index.html`, alleen met kleurtokens. Geen donkere modus. Alles van een competitie op één scherm, onnodige info verborgen; hergebruik van functies.
- Opstellingen via Excel (captains vullen per team een Excel in, Claude leest ze in en voert ze in na akkoord): `tools/opstelling/` met eigen `README.md`. De bestanden zelf bevatten namen en komen nooit in de repo.
- Nieuwe competitie of een team dat zich terugtrekt: volg het draaiboek `tools/seizoen/README.md` (stappen, tijdlijn, formaten, documenten; mailteksten in `mails.md`; `maak-sql.js` voor oefencompetitie, opstellingen en teams eruit, getest door `tests/seizoen.js`). Openbaar, dus zonder namen, adressen en codes. Na elke competitie bijwerken.
- Sessies: per app één project in Claude Code (hier: Wintercompetitie). Nieuwe klus = nieuwe sessie; aan het eind `OVERDRACHT.md` bijwerken, dan archiveren.
- Handleiding (Word), AppInfo en films staan buiten de repo in `C:\Users\KardolH\Apps\golf-competitie\docs\`, films met draaiboeken in `docs\films\` (besluit Hans 20-12-2026; niet op de Drive H:, daar alleen oudere versies en de installatiehandleiding). Een cloudsessie leest ze via de gekoppelde laptop; schermafdrukken met `node tests/handleiding-schermen.js`, Word met een kopie van `qa/handleiding/bijwerken-2026-12b.py`. Werk ze bij als de functionaliteit verandert (hoofdstukken: Uitslagen, Opstelling, Stand, Startlijst, Instellingen, Beheer, Nieuwe competitieronde, Bijlage techniek).

## QA-Center
Alle controles en tests in logische blokken, met vaste momenten: zie de skill `qa-center` en `qa.config.json`. **Vereist de plugin hans-toolbox** (skills en hook; bron hans-kit, installeren: README van hans-kit, kopje Toolbox). Zonder plugin geen QA-melding bij een commit. In `qa/` staat alleen een scriptkopie (`qa.js`, `hook.js`, `test.js`, `live-check.js`, `beveiliging.js`, `rechten.js`, `backend.js`, `lessen.js`, `docxhulp.py`); uitleg voor alle apps: `docs/QA-Center.md` in hans-kit voor de GitHub Action, gemaakt met `tools/qa-naar-app.js` van hans-kit; `node qa/qa.js controleer` bewaakt dat. Niet in die kopie wijzigen: verbeteringen in hans-kit, dan opnieuw kopiëren. App-eigen: `qa.config.json`, `qa/LESSEN.md`, `qa/handleiding/`. Kort:
- **Bij elke commit:** de hook van de plugin draait het blok `snel`.
- **Na een codewijziging, vóór de commit:** `/simplify`.
- **Vóór een merge naar `main`:** `node qa/qa.js naar-main`, de enige ingang (weigert zonder beveiliging, met niet-gecommitte wijzigingen of zonder fast-forward; draait `auto` en noemt de skills), dan `/code-review` (medium; high bij database of telling) en `/security-review`. `auto` draait dan ook het blok `beveiliging` (`qa/beveiliging.js` uit hans-kit, toolbox 1.4.0: geheimen, verboden bestanden, sleutel, externe scripts, workflowrechten; plus de app-eigen XSS- en Excel-import-e2e-tests; sinds toolbox 1.5.0 ook de **rechtentest per rol** (`qa.config.json` → `rechten`: wat zonder code, kijker, captain en beheerder wel en niet mogen, uitgevoerd door `tests/rechten-adapter.js` op de testdatabase) en de **achterkant** (`backend`: search_path en RLS in `supabase/`, plus de Supabase-adviseurs via de koppeling; alleen `bekendeMeldingen` mogen)) en noemt `/security-review`. Een nieuwe rol of actie: eerst in `rechten.gevallen` en de adapter, dan pas bouwen. Alleen bij de laatste stap naar main, niet bij tussentijdse commits (wens Hans 21-12-2026). Gevonden lekken eerst dichten. Bewuste keuzes van Hans staan in `qa.config.json` (`beveiliging.bewusteKeuzes`): niet zelf veranderen, wel voorleggen. De hook controleert bij merge of push naar `main` of de blokken voor die versie zijn geslaagd. Alleen een herinnering, geen blokkade.
- **Direct na de push naar `main`:** `node qa/qa.js publiceren` (live gelijk aan main), skill `publish-github-site:publish-github-site`.
- **Schermen of functies gewijzigd:** `node qa/qa.js handleiding`, skill `anthropic-skills:docx`, `qa/docxhulp.py`.
- **Na afloop:** nieuwe les in `qa/LESSEN.md`. Vanaf les 22 telt een les pas met een test die de fout opnieuw vangt: in de kolom Borging een `pad` naar die test, en de test draait in een blok (`lessen.testVanaf` in `qa.config.json`; `naar-main` weigert anders).

Overige vaste skills: `hans-toolbox:zakelijke-ui` vóór een scherm, knop, kleur of indeling; `hans-toolbox:hans-bouwstenen` vóór een nieuwe functie of stijlregel; `brutal:brutal` bij een plan, tekst of voorstel van Hans. Meld kort welke skill of welk blok je hebt gebruikt en wat eruit kwam.

## Voorgeschiedenis (kort)
- **Okt 2026:** Excel-planner (.xlsm) voor de NGF-competitie, daarna een 9-holes Training Competitie met 4 teams, eerst als claude.ai-artifact.
- **7 nov 2026:**
  - overgezet naar GitHub Pages en Supabase;
  - meerdere competities met codes per competitie en een beheercode;
  - 2 tot 10 teams;
  - import uit Excel en CSV;
  - speeldag starten en afronden;
  - nieuwe competitieronde;
  - regel `vrij` met duo 1, 2 en 3.

  Competities: Winter Heren Zondag (`?c=training`, 4 teams) en Winter Heren Vrijdag (3 teams).
- **29 nov 2026:** project gepauzeerd en hersteld, keep-alive-workflow toegevoegd.
- **2 dec 2026:** ontwikkeling verhuisd naar Claude Code.
- **16 dec 2026:** database leeggemaakt voor de nieuwe wintercompetitie (teamindeling): alle competities, spelers, opstellingen, uitslagen, archief en de oude tabel `docs` verwijderd; beheercode behouden. Reservekopie (zonder codes) bij Hans. Nieuwe competities via Beheer, met nieuwe links en invoercodes.
- **17-19 dec 2026:** één Wintercompetitie (`?c=c17cf21`, 10 teams, poule A en B, finale 13 maart 2027); datum en speelvorm per wedstrijd; opstellingen via Excel (`tools/opstelling/`); oude claude.ai-artifacts verwijderd. Actuele stand: `OVERDRACHT.md`.
