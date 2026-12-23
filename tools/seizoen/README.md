# Draaiboek: een nieuwe competitie opzetten

Van eerste idee tot opruimen, gebaseerd op de wintercompetitie 2026-2027. Per stap staat er wie hem doet: **Hans**, **Claude** of **samen**. Vraag Claude in het project Wintercompetitie: "Start een nieuwe competitie volgens het draaiboek", dan loopt Claude deze lijst met je door en vraagt akkoord bij alles wat live gaat of verstuurd wordt.

De mailteksten staan in [mails.md](mails.md). Dit draaiboek is openbaar (het staat in de repository van de app). Namen, adressen, codes en ingevulde bestanden horen hier dus nooit in, die staan op de laptop in `docs\<seizoen>\`.

## Wat we volgende keer anders doen

1. **Eerst zes namen, dan pas een schema.** In 2026 trokken twee van de tien teams zich terug nadat het schema al was verstuurd. Daardoor moesten de poules, de PDF, alle Excels en de mails opnieuw. Een team doet pas mee als de captain minstens zes spelers noemt die zelf ja hebben gezegd.
2. **Eén aanmelddatum en daarna een week rust.** Maak het schema pas na die week, zodat afmeldingen nog zonder schade kunnen.
3. **Contactgegevens en speelvorm meteen in het eerste wedstrijdoverzicht.** In 2026 was daar een tweede mail voor nodig.
4. **Per team één captain.** In 2026 stond een speler per ongeluk tussen de captains op de verzendlijst.
5. **Leg geen keuze voor die je zelf kunt maken.** De stemming over de poules was dezelfde dag achterhaald, omdat er nog een team afviel.
6. **Controleer de import op ontbrekende spelers.** In 2026 viel een reserve van de lijst doordat zijn regel was verplaatst.

## Tijdlijn

De datums van 2026-2027 staan ernaast als houvast.

| Wanneer | Wat | 2026-2027 |
|-------|--------------|-----|
| 11 weken voor de start | Plan en captainsmeeting aankondigen | 26 oktober |
| 9 weken voor de start | Captainsmeeting, daarna verslag | 11 november |
| 8 weken voor de start | Mail 2: teamindeling controleren en deelname vragen | 16 november |
| 5 weken voor de start | Aanmelding sluit, met zes namen per team | eind november |
| 4 weken voor de start | Competitie in de app, mail 3 met schema en Excel | 16 december |
| 3 weken voor de start | Mail 4: oefenen met de app | 20 december |
| 2 weken voor de start | Opstellingen vast, mail 6 met link en invoercode | 23 december |
| Start | Teams plannen en spelen zelf | januari |
| Halverwege | Mail 7: wie moet nog spelen? | eind januari |
| 2 weken voor de finale | Alle poulewedstrijden klaar, mail 8 | eind februari |
| Finale | Finaledag | 13 maart |

## Stappen

### 1. Voorbereiden
- [ ] Hans: datum van de finale kiezen en de baan reserveren. Al het andere wordt vanaf die datum teruggerekend.
- [ ] Hans: regels vaststellen: aantal holes, speelvorm, opstellingsregel, finales. Standaard: 9 holes, greensome (fourball in overleg), opstelling vrij, grote finale en troostfinale.
- [ ] Hans: captainsmeeting plannen en uitnodigen (mail 1).
- [ ] Claude: controleren of de app nog werkt. De gratis database pauzeert na 7 dagen zonder gebruik, en GitHub zet de wekker (`supabase-wakker.yml`) uit na 60 dagen zonder wijzigingen in de repository. Na een zomer is dat dus waarschijnlijk gebeurd.

### 2. Aanmelden
- [ ] Hans: mail 2 aan elke captain, met de teamlijst zoals die nu bekend is.
- [ ] Hans: per team noteren: captain, e-mail, telefoon, vaste speeldag en minstens zes spelers met handicap. Vraag of e-mail en telefoon met de andere captains gedeeld mogen worden.
- [ ] Claude: `captains.json` en de spelerslijst maken in `docs\<seizoen>\`.

### 3. Competitie in de app zetten
- [ ] Claude: indeling voorstellen. Poules op sterkte, met de gemiddelde handicap van de beste zes spelers per team. Een even aantal teams per poule voorkomt vrije rondes.
- [ ] Hans: akkoord op de poules.
- [ ] Samen: importeren via **Beheer > Importeren uit Excel of CSV** met het bestand uit [Formaten](#formaten). Ververs de app eerst, want een oude versie sloeg in 2026 de poules niet op. Zet de invoercode in `BasisData-Winter.docx` op de laptop.
- [ ] Claude: controleren in de database: aantal teams, poules, wedstrijden en spelers per team, vergeleken met de lijst van Hans.
- [ ] Samen: bij **Instellingen** de naam, baan en finaledag invullen.
- [ ] Claude: opstellingen vooraf invullen op handicap (`maak-sql.js opstellingen`), na akkoord.

Zijn het precies dezelfde teams als vorige keer, dan kan het korter: **Nieuwe competitieronde** in Beheer bewaart de oude stand en begint opnieuw, met dezelfde link en code. In alle andere gevallen: een nieuwe competitie, dus ook een nieuwe link en code.

### 4. Schema en opstellingen naar de captains
- [ ] Claude: wedstrijdoverzicht (PDF) en per team een Excel maken, zie [tools/opstelling](../opstelling/README.md). Contactgegevens meteen mee.
- [ ] Hans: PDF en één Excel nakijken.
- [ ] Claude: mail 3 als concept in Gmail, één per captain, met PDF en de eigen Excel als bijlage. Hans verstuurt.
- [ ] Claude: teruggestuurde Excels inlezen en na akkoord invoeren.

### 5. Oefenen
- [ ] Claude: oefencompetitie maken (`maak-sql.js oefen`), na akkoord. Zet daarna een aparte oefencode in Beheer.
- [ ] Claude: handleiding, uitleg-pdf en films nalopen op link, datum en schermen.
- [ ] Claude: mail 4 als concept, met uitleg-pdf en film 1. Hans verstuurt.
- [ ] Samen: vragen van captains verwerken. Wat twee captains niet snappen, is een fout in de app of in de uitleg.

### 6. Start
- [ ] Claude: controleren dat er in de echte competitie geen uitslagen staan en dat elk team een complete opstelling heeft.
- [ ] Claude: mail 6 als concept, één per captain, met link en invoercode. Hans verstuurt.
- [ ] Samen: de oefencompetitie sluiten door in Beheer de invoercode te wijzigen, en haar later verwijderen.

### 7. Tijdens de competitie
- [ ] Claude, elke twee weken: welke wedstrijden hebben nog geen datum of uitslag?
- [ ] Hans: mail 7 halverwege, alleen aan teams die achterlopen.
- [ ] Hans: na de laatste poulewedstrijd de stand controleren. Staan teams helemaal gelijk, dan beslist het lot (veld bij **Stand**).

### 8. Finaledag
- [ ] Samen: in **Instellingen** een export maken, vooraf en achteraf.
- [ ] Hans: starttijden regelen, mail 8 met de startlijst.
- [ ] Hans: na afloop de finaleronde afronden en de uitslag bekendmaken.

### 9. Afsluiten
- [ ] Claude: export, PDF en Excels in `docs\<seizoen>\` zetten.
- [ ] Samen: captains vragen wat beter kan en dit draaiboek bijwerken. Doe dat dezelfde week.
- [ ] Hans: beslissen hoe lang de namen in de app blijven staan. Bij verwijderen in Beheer verdwijnen ook de nachtelijke kopieën na 30 dagen.

## Als een team zich terugtrekt

**Er zijn nog geen uitslagen:**
1. Hans bevestigt de captain en beslist over de nieuwe poules.
2. Claude maakt de SQL met `maak-sql.js teams-eruit`. De overige teams houden hun spelers en opstellingen, het speelschema wordt nieuw en de speeldata vervallen. Er wordt eerst een reservekopie gemaakt.
3. Na akkoord van Hans voert Claude de SQL uit en controleert het resultaat in de app.
4. PDF en Excels opnieuw maken, en in de mail zeggen dat de oude vervallen (mail 5).

De knop **Laatste team verwijderen** in Instellingen haalt alleen het onderste team weg en is hier dus zelden genoeg.

**Er zijn al uitslagen:** laat het team in de app staan. Spreek met de captains af of de resterende wedstrijden als verlies tellen of dat alle wedstrijden van dat team vervallen. De app heeft hier geen functie voor.

## Formaten

| Wat | Richting | Vorm | Waar |
|------|-----|---------------|-------|
| Teams en spelers | in de app | Excel of CSV met de kolommen Competitie, Team, Poule (A t/m D, mag leeg), Voornaam, Tussenvoegsel, Achternaam, Handicap. Eén regel per speler, maximaal 10 teams en 8 spelers per team. Zie het voorbeeld hieronder | Beheer |
| Teams plakken | in de app | `Heren 1:` en daaronder per regel naam en handicap, met `(c)` achter de captain | Beheer, Nieuwe competitie |
| Opstelling per team | naar en van de captain | Excel met gele cellen (duo 1, 2 of 3 per ronde) en een vak voor opmerkingen | `tools/opstelling/` |
| Wedstrijdoverzicht | naar de captain | PDF met schema, contactgegevens, uitleg en opstellingen | `tools/opstelling/` |
| Contactgegevens | intern | `captains.json`: team, captain, speeldag, email, telefoon | `docs\<seizoen>\` |
| Reservekopie | uit en in de app | Export als JSON. Terugzetten vervangt alles en kan alleen met de beheercode | Instellingen |

Voorbeeld van een importbestand, met verzonnen spelers. Op de laptop staat het als `docs\Voorbeeld import teams.csv`; in de repository mogen geen CSV-bestanden (beveiligingscontrole).

```csv
Competitie;Team;Poule;Voornaam;Tussenvoegsel;Achternaam;Handicap
Voorbeeldcompetitie;Heren 1;A;Rob;;Voorbeeld;2,1
Voorbeeldcompetitie;Heren 1;A;Jan;van der;Test;7,2
Voorbeeldcompetitie;Heren 2;A;Piet;;Proef;8,4
Voorbeeldcompetitie;Heren 2;A;Kees;de;Demo;11,9
Voorbeeldcompetitie;Dames 1;B;Anna;;Voorbeeld;14,3
Voorbeeldcompetitie;Dames 1;B;Eva;van;Test;18,0
Voorbeeldcompetitie;Dames 2;B;Lies;;Proef;19,5
Voorbeeldcompetitie;Dames 2;B;Mia;;Demo;22,7
```

De app zet volledige namen in de browser om naar "Rob V." en bewaart de volledige namen niet.

## Documentatie

| Document | Voor wie | Plek |
|----------|-------|----------|
| Uitleg app captains (pdf, kort) | captains | laptop, `docs\` |
| Handleiding Wintercompetitie captains | captains | laptop, `docs\` |
| Handleiding_Wintercompetities | organisator | laptop, `docs\` |
| Films 1 t/m 3, met draaiboeken | captains | laptop, `docs\films\` |
| AppInfo-Golfcompetitie | beheer en overdracht | laptop, `docs\` |
| BasisData-Winter (links en codes) | alleen Hans | laptop, `docs\` |
| Schema, Excels en export per seizoen | Hans en Claude | laptop, `docs\<seizoen>\` |
| Opzet en stand van de app | Claude | `CLAUDE.md` en `OVERDRACHT.md` in de repository |

## Scripts (voor Claude)

`maak-sql.js` maakt alleen SQL. Lees die na, vraag akkoord en voer hem dan pas uit in Supabase. De uitvoer bevat namen en blijft buiten de repository.

`docs.json` en het versienummer ophalen (alleen lezen):

```sql
select (select version from tc_private.competitions where id = '<id>') as versie,
       (select jsonb_object_agg(path, data) from tc_private.cdocs where comp_id = '<id>') as docs;
```

```bash
M=/tmp/seizoen; mkdir -p $M   # buiten de repository: de bestanden bevatten namen
node tools/seizoen/maak-sql.js oefen <bron-id> <nieuw-id> > $M/oefen.sql
node tools/seizoen/maak-sql.js opstellingen $M/docs.json <id> <versie> > $M/opstellingen.sql
node tools/seizoen/maak-sql.js teams-eruit $M/docs.json <id> <versie> "Heren 3" --poule "Dames 1=B" > $M/eruit.sql
```

De Word-versie van dit draaiboek maken: `bash tools/seizoen/word.sh <uitvoer.docx>`. Pas altijd de tekst hier aan, nooit het Word-bestand.
