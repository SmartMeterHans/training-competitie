"""Herbruikbare hulpjes om een bestaande Word-handleiding bij te werken met python-docx,
zonder de opmaak van het document te verliezen.

Tekst met **vet** wordt als vetgedrukte runs gezet; de alinea-opmaak (pPr) blijft staan.
"""
import copy, re
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn


def find(doc, start):
    """Eerste alinea waarvan de tekst begint met `start` (foutmelding als hij ontbreekt)."""
    for p in doc.paragraphs:
        if p.text.strip().startswith(start):
            return p
    raise KeyError('alinea niet gevonden: ' + start)


def set_text(p, text, keep_label=False):
    """Vervang de tekst van alinea p; **...** wordt vet.
    keep_label=True houdt de eerste run (bijv. een gekleurd "Tip: ") en vervangt alleen de rest."""
    for r in list(p.runs)[1 if keep_label else 0:]:
        r._r.getparent().remove(r._r)
    for i, part in enumerate(re.split(r'\*\*', text)):
        if part:
            p.add_run(part).bold = bool(i % 2) or None
    return p


def insert_after(p, text=None, like=None, keep_label=False):
    """Nieuwe alinea na p, met de opmaak van `like` (standaard p zelf)."""
    src = like if like is not None else p
    new = copy.deepcopy(src._p)
    p._p.addnext(new)
    from docx.text.paragraph import Paragraph
    np = Paragraph(new, p._parent)
    if text is not None:
        set_text(np, text, keep_label)
    return np


def remove(p):
    p._p.getparent().remove(p._p)


def image(p, path, width_cm, caption=None):
    """Maak van plaatsaanduiding p een gecentreerde afbeelding, met optioneel een onderschrift."""
    pPr = p._p.get_or_add_pPr()
    for tag in ('w:pBdr', 'w:shd'):
        el = pPr.find(qn(tag))
        if el is not None:
            pPr.remove(el)
    for r in list(p.runs):
        r._r.getparent().remove(r._r)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = bool(caption)
    p.add_run().add_picture(path, width=Cm(width_cm))
    if caption:
        c = insert_after(p)
        for r in list(c.runs):
            r._r.getparent().remove(r._r)
        c.paragraph_format.keep_with_next = False
        run = c.add_run(caption)
        run.italic = True
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor(0x66, 0x66, 0x66)
        c.paragraph_format.space_before = Pt(2)
        c.paragraph_format.space_after = Pt(12)
        return c
    return p


def cell(table, row, col, text):
    """Zet de tekst van een tabelcel (eerste alinea), **...** wordt vet."""
    c = table.rows[row].cells[col]
    for extra in c.paragraphs[1:]:
        remove(extra)
    set_text(c.paragraphs[0], text)


def add_row(table, texts, after=None):
    """Nieuwe rij (kopie van rij `after`, standaard de laatste) met de gegeven celteksten."""
    src = table.rows[after if after is not None else -1]._tr
    new = copy.deepcopy(src)
    src.addnext(new)
    idx = list(table._tbl.tr_lst).index(new)
    for i, t in enumerate(texts):
        cell(table, idx, i, t)
    return idx


def table_after(doc, p):
    """De eerste tabel die in het document na alinea p komt."""
    body = doc.element.body
    seen = False
    for el in body.iterchildren():
        if el is p._p:
            seen = True
        elif seen and el.tag == qn('w:tbl'):
            for t in doc.tables:
                if t._tbl is el:
                    return t
    raise KeyError('geen tabel na: ' + p.text[:40])


def update_fields_on_open(doc):
    """Laat Word bij openen vragen om velden (zoals de inhoudsopgave) bij te werken."""
    from docx.oxml import OxmlElement
    s = doc.settings.element
    el = s.find(qn('w:updateFields'))
    if el is None:
        el = OxmlElement('w:updateFields')
        after = ('hdrShapeDefaults', 'footnotePr', 'endnotePr', 'compat', 'docVars', 'rsids', 'mathPr', 'attachedSchema',
                 'themeFontLang', 'clrSchemeMapping', 'doNotIncludeSubdocsInStats', 'doNotAutoCompressPictures', 'forceUpgrade',
                 'captions', 'readModeInkLockDown', 'smartTagType', 'schemaLibrary', 'shapeDefaults', 'doNotEmbedSmartTags',
                 'decimalSymbol', 'listSeparator')
        nxt = next((c for c in s if any(c.tag == qn('w:' + a) for a in after)), None)
        nxt.addprevious(el) if nxt is not None else s.append(el)  # schemavolgorde van CT_Settings
    el.set(qn('w:val'), 'true')
