# Maakt het wedstrijdoverzicht voor de captains (Word): speelschema, uitleg en de opstelling per team zoals die in de app staat.
# Invoer: plan.json, rosters.json en opstellingen.json van plan.js. PDF: soffice --headless --convert-to pdf <uit.docx>
# Optioneel captains.json in dezelfde map: [{"team","captain","speeldag","email","telefoon"}, ...]. Bevat contactgegevens: nooit in de repository.
# Gebruik: python3 tools/opstelling/maak_overzicht.py <map met de json-bestanden> <uit.docx> [finaledag]
import json,sys,os
from docx import Document
from docx.shared import Pt,Cm
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
if len(sys.argv) not in (3,4): sys.exit('Gebruik: python3 tools/opstelling/maak_overzicht.py <map> <uit.docx> [finaledag]')
MAP,UIT=sys.argv[1:3]; FINALEDAG=sys.argv[3] if len(sys.argv)==4 else ''
plan,ros,ops=(json.load(open(os.path.join(MAP,f+'.json'),encoding='utf-8')) for f in ('plan','rosters','opstellingen'))
cpad=os.path.join(MAP,'captains.json'); captains=json.load(open(cpad,encoding='utf-8')) if os.path.exists(cpad) else []
onbekend={c['team'] for c in captains}^{t['name'] for t in plan['teams']}
if captains and onbekend: sys.exit('captains.json en plan.json hebben andere teams: '+', '.join(sorted(onbekend)))
poules=sorted({t['poule'] for t in plan['teams']},key=lambda p:(p=='',p))  # '' = zonder poule, achteraan
GETAL={1:'één',2:'twee',3:'drie',4:'vier'}
d=Document(); s=d.sections[0]; s.page_width,s.page_height=Cm(21),Cm(29.7)
s.left_margin=s.right_margin=Cm(2); s.top_margin=s.bottom_margin=Cm(1.8)
for n in ('Normal','List Bullet','List Number'): d.styles[n].font.name='Calibri'; d.styles[n].font.size=Pt(10.5)
d.styles['Normal'].paragraph_format.space_after=Pt(8)
def kop_rij(rij):
    e=OxmlElement('w:tblHeader'); e.set(qn('w:val'),'true'); rij._tr.get_or_add_trPr().append(e)
def tabel(koppen,rijen,breedtes,samen=lambda i:False):
    t=d.add_table(rows=0,cols=len(koppen)); t.style='Light Grid Accent 1'; t.autofit=False
    for k,b in zip(t.columns,breedtes): k.width=Cm(b)
    for i,rij in enumerate([koppen]+rijen):
        r=t.add_row(); r._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
        for c,x,b in zip(r.cells,rij,breedtes):
            c.width=Cm(b); c.text=str(x); p=c.paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.keep_with_next=samen(i-1)
    kop_rij(t.rows[0])
    d.add_paragraph().paragraph_format.space_after=Pt(0)
def lijst(regels,stijl):
    for r in regels: p=d.add_paragraph(r,style=stijl); p.paragraph_format.space_after=Pt(2)
d.add_heading(plan['name'],0)
p=d.add_paragraph(); p.paragraph_format.space_after=Pt(0)
x=p.add_run('Alle wedstrijden gaan over 9 holes, ook de finales.'); x.bold=True; x.font.size=Pt(14)
e=OxmlElement('w:shd'); e.set(qn('w:val'),'clear'); e.set(qn('w:fill'),'FFF2CC'); p._p.get_or_add_pPr().append(e)
d.add_heading('Wedstrijden',1)
finales=[w for w in plan['wedstrijden'] if w['finale']]
troost=any('Troost' in w['naam'] for w in finales)
per=' per poule' if poules!=[''] else ''
d.add_paragraph((f"Eén competitie in {GETAL[len([p for p in poules if p])]} poules, ingedeeld op sterkte (gemiddelde handicap van de beste 6 spelers). In elke poule speelt" if per else 'In de competitie speelt')
    +' ieder team één keer tegen elk ander team'+('; per ronde zijn er teams vrij' if plan['vrij'] else '; geen enkel team is een ronde vrij')+'.'
    +(f" Op één finaledag{f' ({FINALEDAG})' if FINALEDAG else ''} spelen{per} de nummers 1 en 2 de grote finale"+(' en de nummers 3 en 4 de troostfinale' if troost else '')+'.' if finales else ''))
d.add_paragraph('De teams spreken de datum van hun poulewedstrijden zelf af en vullen die in de app in. Spelen teams normaal op verschillende dagen, dan kiezen ze in overleg een gezamenlijke dag. De nummers zijn dezelfde als in de app.')
if per and not captains: lijst([(f'Poule {p}: ' if p else 'Zonder poule: ')+', '.join(t['name'] for t in plan['teams'] if t['poule']==p)+'.' for p in poules],'List Bullet')
if captains:
    d.add_heading('Contactgegevens captains',2)
    d.add_paragraph('Neem contact op met de captain van de tegenstander om een datum en teetimes af te spreken.').paragraph_format.space_after=Pt(4)
    per_team={c['team']:c for c in captains}
    tabel(['Team','Poule','Captain','Speeldag','E-mail','Telefoon'],[[t['name'],t['poule']]+[per_team[t['name']].get(k) or '–' for k in ('captain','speeldag','email','telefoon')] for t in plan['teams']],[2.6,1.3,3.5,2.1,4.7,2.8])
    d.add_heading('Speelschema (elke wedstrijd 9 holes)',2)
rijen=[]
for i,w in enumerate(plan['wedstrijden']):
    rijen.append([w['m'],w['ronde'],w['poule'],w['naam'],FINALEDAG if w['finale'] else ''])
    volgende=plan['wedstrijden'][i+1:i+2]
    if str(w['s']) in plan['vrij'] and not (volgende and volgende[0]['s']==w['s']): rijen.append(['',w['ronde'],'','Vrij: '+' en '.join(plan['vrij'][str(w['s'])]),''])
tabel(['Nr','Ronde','Poule','Wedstrijd','Datum'],rijen,[1.1,2.2,1.5,8.7,3.5])
if finales: d.add_paragraph('Finales: de teams volgen uit de eindstand'+(' van hun poule.' if per else '.'))
d.add_heading('De opstelling maken',1).paragraph_format.page_break_before=bool(captains)
lijst(["Elke wedstrijd gaat over 9 holes. Speelvorm: greensome; in overleg mogen de captains voor een wedstrijd fourball kiezen. Per wedstrijd spelen 6 spelers in 3 duo's; duo 1 speelt tegen duo 1, duo 2 tegen duo 2 en duo 3 tegen duo 3.",
 'De captain kiest wie er speelt en wie met wie een duo vormt. Advies: sorteer op handicap; de twee laagste vormen duo 1, de volgende twee duo 2, de hoogste twee duo 3.',
 'Spreek de datum af met de andere captain en vul die in de app in: Uitslagen, bij de wedstrijd, Speeldatum.',
 'Zet de opstelling vóór de wedstrijd in de app: Opstelling, kies de ronde en je team, en kies per speler duo 1, 2 of 3 (– = speelt niet). Precies 2 spelers per duo.',
 'Na de wedstrijd: Uitslagen, per duo het aantal gewonnen holes met + en −. De app rekent de punten uit.'],'List Number')
d.add_paragraph("Telling: per duo winst 1 punt, gelijk 0,5, verlies 0. Na 3 duo's krijgt het team met de meeste gewonnen holes 1 bonuspunt (gelijk: 0,5 elk).").paragraph_format.space_before=Pt(8)
d.add_heading('Opstelling per team',1).paragraph_format.page_break_before=not captains
d.add_paragraph('Zoals die nu in de app staat, voor elke ronde gelijk tenzij anders vermeld. De captain bepaalt zelf wie er speelt, wisselt bij afmeldingen en laat reserves meespelen.')
def speler(p): return p[2].rstrip('.')+('' if p[1] is None else f" ({p[1]:.1f})".replace('.',','))
def team_rijen(tm):
    sp=sorted(ros[f"t{tm['t']}"],key=lambda p:(p[1] is None,p[1] or 0)); groepen=[]
    for r in range(1,plan['nSess']+1):
        if tm['ronde'].get(str(r),{}).get('vrij'): continue
        a=ops.get(f"t{tm['t']}r{r}",{})
        if groepen and groepen[-1][1]==a: groepen[-1][0].append(r)
        else: groepen.append([[r],a])
    uit=[]
    for rs,a in groepen:
        naam=tm['name'] if len(groepen)==1 else f"{tm['name']} (ronde {', '.join(map(str,rs))})"
        if not a: uit.append([naam,'','Nog geen opstelling in de app']); continue
        for i,x in enumerate('ABC'): uit.append([naam if i==0 else '',f'Duo {i+1}',' + '.join(speler(p) for p in sp if a.get(p[0])==x)])
        uit.append(['','Reserve',', '.join(speler(p) for p in sp if a.get(p[0]) not in ('A','B','C')) or '–'])
    return uit
for p in poules:
    if per: d.add_heading(f'Poule {p}' if p else 'Zonder poule',2).paragraph_format.page_break_before=bool(captains) and p!=poules[0]
    rijen=[r for tm in plan['teams'] if tm['poule']==p for r in team_rijen(tm)]
    tabel(['Team','','Spelers (handicap)'],rijen,[4,2.5,10.5],lambda i:i<0 or rijen[i][1].startswith('Duo'))
d.core_properties.title=f"Wedstrijdoverzicht {plan['name']}"; d.core_properties.author=''
d.save(UIT); print('ok')
