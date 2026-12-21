// Een les telt pas als afgehandeld als er een test bij zit die de fout opnieuw vangt (regel Hans 21-12-2026).
// Leest de tabel in qa/LESSEN.md (kolom "Borging") en eist voor elke les vanaf nummer lessen.testVanaf
// (qa.config.json) een `pad` naar een bestaand bestand in tests/, qa/ of een ander pad uit lessen.testMappen,
// dat ook echt in een blok draait (pad in een controle, of in een map uit lessen.draaiendeMappen).
// Oudere lessen zonder test: alleen een telling (waarschuwing). Zonder lessen.testVanaf: alleen de telling
// (qa.js meldt dat testVanaf ontbreekt; verplicht zodra de eis van toolbox 1.5 geldt). Gebruik: node "<qa>/lessen.js"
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
// draait(pad): wordt de test ook echt gedraaid? Standaard ja; vanuit qa.config.json: het pad staat in een controle
// van een blok, of in een map uit lessen.draaiendeMappen (bijv. "tests/" als tools/test.js die hele map draait).
function controleer(tekst,bestaat,{testVanaf=1,testMappen=['tests/','qa/','test/'],draait=()=>true}={}){
  const {fout,lessen}=lees(tekst), fouten=[], zonder=[];
  if(fout) return {fouten:[fout],zonder};
  for(const l of lessen){
    const kandidaten=l.paden.filter(p=>testMappen.some(m=>p.startsWith(m))&&bestaat(p));
    if(kandidaten.some(draait)) continue;
    if(l.nr<testVanaf){zonder.push(l.nr);continue;}
    fouten.push(kandidaten.length
      ?`les ${l.nr}: test ${kandidaten.join(', ')} draait in geen enkel blok; zet hem in een controle van qa.config.json (of de map in lessen.draaiendeMappen)`
      :`les ${l.nr}: geen bestaande test in "Borging" (${l.borging||'leeg'}); zet er een \`pad\` naar de test bij`);
  }
  return {fouten,zonder};
}
// Draait de test in een blok? Het pad komt voor in een controle of in rechten.adapter, of ligt in een map uit draaiendeMappen.
function draaitVolgensConfig(c){
  // {qa} in een controle is de map van het QA-Center: in een app met een kopie is dat qa/.
  const cmds=[...Object.values(c.blokken||{}).flatMap(b=>(b.controles||[]).map(k=>k.cmd||'')),(c.rechten||{}).adapter||''].join('\n').replace(/\{qa\}/g,'qa'), mappen=(c.lessen||{}).draaiendeMappen||[];
  return p=>cmds.includes(p)||mappen.some(m=>p.startsWith(m));
}
module.exports={lees,controleer,draaitVolgensConfig};

if(require.main===module){
  const qa=require('./qa'), L=qa.cfg().lessen||{}, p=path.join(qa.root(),L.bestand||'qa/LESSEN.md');
  if(!fs.existsSync(p)){console.log('Lessen: geen '+(L.bestand||'qa/LESSEN.md')+'.');process.exit(0);}
  const ingesteld=Number.isFinite(L.testVanaf);
  const {fouten,zonder}=controleer(fs.readFileSync(p,'utf8'),f=>fs.existsSync(path.join(qa.root(),f)),{...L,testVanaf:ingesteld?L.testVanaf:Infinity,draait:draaitVolgensConfig(qa.cfg())});
  if(zonder.length) console.log(`  let op: ${zonder.length} oudere les(sen) zonder test (${zonder.join(', ')}); bij de volgende wijziging eraan een test toevoegen.`);
  // Zonder testVanaf (eis van 1.5 nog niet ingesteld) is een fout in de tabel alleen een waarschuwing.
  if(fouten.length&&!ingesteld){for(const f of fouten) console.log('  let op: '+f);process.exit(0);}
  if(fouten.length){for(const f of fouten) console.error('  FOUT: '+f);process.exit(1);}
  console.log(ingesteld?'Lessen: elke les vanaf '+L.testVanaf+' heeft een test.':'Lessen: lessen.testVanaf niet ingesteld; alleen geteld.');
}
