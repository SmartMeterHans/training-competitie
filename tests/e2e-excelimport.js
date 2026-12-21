// E2E Excel-import: de meegeleverde SheetJS (vendor/, met integrity) laadt in de browser en leest een .xlsx.
// Fictieve namen; volledige namen worden in de browser verkort, er gaat niets naar de database (alleen het voorbeeld).
const {open,login,tab,fail,done,ADMIN}=require('./browser');
const fs=require('fs'),os=require('os'),path=require('path');
const XLSX=require('../vendor/xlsx-0.20.3.full.min.js');
(async()=>{
  const rows=[['Competitie','Voornaam','Achternaam','Handicap','Team'],
    ['Testimport','Piet','Testmans','12,4','Team Noord'],['Testimport','Klaas','Voorbeeld','20','Team Zuid']];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'Blad1');
  const f=path.join(os.tmpdir(),'e2e-import.xlsx');fs.writeFileSync(f,XLSX.write(wb,{type:'buffer',bookType:'xlsx'}));
  const t=await open();
  await login(t.pg,ADMIN,'Beheer aan');await tab(t.pg,'beheer');
  await t.pg.setInputFiles('#imp-sheet',f);await t.pg.waitForTimeout(2000);
  const txt=await t.pg.innerText('body');
  if(!await t.pg.evaluate(()=>!!window.XLSX)) fail('SheetJS niet geladen (integrity of pad fout?)');
  if(!txt.includes('e2e-import.xlsx')||!txt.includes('Testimport')) fail('importvoorbeeld niet getoond');
  if(txt.includes('Testmans')) fail('volledige achternaam niet verkort');
  if(t.errs.length) fail('fouten in de pagina: '+t.errs.join('; '));
  fs.unlinkSync(f);
  await done(t,'E2E Excel-import (SheetJS uit vendor/, met integrity) geslaagd.');
})().catch(e=>{fail(String(e));process.exit(1);});
