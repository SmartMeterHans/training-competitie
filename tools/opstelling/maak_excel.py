# Maakt per team een Excel-bestand met het opstellingsvoorstel (regel 'vrij': duo 1, 2 of 3 per speler per ronde).
# Met opstellingen.json erbij staat de opstelling uit de app in het bestand; zonder (of voor een ronde zonder opstelling)
# een voorstel op handicap: 1+2, 3+4, 5+6.
# Verborgen blad _app bevat competitie, teamnummer, speler-id's en rondenummers voor het latere inlezen.
import json,sys,os
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side,Protection
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter as L
if len(sys.argv) not in (4,5): sys.exit('Gebruik: python3 tools/opstelling/maak_excel.py <plan.json> <rosters.json> <uitmap> [opstellingen.json]')
plan=json.load(open(sys.argv[1],encoding='utf-8')); ros=json.load(open(sys.argv[2],encoding='utf-8')); UIT=sys.argv[3]; os.makedirs(UIT,exist_ok=True)
OPS=json.load(open(sys.argv[4],encoding='utf-8')) if len(sys.argv)==5 else {}
DUO={'A':1,'B':2,'C':3}
HOLES='Alle wedstrijden gaan over 9 holes, ook de finales.'
F=lambda **k:Font(name='Arial',**k)
GRIJS=PatternFill('solid',fgColor='D9D9D9'); GEEL=PatternFill('solid',fgColor='FFF2CC'); KOP=PatternFill('solid',fgColor='1F4E79')
dun=Side(style='thin',color='A6A6A6'); RAND=Border(left=dun,right=dun,top=dun,bottom=dun)
def team_excel(tm,pad):
    sp=sorted(ros['t%d'%tm['t']],key=lambda p:(p[1] is None,p[1] or 0)); n=len(sp)
    sess=list(range(1,plan['nSess']+1))
    wb=Workbook(); ws=wb.active; ws.title='Opstelling'
    ws['A1']=f"Opstelling {tm['name']}"+(f" · Poule {tm['poule']}" if tm['poule'] else '')+f" · {plan['name']}"; ws['A1'].font=F(bold=True,size=14)
    ws['A2']="Vul per ronde bij elke speler het duo in: 1, 2 of 3. Leeg = speelt niet. Per duo precies 2 spelers. Alleen de gele cellen wijzigen. Zie blad Uitleg."
    ws['A2'].font=F(italic=True,size=10)
    ws['A3']=HOLES; ws['A3'].font=F(bold=True,size=12,color='C00000'); ws.row_dimensions[3].height=22; ws['A3'].alignment=Alignment(vertical='center')
    ws['A4'],ws['B4']='Speler','Hcp'
    for j,s in enumerate(sess):
        c=3+j; r=tm['ronde'].get(str(s))
        ws.cell(4,c,'Finales' if s==plan['fs'] else f'Ronde {s}')
        ws.cell(5,c,'tegenstander volgt' if s==plan['fs'] else ('vrij' if r.get('vrij') else f"wedstr. {r['m']} · tegen {r['tegen']}"))
    last=2+len(sess)
    for c in range(1,last+1):
        for r in (4,5):
            x=ws.cell(r,c); x.font=F(bold=(r==4),color='FFFFFF',size=10 if r==5 else 11); x.fill=KOP; x.alignment=Alignment(wrap_text=True,horizontal='center',vertical='center'); x.border=RAND
    ws.row_dimensions[5].height=42
    op_hcp={p[0]:i//2+1 for i,p in enumerate(sp[:6])}
    in_app={s:{pid:DUO[x] for pid,x in OPS.get(f"t{tm['t']}r{s}",{}).items() if x in DUO} for s in sess}
    dv=DataValidation(type='list',formula1='"1,2,3"',allow_blank=True,showErrorMessage=True,errorTitle='Ongeldig',error='Kies 1, 2 of 3, of laat leeg (speelt niet).')
    ws.add_data_validation(dv)
    r0=6
    for i,(pid,h,nm) in enumerate(sp):
        r=r0+i; ws.cell(r,1,nm).font=F(); hc=ws.cell(r,2,h); hc.font=F(); hc.number_format='0.0'
        for c in (1,2): ws.cell(r,c).border=RAND
        for j,s in enumerate(sess):
            x=ws.cell(r,3+j); x.border=RAND; x.alignment=Alignment(horizontal='center')
            if tm['ronde'].get(str(s),{}).get('vrij'): x.value='–'; x.fill=GRIJS; x.font=F(color='808080')
            else:
                x.value=(in_app[s] or op_hcp).get(pid); x.fill=GEEL; x.font=F(color='0000FF'); x.protection=Protection(locked=False); dv.add(x)
    rl=r0+n-1; rc=rl+2
    for k in (1,2,3): ws.cell(rc+k-1,1,f'Aantal in duo {k}').font=F(italic=True)
    ws.cell(rc+3,1,'Controle').font=F(bold=True)
    for j,s in enumerate(sess):
        c=3+j; col=L(c)
        if tm['ronde'].get(str(s),{}).get('vrij'):
            ws.cell(rc+3,c,'vrij').font=F(color='808080'); continue
        for k in (1,2,3): x=ws.cell(rc+k-1,c,f'=COUNTIF({col}{r0}:{col}{rl},{k})'); x.font=F(); x.alignment=Alignment(horizontal='center')
        x=ws.cell(rc+3,c,f'=IF(AND({col}{rc}=2,{col}{rc+1}=2,{col}{rc+2}=2,COUNTA({col}{r0}:{col}{rl})=6),"OK","Niet goed")'); x.font=F(bold=True); x.alignment=Alignment(horizontal='center')
    rng=f'C{rc+3}:{L(last)}{rc+3}'
    ws.conditional_formatting.add(rng,FormulaRule(formula=[f'C{rc+3}="Niet goed"'],fill=PatternFill('solid',fgColor='F4CCCC'),font=Font(name='Arial',bold=True,color='9C0006')))
    ws.conditional_formatting.add(rng,FormulaRule(formula=[f'C{rc+3}="OK"'],fill=PatternFill('solid',fgColor='D9EAD3'),font=Font(name='Arial',bold=True,color='006100')))
    ro=rc+5; ws.cell(ro,1,'Opmerkingen captain').font=F(bold=True)
    ws.merge_cells(start_row=ro+1,start_column=1,end_row=ro+3,end_column=last)
    x=ws.cell(ro+1,1); x.fill=GEEL; x.alignment=Alignment(wrap_text=True,vertical='top'); x.protection=Protection(locked=False); x.font=F(color='0000FF')
    ws.column_dimensions['A'].width=18; ws.column_dimensions['B'].width=7
    for j in range(len(sess)): ws.column_dimensions[L(3+j)].width=17
    ws.freeze_panes='C6'; ws.protection.sheet=True; ws.protection.formatColumns=False; ws.protection.formatRows=False
    ws.print_options.gridLines=False; ws.page_setup.orientation='landscape'; ws.page_setup.fitToWidth=1; ws.sheet_properties.pageSetUpPr.fitToPage=True
    # Uitleg
    u=wb.create_sheet('Uitleg')
    regels=[(HOLES,True),('',False),('Zo vul je het in',True),
     ('1. Elke kolom is een ronde. Kies in de gele cel bij elke speler 1, 2 of 3: het duo waarin hij of zij speelt.',False),
     ('2. Laat de cel leeg als de speler die ronde niet speelt.',False),
     ('3. Per ronde precies 6 spelers: 2 in duo 1, 2 in duo 2, 2 in duo 3. De regel Controle onderaan wordt dan groen (OK).',False),
     ('4. Duo 1 speelt tegen duo 1 van de tegenstander, enzovoort. Advies: laagste handicaps in duo 1.',False),
     ('5. '+('Grijze kolom = jullie team is die ronde vrij. ' if any(x.get('vrij') for x in tm['ronde'].values()) else '')+'Finales: alleen invullen als jullie de finale halen (of alvast als voorstel).',False),
     ('6. Wijzig namen, handicaps en kopteksten niet; ontbreekt een speler of klopt iets niet, zet het bij Opmerkingen captain.',False),
     ('7. Wijzigingen zet je zelf in de app (Opstelling), of je stuurt dit bestand terug naar de organisator, die ze dan in de app zet.',False),
     ('',False),('Voorbeeld van één ronde (Ronde 2):',True)]
    for i,(t,b) in enumerate(regels,1): u.cell(i,1,t).font=F(bold=b)
    vb=[('Speler','Ronde 2'),('Speler A (hcp 6,8)',1),('Speler B (hcp 9,1)',1),('Speler C (hcp 9,5)',2),('Speler D (hcp 10,0)',2),('Speler E (hcp 10,0)',3),('Speler F (hcp 12,3)',3),('Speler G (hcp 15,9)','leeg = speelt niet')]
    for i,(a,b) in enumerate(vb):
        r=len(regels)+1+i; u.cell(r,1,a).font=F(bold=i==0); u.cell(r,2,b).font=F(bold=i==0,color=None if i==0 else '0000FF')
    u.column_dimensions['A'].width=105; u.column_dimensions['B'].width=20
    # Verborgen gegevens voor het inlezen
    a=wb.create_sheet('_app'); a['A1'],a['B1'],a['C1'],a['D1']='comp',plan['comp'],'team',tm['t']
    a['A2'],a['B2']='eerste_rij',r0
    a['A3']='sessies'; [a.cell(3,2+j,s) for j,s in enumerate(sess)]
    for i,(pid,h,nm) in enumerate(sp): a.cell(5+i,1,pid); a.cell(5+i,2,nm)
    a.sheet_state='hidden'
    wb.save(pad)
for tm in plan['teams']: team_excel(tm,os.path.join(UIT,f"Opstelling {tm['name']}.xlsx"))
print('ok')
