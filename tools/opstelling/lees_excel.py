# Leest teruggestuurde opstellingsbestanden en maakt lineup-documenten voor de app (regel 'vrij': 1/2/3 -> A/B/C).
# Gebruik: python3 tools/opstelling/lees_excel.py <bestand.xlsx> [...]  ->  lineups.json (of $UIT) + verslag per team en ronde.
import sys,json,os
from openpyxl import load_workbook
# Met VAN=<opstellingen.json van het maken van de Excels> komen alleen rondes mee die de captain in de Excel heeft gewijzigd;
# zo zet een teruggestuurd bestand geen oude opstelling terug over een latere wijziging in de app.
LET={1:'A',2:'B',3:'C'}
VAN=json.load(open(os.environ['VAN'],encoding='utf-8')) if os.environ.get('VAN') else None
if VAN is None: print('LET OP: zonder VAN=<opstellingen.json> komen ook ongewijzigde rondes mee; die kunnen nieuwere wijzigingen in de app overschrijven.')
docs={}; fout=0
for pad in sys.argv[1:]:
    wb=load_workbook(pad,data_only=False); ws=wb['Opstelling']; a=wb['_app']
    comp,t,r0=a['B1'].value,a['D1'].value,a['B2'].value
    sess=[c.value for c in a[3][1:] if c.value is not None]
    ids=[(a.cell(5+i,1).value,a.cell(5+i,2).value) for i in range(20) if a.cell(5+i,1).value]
    print(f"\n{ws['A1'].value}  ({pad.split('/')[-1]}, comp {comp}, team {t})")
    for i,(pid,nm) in enumerate(ids):
        if ws.cell(r0+i,1).value!=nm: print(f"  LET OP: rij {r0+i} heet '{ws.cell(r0+i,1).value}', verwacht '{nm}'"); fout+=1
    for j,s in enumerate(sess):
        kol=[ws.cell(r0+i,3+j).value for i in range(len(ids))]
        if any(v=='–' for v in kol): print(f"  {ws.cell(4,3+j).value}: vrij"); continue
        assign={}; bad=[]
        for (pid,nm),v in zip(ids,kol):
            if v in (None,''): continue
            try: k=int(str(v).strip())
            except ValueError: bad.append(f'{nm}={v}'); continue
            if k not in LET: bad.append(f'{nm}={v}'); continue
            assign[pid]=LET[k]
        tel=[list(assign.values()).count(x) for x in 'ABC']
        ok=not bad and tel==[2,2,2]
        namen=lambda x:' + '.join(nm for pid,nm in ids if assign.get(pid)==x)
        print(f"  {ws.cell(4,3+j).value}: {'OK' if ok else 'NIET GOED'}  duo1 {namen('A')} | duo2 {namen('B')} | duo3 {namen('C')}"+(f"  ongeldig: {', '.join(bad)}" if bad else '')+('' if ok else f'  (aantallen {tel})'))
        if ok and VAN is not None and VAN.get(f't{t}r{s}')==assign: print('    ongewijzigd, wordt niet ingevoerd')
        elif ok: docs[f'lineups/t{t}r{s}']={'assign':assign}
        elif assign or bad: fout+=1
    opm=ws.cell(r0+len(ids)+7,1).value
    if opm: print(f"  Opmerking captain: {opm}")
UIT=os.environ.get('UIT','lineups.json'); json.dump({'comp':comp,'docs':docs},open(UIT,'w'),ensure_ascii=False)
# SQL om de goedgekeurde opstellingen in één transactie in te voeren (pas na akkoord en back-up uitvoeren).
q=lambda x:"'"+str(x).replace("'","''")+"'"
with open(os.path.splitext(UIT)[0]+'.sql','w') as f:
    f.write('begin;\n')
    for p,v in sorted(docs.items()):
        f.write(f"insert into tc_private.cdocs (comp_id, path, data, updated_at) values ({q(comp)}, {q(p)}, {q(json.dumps(v))}::jsonb, now())\n  on conflict (comp_id, path) do update set data = excluded.data, updated_at = now();\n")
    f.write(f"update tc_private.competitions set version = version + 1 where id = {q(comp)};\ncommit;\n")
print(f"\n{len(docs)} opstellingen klaar, {fout} punt(en) om na te kijken.")
