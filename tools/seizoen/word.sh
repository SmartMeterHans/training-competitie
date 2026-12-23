#!/usr/bin/env bash
# Maakt van README.md en mails.md één Word-document. Vereist pandoc en python-docx. Gebruik: bash tools/seizoen/word.sh <uitvoer.docx>
set -euo pipefail
uit="${1:?Gebruik: bash tools/seizoen/word.sh <uitvoer.docx>}"
map="$(cd "$(dirname "$0")" && pwd)"
# Verwijzingen naar bestanden in de repository worden gewone tekst; in Word leiden ze nergens heen.
{ cat "$map/README.md"; echo; cat "$map/mails.md"; } \
  | sed -E 's/\[([^]]+)\]\((mails\.md|voorbeeld-import\.csv|\.\.\/opstelling\/README\.md)\)/\1/g' \
  | pandoc -f gfm -t docx -M lang=nl-NL -o "$uit"
python3 - "$uit" <<'PY'
import sys
from docx import Document
from docx.oxml.ns import qn
from docx.shared import Cm,Pt
d=Document(sys.argv[1])
for s in d.sections: s.page_width,s.page_height=Cm(21),Cm(29.7); s.left_margin=s.right_margin=Cm(2); s.top_margin=s.bottom_margin=Cm(1.8)
for st in d.styles:
    if st.type==1 and st.name in ('Normal','Body Text','First Paragraph','Compact'):
        st.font.name='Calibri'; st.font.size=Pt(10.5); st.element.get_or_add_rPr().get_or_add_rFonts().set(qn('w:hAnsi'),'Calibri')
for p in d.paragraphs:
    if p.style.name=='Heading 1' and p.text.startswith('Mails'): p.paragraph_format.page_break_before=True
BREED={3:(5,8,4),4:(3.2,2.8,7.5,3.5)}  # kolommen in cm, samen 17
for t in d.tables:
    pr=t._tbl.tblPr; pr.remove(pr.find(qn('w:tblW'))); t.autofit=False
    rand=pr.makeelement(qn('w:tblBorders'),{})
    for k in ('top','left','bottom','right','insideH','insideV'): rand.append(rand.makeelement(qn('w:'+k),{qn('w:val'):'single',qn('w:sz'):'4',qn('w:color'):'BFBFBF'}))
    pr.find(qn('w:tblLayout')).addprevious(rand)
    for k,b in zip(t.columns,BREED[len(t.columns)]): k.width=Cm(b)
    for i,r in enumerate(t.rows):
        for c,b in zip(r.cells,BREED[len(t.columns)]):
            c.width=Cm(b)
            for x in c.paragraphs[0].runs if i==0 else []: x.bold=True
        r._tr.get_or_add_trPr().append(r._tr.makeelement(qn('w:cantSplit'),{}))
d.core_properties.title='Draaiboek wintercompetitie'; d.core_properties.author=''
d.save(sys.argv[1])
PY
echo "ok: $uit"
