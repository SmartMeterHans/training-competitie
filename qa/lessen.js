// Een les telt pas als afgehandeld als er een test bij zit die de fout opnieuw vangt (regel Hans 21-12-2026).
// Leest de tabel in qa/LESSEN.md (kolom "Borging") en eist voor elke les vanaf nummer lessen.testVanaf
// (qa.config.json) een `pad` naar een bestaand bestand in tests/, qa/ of een ander pad uit lessen.testMappen,
// én dat die test de les noemt ("les 7" in een opmerking bij de controle): zo is te zien welke test de fout vangt,
// en valt het op als iemand die controle weghaalt.
// Oudere lessen zonder test: alleen een telling (waarschuwing). Gebruik: node "<qa>/lessen.js"
const fs=require('fs'),path=require('path');

// Kern (testbaar): tekst van LESSEN.md → [{nr, borging, paden}]
function lees(tekst){
  const regels=tekst.split(/\r?\n/).filter(l=>/^\|/.test(l));
  const kop=(regels[0]||'').split('|').map(s=>s.trim().toLowerCase());
  const ib=kop.indexOf('borging'), uit=[];
  if(ib<0) return {fout:'geen kolom "Borging" in de tabel',lessen:[]};
  for(const r of regels.slice(1)){
    const c=r.split('|').map(s=>s.trim()), nr=parseInt(c[1],10);
    if(!Number.isFinite(nr)) continue;
    const borging=c[ib]||'';
    uit.push({nr,borging,paden:[...borging.matchAll(/`([^`\s]+\.[a-z]{1,5})`/gi)].map(m=>m[1])});
  }
  return {lessen:uit};
}
// inhoud(pad) → tekst van het bestand, of null als het niet bestaat.
const noemtLes=(tekst,nr)=>new RegExp(`\\bles\\s*#?\\s*${nr}\\b`,'i').test(tekst||'');
function controleer(tekst,inhoud,{testVanaf=1,testMappen=['tests/','qa/','test/']}={}){
  const {fout,lessen}=lees(tekst), fouten=[], zonder=[];
  if(fout) return {fouten:[fout],zonder};
  for(const l of lessen){
    const tests=l.paden.filter(p=>testMappen.some(m=>p.startsWith(m))&&inhoud(p)!==null);
    if(tests.some(p=>noemtLes(inhoud(p),l.nr))) continue;
    if(l.nr<testVanaf){zonder.push(l.nr);continue;}
    fouten.push(tests.length
      ?`les ${l.nr}: ${tests.join(', ')} noemt "les ${l.nr}" niet; zet bij de controle die de fout vangt een opmerking "les ${l.nr}"`
      :`les ${l.nr}: geen bestaande test in "Borging" (${l.borging||'leeg'}); zet er een \`pad\` naar de test bij`);
  }
  return {fouten,zonder};
}
module.exports={lees,controleer};

if(require.main===module){
  const qa=require('./qa'), L=qa.cfg().lessen||{}, p=path.join(qa.root(),L.bestand||'qa/LESSEN.md');
  if(!fs.existsSync(p)){console.log('Lessen: geen '+(L.bestand||'qa/LESSEN.md')+'.');process.exit(0);}
  const lees=f=>{const q=path.join(qa.root(),f);return fs.existsSync(q)&&fs.statSync(q).isFile()?fs.readFileSync(q,'utf8'):null;};
  const {fouten,zonder}=controleer(fs.readFileSync(p,'utf8'),lees,L);
  if(zonder.length) console.log(`  let op: ${zonder.length} oudere les(sen) zonder test (${zonder.join(', ')}); bij de volgende wijziging eraan een test toevoegen.`);
  if(fouten.length){for(const f of fouten) console.error('  FOUT: '+f);process.exit(1);}
  console.log('Lessen: elke les vanaf '+(L.testVanaf||1)+' heeft een test.');
}
