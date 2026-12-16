"""Werkte beide handleidingen bij van de versie van november naar die van december 2026 (15 december).
Voorbeeld voor een volgende update: kopieer dit bestand, en pas de zoekteksten en nieuwe teksten aan op de
dan geldende versie (find() zoekt op het begin van een alinea en meldt het als die niet bestaat).
Gebruik: python3 qa/handleiding/bijwerken-2026-12.py <map-met-originelen> <map-schermafdrukken> <uitvoermap>
Daarna controleren met de docx-skill (valideren en als pdf bekijken)."""
import sys, os, glob
import docx
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))   # docxhulp.py staat in qa/ (toolbox 1.0.3)
from docxhulp import update_fields_on_open, find, set_text, insert_after, remove, image, cell, add_row, table_after

SRC, IMG, OUT = sys.argv[1:4]
img = lambda n: os.path.join(IMG, n + '.png')
PHONE, WIDE = 6.0, 15.5

# ---------------------------------------------------------------- Gebruikershandleiding
d = docx.Document(glob.glob(os.path.join(SRC, '*-Handleiding_Wintercompetities.docx'))[0])

set_text(find(d, 'Voor spelers, captains'), 'Voor spelers, captains en de organisator. Deze handleiding beschrijft de versie van december 2026: nieuwe vormgeving, stand en telling volgens het NGF Competitiereglement 2026 (wedstrijdpunten, bonuspunt, loting), meerdere competities, beheer, importeren uit Excel, speeldagen starten en afronden en nieuwe competitierondes.')
set_text(find(d, 'Klik in Word met de rechtermuisknop'), 'Klik in Word met de rechtermuisknop op de inhoudsopgave en kies **Veld bijwerken** om de paginanummers bij te werken.')
for r in find(d, 'Klik in Word met de rechtermuisknop').runs:
    r.italic = True

# 2.2 Competitie kiezen
set_text(find(d, 'Zijn er meer competities'), 'Bovenaan staat de naam van de competitie, met daaronder (of op een breed scherm rechts) de baan en de speeldata. Zijn er meer competities, dan staat daarnaast een keuzelijst. Kies daar de competitie die je wilt zien.')
image(find(d, '[Schermafbeelding: bovenbalk'), img('2-2-bovenbalk'), WIDE, 'Bovenbalk op een breed scherm: naam, baan en speeldata, keuzelijst van competities en de knop Invoeren.')
tabs = table_after(d, find(d, '2.3 De tabbladen'))
cell(tabs, 1, 1, 'Per speeldag (Ronde 1, Ronde 2, …, Finales) de wedstrijden met de duo\'s; hier start en rond je een speeldag af en vul je de gewonnen holes in.')
cell(tabs, 3, 1, 'Poulestand met wedstrijdpunten en finaleplaatsen, eventueel de loting, de eindrangschikking en eerdere competitierondes.')

# 3 Inloggen
image(find(d, '[Schermafbeelding: inlogscherm'), img('3-inloggen'), PHONE, 'Inloggen met de invoercode (telefoon).')

# 4.1 Speeldag starten
set_text(find(d, 'Open Uitslagen.'), 'Open **Uitslagen**. Bovenaan staat per speeldag een knop (**Ronde 1**, **Ronde 2**, …, **Finales**) met een stip: grijs is nog niet gestart, oranje is bezig, groen is afgerond. De app opent vanzelf op de speeldag die bezig is, of anders op de eerstvolgende. Daaronder staat een balk met de status van de speeldag.')
image(find(d, "[Schermafbeelding: Uitslagen met de balk"), img('4-1-speeldag-starten'), PHONE, 'Een speeldag die nog niet is gestart, met de knop Speeldag starten.')

# 4.2 Uitslagen invullen
set_text(find(d, 'Het punt voor het duo verschijnt'), 'Het punt voor het duo verschijnt in het midden: winst 1, gelijk 0,5, verlies 0. Het winnende duo krijgt een groen vak en de namen staan vet.')
p = image(find(d, "[Schermafbeelding: een wedstrijd met drie duo"), img('4-2-wedstrijd'), PHONE, 'Een complete wedstrijd: het winnende duo is groen en vet, onderaan de uitslag met de holes en het bonuspunt.')
set_text(find(d, 'Onder elke wedstrijd staat de tussenstand'), 'Onder elke wedstrijd staat de stand: **Lopend: 2 van 3 duo\'s binnen**, **Heren 1 wint 3,5 – 0,5** of **Gelijk 2 – 2**. Rechts staan de gewonnen holes per team. Zijn alle drie de duo\'s binnen, dan krijgt het team met de meeste gewonnen holes **1 bonuspunt**; bij een gelijk aantal holes krijgen beide teams 0,5. Er staat dan bijvoorbeeld **bonuspunt Heren 1**. De stand bovenaan de wedstrijd telt het bonuspunt mee: er zijn per wedstrijd 4 punten te verdelen. De stand bij **Stand** wordt direct bijgewerkt.')
insert_after(find(d, 'Onder elke wedstrijd staat de stand'), 'Staat bovenaan de wedstrijd in oranje **Opstelling nog niet compleet: Heren 2**, dan heeft dat team voor deze speeldag nog geen volledige opstelling. Invoeren kan wel; vul de opstelling aan bij **Opstelling** (hoofdstuk 5).')

# 4.4 Speeldag afronden
insert_after(find(d, 'Moet er toch iets veranderen'), 'Zijn alle speeldagen afgerond, dan staat bij Uitslagen de balk **De competitie is klaar** met de knop **Nieuwe competitieronde** (hoofdstuk 10).')
image(find(d, "[Schermafbeelding: afgeronde speeldag"), img('4-4-afgerond'), PHONE, 'Een afgeronde speeldag: de uitslagen staan vast, met heropenen kan het weer open.')

# 4.5 Finales
set_text(find(d, 'Zodra alle poulepartijen zijn ingevuld'), 'Zodra alle poulepartijen zijn ingevuld en de volgorde vaststaat, vult de app de finales zelf in: nummer 1 en 2 spelen de grote finale, nummer 3 en 4 de troostfinale (afhankelijk van de instelling, zie 8.1). Is er een gelijke stand die alleen het lot kan beslissen, dan wachten de finales tot de **Loting** bij Stand is ingevuld (hoofdstuk 6). Eindigt een finale gelijk (2 – 2), dan kies je onder de wedstrijd de winnaar van de sudden-death (NGF-reglement art. 7.14).')

# 5 Opstelling
image(find(d, '[Schermafbeelding: opstelling'), img('5-opstelling'), PHONE, 'Bovenaan het controle-overzicht, daaronder de opstelling van Heren 1 met per speler duo 1, 2 of 3.')

# 6 Stand
set_text(find(d, 'De poulestand telt per team'), 'De stand volgt het NGF Competitiereglement 2026 (art. 7.12 en 7.13). Per wedstrijd krijgt elk duo 1 punt voor winst, 0,5 voor gelijk en 0 voor verlies. Het team met de meeste gewonnen holes krijgt 1 bonuspunt (gelijk: 0,5 elk). Het team met de meeste punten wint de wedstrijd en krijgt **2 wedstrijdpunten**; gelijk 1, verlies 0. De volgorde in de poule is:')
items = ['meeste wedstrijdpunten;', 'meeste punten;', 'onderlinge uitslag;', 'meeste gewonnen holes;',
         'beste saldo holes (gewonnen min verloren);', 'meeste gewonnen holes onderling;', 'beste saldo onderling;', 'loting.']
first = find(d, 'meeste punten;')
olds = [first, find(d, 'meeste gewonnen holes;'), find(d, 'onderling resultaat'), find(d, 'sudden-death.')]
for o, t in zip(olds, items[:4]):
    set_text(o, t)
last = olds[-1]
for t in items[4:]:
    last = insert_after(last, t)
set_text(find(d, 'Is de stand na stap 3'), '"Onderling" telt alleen de wedstrijden tussen de teams die op alle voorgaande punten gelijk staan; dan verschijnt ook de kolom **Onderl.** Staan teams daarna nog steeds gelijk, dan verschijnt het blok **Loting**. Laat het lot beslissen en vul bij de gelijke teams de uitkomst in (1 = hoogste). Zolang dat niet is gebeurd, staan de finaleplaatsen en de eindrangschikking op **nog niet bekend**.')
cols = insert_after(find(d, '"Onderling" telt alleen'), 'De kolommen: **Gesp.** gespeelde wedstrijden, **W**, **G** en **V** gewonnen, gelijk en verloren, **Wedstr.** wedstrijdpunten, **Punten** duopunten plus bonuspunten, **Holes** gewonnen holes, **Saldo** gewonnen min verloren holes, **Naar** grote finale of troostfinale. De teams op een finaleplaats hebben een gekleurde streep; zolang de poule niet compleet is, is dat voorlopig.')
image(find(d, '[Schermafbeelding: tabblad Stand'), img('6-stand-breed'), WIDE, 'Stand op een breed scherm: poulestand met finaleplaatsen, eindrangschikking en het starten van een nieuwe competitieronde.')

# 7 Startlijst
image(find(d, '[Schermafbeelding: startlijst'), img('7-startlijst'), PHONE, 'Startlijst per speeldag (telefoon).')

# 8 Instellingen
set_text(find(d, 'Elke ronde heeft een naam'), 'Elke speeldag heeft een naam (standaard **Ronde 1**, **Ronde 2**, … en **Finales**; wijzigen mag, bijvoorbeeld in Dag 1 ochtend) en een datum. De datum wordt ingevuld zodra de speeldag wordt gestart; vooraf invullen mag ook. In de kolom Status zie je per speeldag: niet gestart, bezig of afgerond.')
image(find(d, '[Schermafbeelding: spelers van een team'), img('8-5-spelers-plakken'), WIDE, 'Spelers plakken: de app laat eerst zien hoe de namen in de app komen.')

# 9 Beheer
image(find(d, '[Schermafbeelding: tabblad Beheer'), img('9-1-beheer'), WIDE, 'Tabblad Beheer met het overzicht van de competities.')
image(find(d, '[Schermafbeelding: voorbeeld van een import'), img('9-2-import'), WIDE, 'Voorbeeld van een import: de app toont per competitie of die al bestaat of nieuw is.')

# 10 Nieuwe competitieronde
set_text(find(d, 'Zodra alle speeldagen'), 'Zodra alle speeldagen (inclusief de finales) zijn afgerond, staat bij **Uitslagen** de balk **De competitie is klaar** met de knop **Nieuwe competitieronde**. Je vindt de knop ook onderaan bij **Stand** (**Nieuwe competitieronde starten…**, met invoer- of beheercode) en in **Beheer**. Starten kan ook als de poule nog niet compleet is; de app waarschuwt dan.')
p = image(find(d, '[Schermafbeelding: bevestiging van een nieuwe'), img('10-bevestiging'), WIDE, 'De bevestiging bij Stand.')
p = insert_after(p, 'Na de bevestiging wacht de app ongeveer 5 seconden. In die tijd stoppen alle andere apparaten met invoeren en tonen ze **Competitieronde 1 wordt afgesloten**. Uitslagen die nog onderweg waren, komen zo nog in de oude ronde terecht. Daarna wordt de stand bewaard, start de nieuwe ronde en verdwijnt het wachtscherm vanzelf.', like=find(d, 'Hiermee speel je dezelfde competitie'))
p = insert_after(p, '[wachtscherm]', like=find(d, 'Hiermee speel je dezelfde competitie'))
p = image(p, img('10-wachtscherm'), PHONE, 'Wat de andere apparaten zien tijdens het afsluiten.')
insert_after(p, 'Een telefoon die de app al lang open heeft, kan nog een oude versie van de app gebruiken. Die kan dan niets meer opslaan en meldt **Opslaan mislukt**. Vraag de captains daarom de app te verversen (pagina vernieuwen of de app sluiten en opnieuw openen) voordat je een nieuwe competitieronde start.', like=find(d, 'Let op: Na een paar foute'), keep_label=True)

# 11 Spelregels
set_text(find(d, 'Per duo: winst 1 punt'), 'Per duo: winst 1 punt, gelijk 0,5, verlies 0. Na de drie duo\'s krijgt het team met de meeste gewonnen holes 1 bonuspunt (gelijk: 0,5 elk). Per wedstrijd zijn er dus 4 punten te verdelen.')
p = insert_after(find(d, 'Per duo: winst 1 punt'), 'Wedstrijdpunten: winst 2, gelijk 1, verlies 0 (NGF Competitiereglement 2026, art. 7.12). De volgorde in de poule staat in hoofdstuk 6.')
set_text(find(d, 'Finale gelijk'), 'Finale gelijk (2 – 2): sudden-death (art. 7.14).')
insert_after(find(d, 'Finale gelijk'), 'Eigen keuzes van de club, die niet in het reglement staan: bij een gelijk aantal holes krijgt elk team 0,5 bonuspunt, en bij drie of meer gelijke teams telt "onderling" alleen de wedstrijden tegen de teams die gelijk staan.')

# 13 Problemen oplossen
prob = table_after(d, find(d, '13. Problemen oplossen'))
for i, r in enumerate(prob.rows):
    if r.cells[0].text.startswith('De finales blijven leeg'):
        cell(prob, i, 1, 'De finalisten worden pas bekend als alle poulepartijen zijn ingevuld en een eventuele gelijke stand is beslist (Loting bij Stand).')
add_row(prob, ['Opstelling nog niet compleet', 'Vul bij Opstelling voor dit team twee spelers per duo in. Invoeren van uitslagen kan intussen gewoon.'])
add_row(prob, ['Competitieronde … wordt afgesloten', 'De organisator start een nieuwe competitieronde. Wacht een paar seconden; het scherm verdwijnt vanzelf.'])
add_row(prob, ['Niet opgeslagen: er is intussen een nieuwe competitieronde gestart', 'Je invoer hoorde bij de vorige ronde en is niet bewaard. Het scherm is bijgewerkt; voer zo nodig opnieuw in.'])
add_row(prob, ['Opslaan mislukt, terwijl internet wel werkt', 'Waarschijnlijk gebruikt dit apparaat nog een oude versie van de app. Ververs de pagina, of sluit de app en open hem opnieuw. Voer daarna opnieuw in.'])

# Bijlage techniek
set_text(find(d, 'GitHub Pages (repository'), '**GitHub Pages** (repository SmartMeterHans/training-competitie): de webpagina zelf, met de bestanden index.html, config.js en robots.txt en de map kit (huisstijl en lettertype).')
scr = table_after(d, find(d, 'Bij een nieuwe installatie voer je'))
cell(scr, 2, 0, '3_meerdere_competities.sql'); cell(scr, 2, 1, 'Meerdere competities, codes per competitie, beheercode.')
cell(scr, 3, 0, '4_archief.sql'); cell(scr, 3, 1, 'Bewaren van eerdere competitierondes.')
cell(scr, 4, 0, '5_ronde_bewaken.sql'); cell(scr, 4, 1, 'Voorkomt dat een apparaat met een oude stand een nieuwe competitieronde terugdraait.')
add_row(scr, ['6_ronde_uitslagen.sql', 'Uitslagen en opstellingen alleen in de huidige competitieronde; een oude versie van de app kan niets meer opslaan.'])
set_text(find(d, 'Een gratis Supabase-project wordt gepauzeerd'), 'Een gratis Supabase-project wordt gepauzeerd als het een week niet is gebruikt. Daarom roept een automatische taak op GitHub (workflow **supabase-wakker**) de database elke 3 dagen aan. GitHub zet zo\'n taak uit na 60 dagen zonder wijzigingen in de repository; zet hem dan weer aan via **Actions**. Is het project toch gepauzeerd, log dan in op supabase.com en kies bij het project **Restore**; de gegevens blijven bewaard.')

os.makedirs(OUT, exist_ok=True)
update_fields_on_open(d)
d.save(os.path.join(OUT, 'Handleiding_Wintercompetities.docx'))

# ---------------------------------------------------------------- Installatiehandleiding
d = docx.Document(glob.glob(os.path.join(SRC, '*-Installatiehandleiding_Wintercompetities.docx'))[0])
set_text(find(d, 'Supabase (database) en GitHub Pages'), 'Supabase (database) en GitHub Pages (website) · versie december 2026')
set_text(find(d, 'De app praat met de database via drie'), 'De app praat met de database via een paar beveiligde functies (tc_list, tc_state, tc_put, tc_import en tc_admin). De tabellen zelf zijn niet van buitenaf bereikbaar. Zonder geldige invoercode of beheercode kan niemand iets wijzigen; codes worden alleen versleuteld (bcrypt) opgeslagen.')
f = table_after(d, find(d, '1.1 Bestanden'))
for i, r in enumerate(f.rows):
    t = r.cells[0].text
    if t.startswith(('1_', '3_', '4_')):
        cell(f, i, 1, 'GitHub (map supabase), uitvoeren in Supabase, SQL Editor')
    if t.startswith('2_'):
        cell(f, i, 2, 'Alleen voor de oorspronkelijke installatie (voorbeeldgegevens met spelersnamen). Staat bewust niet in de repository en is niet nodig bij een nieuwe installatie.')
i4 = [i for i, r in enumerate(f.rows) if r.cells[0].text.startswith('4_')][0]
r5 = add_row(f, ['5_ronde_bewaken.sql', 'GitHub (map supabase), uitvoeren in Supabase, SQL Editor', 'Voorkomt dat een apparaat met een oude stand een nieuwe competitieronde terugdraait.'], after=i4)
add_row(f, ['6_ronde_uitslagen.sql', 'GitHub (map supabase), uitvoeren in Supabase, SQL Editor', 'Uitslagen en opstellingen alleen in de huidige competitieronde; weigert een oude versie van de app.'], after=r5)
add_row(f, ['kit/', 'GitHub', 'Huisstijl (ui.css) en lettertype IBM Plex Sans. Ongewijzigde kopie van hans-kit; niet los aanpassen.'], after=3)
add_row(f, ['tests/', 'GitHub', 'Automatische tests van de app; draaien bij elke wijziging via GitHub Actions.'])
add_row(f, ['.github/workflows/', 'GitHub', 'tests.yml: tests bij elke wijziging. supabase-wakker.yml: houdt de database elke 3 dagen wakker.'])
set_text(find(d, 'Belangrijk: Zet de SQL-bestanden'), 'De repository is openbaar: alles wat erin staat is voor iedereen te lezen. Zet er daarom nooit spelersnamen, codes, Excel-bestanden, exports, de secret key of het database password in. De SQL-scripts 1, 3, 4, 5 en 6 staan er wel in: die bevatten geen namen of codes.', keep_label=True)
set_text(find(d, 'Supabase Free:'), '**Supabase Free**: maximaal 2 actieve projecten. Een project wordt **gepauzeerd na 7 dagen zonder gebruik**; de gegevens blijven bewaard (zie 6.1). De workflow supabase-wakker voorkomt dat. Geen automatische reservekopieën.')
set_text(find(d, 'Voer de scripts uit in deze volgorde'), 'Voer de scripts uit in deze volgorde: **1_database.sql**, **3_meerdere_competities.sql**, **4_archief.sql**, **5_ronde_bewaken.sql**, **6_ronde_uitslagen.sql**. Voer je later script 3 of 5 opnieuw uit, voer dan daarna ook 6 opnieuw uit. Per script:')
set_text(find(d, 'Sleep index.html, config.js en robots.txt'), 'Sleep **index.html**, **config.js**, **robots.txt** en de map **kit** in het venster. Zonder de map kit ziet de app er onopgemaakt uit.')
set_text(find(d, 'Open de repository op github.com en kies Add file'), 'Nieuwe versies maakt Claude Code: op een aparte branch, met de automatische tests (GitHub Action **Tests**) groen, en pas na jouw akkoord naar main. Met de hand bijwerken kan ook: open de repository op github.com en kies **Add file**, **Upload files**.')
set_text(find(d, 'Sleep de nieuwe index.html erin'), 'Sleep de nieuwe **index.html** erin, en de map **kit** als die is gewijzigd (config.js niet opnieuw uploaden, anders moet de sleutel opnieuw worden ingevuld).')
p = insert_after(find(d, 'De oorspronkelijke installatie had één competitie'), '5.3 Ronde bewaken (eenmalig, al uitgevoerd)', like=find(d, '5.2 Van één competitie'))
insert_after(p, 'Script **5_ronde_bewaken.sql** zorgt dat de database een instelling met een lagere competitieronde weigert. Zo kan een apparaat dat nog in de vorige ronde zit een nieuwe competitieronde niet terugdraaien. Voor de huidige installatie uitgevoerd op 4 december 2026.', like=find(d, 'De oorspronkelijke installatie had één competitie'))
p = insert_after(p, '5.4 Script 6 invoeren (eenmalig, al uitgevoerd)', like=find(d, '5.2 Van één competitie'))
p = insert_after(p, 'Script **6_ronde_uitslagen.sql** laat de database uitslagen en opstellingen alleen accepteren voor de huidige competitieronde. Een oude versie van de app (zonder rondenummer) kan dan niets meer opslaan en meldt Opslaan mislukt; na verversen werkt alles weer. Voor de huidige installatie uitgevoerd op 15 december 2026; bij een nieuwe installatie hoort het gewoon bij 2.2. Zo is het ingevoerd:', like=find(d, 'De oorspronkelijke installatie had één competitie'))
lst = find(d, 'GitHub Free:')
for t in ['Kies een moment waarop er niet wordt gespeeld.', 'Voer het script uit in de SQL Editor (zie 2.2).', 'Zet direct daarna de nieuwe versie van de app online (Claude Code: fast-forward naar main). Tussen deze twee stappen, ongeveer een minuut, kan de live app geen uitslagen opslaan.', 'Laat iedereen de app verversen.']:
    p = insert_after(p, t, like=lst)
set_text(find(d, 'Is de app een week niet gebruikt'), 'Is de database een week niet gebruikt, dan pauzeert Supabase het project; de app meldt dan Geen verbinding. Normaal voorkomt de workflow **supabase-wakker** dat: die roept de database elke 3 dagen aan. Log anders in op supabase.com, open het project en klik op **Restore project**. Na enkele minuten werkt alles weer, met alle gegevens.')
set_text(find(d, 'Tip: Open de app tijdens lange pauzes'), 'GitHub zet een geplande workflow uit na 60 dagen zonder wijzigingen in de repository. Kijk na een lange pauze bij **Actions**, **supabase-wakker** of hij nog aan staat, en zet hem zo nodig weer aan (Enable workflow).', keep_label=True)
pr = table_after(d, find(d, '8. Problemen oplossen'))
add_row(pr, ['Niet opgeslagen: er is intussen een nieuwe competitieronde gestart', 'Verwacht: een apparaat probeerde iets op te slaan voor de vorige ronde. Script 5 houdt dat tegen; de app laat daarna de actuele stand zien.'])
add_row(pr, ['Opslaan mislukt, terwijl internet wel werkt', 'De telefoon of computer gebruikt nog een oude versie van de app (script 6 weigert die; de oude app meldt dat als Opslaan mislukt). Pagina verversen, of de app sluiten en opnieuw openen.'])
add_row(pr, ['De app ziet er onopgemaakt uit', 'De map kit ontbreekt of is niet volledig geüpload; zie 3.2.'])
update_fields_on_open(d)
d.save(os.path.join(OUT, 'Installatiehandleiding_Wintercompetities.docx'))
print('klaar')
