"""Werkt de gebruikershandleiding bij van de versie van 15 december naar die van 20 december 2026:
poules binnen één competitie, speeldatum en speelvorm per wedstrijd, kolom Poule bij de import,
en alle schermafdrukken opnieuw (Wintercompetitie met poule A en B, Nederlandse datums).
Gebruik: python3 qa/handleiding/bijwerken-2026-12b.py <handleiding.docx> <map-schermafdrukken> <uitvoer.docx>
Schermafdrukken: bash tests/setup-db.sh && node tests/handleiding-schermen.js
Voorbeeld voor een volgende update: kopieer dit bestand en pas de zoekteksten aan (find() meldt een ontbrekende alinea)."""
import sys, os, copy
import docx
from docx.text.paragraph import Paragraph
from docx.shared import Cm
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))   # docxhulp.py staat in qa/
from docxhulp import update_fields_on_open, find, set_text, insert_after, image, cell, add_row, table_after

SRC, IMG, OUT = sys.argv[1:4]
img = lambda n: os.path.join(IMG, n + '.png')
PHONE, WIDE = 6.0, 15.5
d = docx.Document(SRC)


def beeld(onderschrift, naam, breedte, nieuw_onderschrift=None):
    """Vervang de afbeelding boven het onderschrift dat begint met `onderschrift`; zet eventueel een nieuw onderschrift."""
    c = find(d, onderschrift)
    p = Paragraph(c._p.getprevious(), c._parent)
    assert p._p.findall('.//' + docx.oxml.ns.qn('w:drawing')), 'geen afbeelding boven: ' + onderschrift
    image(p, img(naam), breedte)
    p.paragraph_format.keep_with_next = True
    if nieuw_onderschrift:
        set_text(c, nieuw_onderschrift)
    return c


def nieuw_beeld(na, naam, breedte, onderschrift):
    """Nieuwe afbeelding met onderschrift na alinea `na` (opmaak van een gewone alinea)."""
    p = insert_after(na, '[beeld]', like=find(d, 'Met de app houd je'))
    return image(p, img(naam), breedte, onderschrift)


def kop2(na, tekst):
    return insert_after(na, tekst, like=find(d, '4.5 Finales'))


def alinea(na, tekst):
    return insert_after(na, tekst, like=find(d, 'Met de app houd je'))


def opsom(na, tekst):
    return insert_after(na, tekst, like=find(d, 'In plaats van Voornaam en Achternaam'))


# ---------------------------------------------------------------- Voorwerk
set_text(find(d, 'Golfparc Sandur · greensome'), 'Golfparc Sandur · greensome of fourball over 9 holes · teams van dezelfde club')
set_text(find(d, 'Voor spelers, captains'), 'Voor spelers, captains en de organisator. Deze handleiding beschrijft de versie van 20 december 2026: poules binnen één competitie, een eigen speeldatum en speelvorm per wedstrijd, stand en telling volgens het NGF Competitiereglement 2026 (wedstrijdpunten, bonuspunt, loting), meerdere competities, beheer, importeren uit Excel, speeldagen starten en afronden en nieuwe competitierondes.')
set_text(find(d, 'Elke competitie heeft een eigen link'), 'Elke competitie heeft een eigen link, bijvoorbeeld https://smartmeterhans.github.io/training-competitie/?c=c17cf21 voor de Wintercompetitie. Deel per competitie de juiste link met de spelers en captains. De link blijft gelijk, ook als de naam van de competitie wordt gewijzigd of als er een nieuwe competitieronde start.')
beeld('Bovenbalk op een breed scherm', '2-2-bovenbalk', WIDE)
tabs = table_after(d, find(d, '2.3 De tabbladen'))
cell(tabs, 1, 1, 'Per ronde (Ronde 1, Ronde 2, …, Finales) de wedstrijden met de duo\'s, de speeldatum en de speelvorm; hier start en rond je een ronde af en vul je de gewonnen holes in.')
cell(tabs, 3, 1, 'Poulestand per poule met wedstrijdpunten en finaleplaatsen, eventueel de loting, de eindrangschikking en eerdere competitierondes.')
cell(tabs, 4, 1, 'Alle starttijden, gegroepeerd per speeldatum, met tee, speelvorm en namen.')
cell(tabs, 5, 1, 'Naam, speeldagen, teams en poules, speelschema (datum, speelvorm, tijd, tee), spelers en reservekopie.')
beeld('Inloggen met de invoercode', '3-inloggen', PHONE)

# ---------------------------------------------------------------- 4. Speeldag
beeld('Een speeldag die nog niet is gestart', '4-1-speeldag-starten', PHONE,
      'Ronde 3 is nog niet gestart. Boven de wedstrijden staat welke teams deze ronde vrij zijn; in de wedstrijdkop staat de poule.')
p = find(d, 'Elke wedstrijd bestaat uit drie duo')
set_text(p, 'Elke wedstrijd bestaat uit drie duo\'s. Per duo staat links het ene team en rechts het andere, met de namen uit de opstelling. In de kop van de wedstrijd staan de poule, het wedstrijdnummer, de speeldatum en de starttijd, bijvoorbeeld **Poule A · Wedstrijd 5 · 27-12-2026 · 09:00**. Daaronder vul je met de invoercode de **Speeldatum** en de **Speelvorm** in (zie 4.6).')
beeld('Een complete wedstrijd', '4-2-wedstrijd', PHONE,
      'Een complete wedstrijd met speeldatum en speelvorm: het winnende duo is groen en vet, onderaan de uitslag met de holes en het bonuspunt.')
set_text(find(d, 'Bij een oneven aantal teams is elke ronde'),
         'Bij een oneven aantal teams (in een poule) is elke ronde één team vrij; met twee poules van vijf is dat in elke poule één team. Dat staat boven de wedstrijden, bijvoorbeeld: **Heren 2, Heren 65+ 1 zijn deze ronde vrij.** Vrije teams mogen onderling een oefenwedstrijd spelen; die telt niet mee en komt niet in de app.')
beeld('Een afgeronde speeldag', '4-4-afgerond', PHONE)
p = find(d, 'Zodra alle poulepartijen zijn ingevuld')
set_text(p, 'Zodra alle poulepartijen zijn ingevuld en de volgorde vaststaat, vult de app de finales zelf in. Met poules is er één finaleronde met per poule een eigen grote finale en troostfinale (**Grote finale A**, **Troostfinale B** enzovoort): nummer 1 en 2 van de poule spelen de grote finale, nummer 3 en 4 de troostfinale (afhankelijk van de instelling, zie 8.1). Is er een gelijke stand die alleen het lot kan beslissen, dan wachten de finales van die poule tot de Loting bij Stand is ingevuld (hoofdstuk 6). Eindigt een finale gelijk (2 – 2), dan kies je onder de wedstrijd wie de sudden-death heeft gewonnen (art. 7.14).')
p = kop2(p, '4.6 Speeldatum en speelvorm per wedstrijd')
p = alinea(p, 'De teams plannen hun wedstrijden zelf, in overleg met de tegenstander. Een captain vult de afspraak in bij de wedstrijd (Uitslagen) of in het speelschema (Instellingen, 8.4):')
p = opsom(p, '**Speeldatum:** de dag waarop de wedstrijd gespeeld wordt. Zonder eigen datum geldt de datum van de eerste wedstrijd in dezelfde ronde waarvoor een datum is ingevuld (dan staat er **standaard** met die datum onder), en anders de datum van de speeldag.')
p = opsom(p, '**Speelvorm:** **Greensome** (standaard) of **Fourball (beste bal)**, waarbij iedereen met een eigen bal speelt. De captains kiezen samen; zonder overeenstemming geldt greensome. De telling is bij beide gelijk: je vult per duo de gewonnen holes in.')
alinea(p, 'Een wedstrijd in fourball heeft dat in de kop en op de startlijst; greensome wordt niet apart vermeld. De startlijst groepeert de wedstrijden per speeldatum (hoofdstuk 7).')

# ---------------------------------------------------------------- 5-7
beeld('Bovenaan het controle-overzicht', '5-opstelling', PHONE,
      'De opstelling van Heren 1 voor ronde 3, met per speler duo 1, 2 of 3. Bovenaan (hier weggescrold) staat het controle-overzicht.')
alinea(find(d, '"Onderling" telt alleen'), 'Met poules heeft elke poule een eigen poulestand, loting en eindrangschikking (**Poule A · Poulestand**, **Poule B · Poulestand** enzovoort). Teams uit verschillende poules spelen in de poulefase niet tegen elkaar; de volgorde hierboven geldt binnen de poule.')
beeld('Stand op een breed scherm', '6-stand-breed', WIDE,
      'Stand op een breed scherm: per poule de poulestand met finaleplaatsen en de eindrangschikking.')
set_text(find(d, 'Per speeldag de starttijden van alle duo'),
         'De starttijden van alle duo\'s, met tee, wedstrijd en namen, gegroepeerd per speeldatum (bijvoorbeeld **6-12-2026 · Ronde 1**). Wedstrijden zonder datum staan onder **Nog geen datum**. Een wedstrijd in fourball heeft dat onder het wedstrijdnummer. De vrije teams staan eronder.')
beeld('Startlijst per speeldag', '7-startlijst', PHONE, 'Startlijst per speeldatum (telefoon).')

# ---------------------------------------------------------------- 8. Instellingen
p = find(d, 'Per team de naam en de opstellingsregel')
set_text(p, 'Per team de naam, de opstellingsregel en de **Poule** (A t/m D). Laat de poule leeg als iedereen tegen iedereen speelt; met poules speelt elk team alleen tegen de teams in de eigen poule, en de rondes van de poules lopen gelijk op. Een andere poule kiezen maakt het speelschema opnieuw (tijden en datums). Met **Team toevoegen** en **Laatste team verwijderen** pas je het aantal teams aan (2 tot 10). Poules en het aantal teams wijzigen kan alleen zolang er nog geen uitslagen zijn, omdat het speelschema dan verandert.')
nieuw_beeld(p, '8-3-teams-poules', WIDE, 'Teams met opstellingsregel en poule: vijf teams in poule A, vijf in poule B.')
p = find(d, 'Per wedstrijd de starttijd van duo 1')
set_text(p, 'Per wedstrijd de **Datum**, de **Speelvorm**, de starttijd van duo 1 en de tee (1 of 10). De tijden zijn een voorstel van de app; pas ze hier aan. Datum en speelvorm werken zoals in 4.6; je kunt ze hier voor alle wedstrijden tegelijk bekijken.')
nieuw_beeld(p, '8-4-speelschema', WIDE, 'Speelschema met speeldatum en speelvorm per wedstrijd, en per poule de finales.')
beeld('Spelers plakken: de app', '8-5-spelers-plakken', WIDE)

# ---------------------------------------------------------------- 9. Beheer
beeld('Tabblad Beheer met', '9-1-beheer', WIDE)
set_text(find(d, 'De snelste manier om competities'), 'De snelste manier om competities, teams en spelers in te voeren. Gebruik een werkblad met deze kolommen (de volgorde maakt niet uit, de kopregel wel). De kolom **Poule** (A t/m D) is optioneel:')
imp = table_after(d, find(d, 'De snelste manier om competities'))
rows = [['**Poule**'], ['A'], ['A'], ['B']]
for r in imp.rows:                                     # kolom Poule erbij: kopie van de laatste kolom
    r._tr.tc_lst[-1].addnext(copy.deepcopy(r._tr.tc_lst[-1]))
for i, r in enumerate(imp.rows):
    cell(imp, i, 5, rows[i][0] if i < len(rows) else '')
grid = imp._tbl.tblGrid
gc = grid.gridCol_lst[-1]
grid.append(copy.deepcopy(gc))
for k, w in enumerate((3.6, 2.3, 2.8, 2.1, 2.6, 1.4)):   # breedtes in cm, zodat Handicap niet afbreekt
    grid.gridCol_lst[k].w = Cm(w)
    for r in imp.rows:
        r.cells[k].width = Cm(w)
cell(imp, 1, 0, 'Wintercompetitie'); cell(imp, 2, 0, 'Wintercompetitie'); cell(imp, 3, 0, 'Wintercompetitie')
cell(imp, 3, 4, 'Heren 65+ 1')
beeld('Voorbeeld van een import', '9-2-import', WIDE)

# ---------------------------------------------------------------- 10-11
beeld('De bevestiging bij Stand', '10-bevestiging', WIDE)
beeld('Wat de andere apparaten zien', '10-wachtscherm', PHONE)
set_text(find(d, 'Elk team speelt één keer tegen elk ander team'),
         'Elk team speelt één keer tegen elk ander team in de eigen poule (halve competitie; zonder poules tegen alle teams). Bij N teams in een poule zijn er N−1 rondes, bij een oneven aantal N rondes met per ronde één vrij team. De rondes van de poules lopen gelijk op.')
set_text(find(d, 'Greensome over 9 holes'), 'Greensome over 9 holes, drie duo\'s per wedstrijd. In overleg tussen de captains mag een wedstrijd ook in fourball (beste bal, iedereen eigen bal); zonder overeenstemming geldt greensome. De teams plannen zelf de speeldatum.')
set_text(find(d, 'Na de poule: grote finale'), 'Na de poule: per poule een grote finale (1 tegen 2) en troostfinale (3 tegen 4), tenzij anders ingesteld. Alle finales zijn in één finaleronde.')

# ---------------------------------------------------------------- Beheercode voor nieuwe ronde en terugzetten (script 7)
rol = table_after(d, find(d, '1.1 Wie doet wat'))
cell(rol, 2, 2, 'Daarnaast: opstellingen en uitslagen invoeren, speeldatum en speelvorm kiezen, speeldagen starten en afronden, spelers en instellingen wijzigen.')
cell(rol, 3, 2, 'Alles in alle competities, plus een nieuwe competitieronde starten, een export terugzetten en het tabblad Beheer: competities aanmaken, importeren, hernoemen, codes instellen en verwijderen.')
set_text(find(d, 'Zijn alle speeldagen afgerond, dan staat'), 'Zijn alle speeldagen afgerond, dan staat bij Uitslagen de balk **De competitie is klaar**. Met de beheercode staat daar de knop **Nieuwe competitieronde** (hoofdstuk 10).')
set_text(find(d, 'Met Gegevens exporteren download'), 'Met **Gegevens exporteren** download je alle gegevens van deze competitie als bestand. **Export terugzetten** vervangt alle huidige gegevens van de competitie door zo\'n bestand; dat kan alleen met de beheercode. Daarnaast bewaart de database elke nacht zelf een kopie als er iets is gewijzigd (zie de bijlage).')
set_text(find(d, 'Hiermee speel je dezelfde competitie'), 'Hiermee speel je dezelfde competitie nog een keer, op andere speeldata. Alleen de organisator kan dit, met de beheercode: een nieuwe competitieronde wist alle uitslagen en opstellingen.')
set_text(find(d, 'Zodra alle speeldagen (inclusief de finales)'), 'Zodra alle speeldagen (inclusief de finales) zijn afgerond, staat bij Uitslagen de balk **De competitie is klaar** met de knop **Nieuwe competitieronde**. Je vindt de knop ook onderaan bij Stand (**Nieuwe competitieronde starten…**) en in Beheer. Captains met de invoercode zien deze knoppen niet. Starten kan ook als de poule nog niet compleet is; de app waarschuwt dan.')
scripts = table_after(d, find(d, 'Bij een nieuwe installatie voer je'))
add_row(scripts, ['7_ronde_beheercode.sql', 'Nieuwe competitieronde en terugzetten alleen met de beheercode.'])
add_row(scripts, ['8_reservekopie.sql', 'Elke nacht een reservekopie in de database (alleen als er iets is gewijzigd), terugzetten met tc_private.restore_backup(id).'])

update_fields_on_open(d)
d.save(OUT)
print('Opgeslagen: ' + OUT)
