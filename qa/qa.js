// QA-Center: draait de controles uit qa.config.json in logische blokken.
// Gebruik:  node qa/qa.js <blok>        bijv. snel, volledig, publiceren, handleiding
//           node qa/qa.js auto          kiest de blokken op grond van wat er is gewijzigd t.o.v. origin/main
//           node qa/qa.js lijst         toont de blokken, wanneer ze horen en welke skills erbij horen
//   --stil  alleen de samenvatting (voor de hook)
// Het resultaat per blok komt in qa/.laatste.json (niet in git), met de commit waarop het draaide.
// Uitbreiden: voeg in qa.config.json een controle of regel toe; deze runner hoeft niet te veranderen.
const {spawnSync}=require('child_process');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'..'), CONFIG=path.join(ROOT,'qa.config.json'), LAATSTE=path.join(__dirname,'.laatste.json');
const cfg=()=>JSON.parse(fs.readFileSync(CONFIG,'utf8'));
const sh=(cmd,opts={})=>spawnSync(cmd,{shell:true,cwd:ROOT,encoding:'utf8',...opts});
const git=args=>{const r=sh('git '+args);return r.status===0?r.stdout.trim():'';};

// Gewijzigde bestanden t.o.v. origin/main (commits op de branch plus niet-gecommitte wijzigingen).
function gewijzigd(basis='origin/main'){
  const uit=[git(`diff --name-only ${basis}...HEAD`),git('diff --name-only HEAD'),git('ls-files --others --exclude-standard')].join('\n');
  return [...new Set(uit.split('\n').map(s=>s.trim()).filter(Boolean))];
}
// Welke blokken en aandachtspunten volgen uit de gewijzigde bestanden (regels in qa.config.json).
function kiesBlokken(bestanden,c=cfg()){
  const blokken=['snel'], letOp=[], redenen=[];
  const tekst=f=>(c.alleenTekst||[]).some(x=>f.endsWith(x));   // bijv. .md: vraagt geen zware tests
  for(const r of c.regels||[]){
    const raak=bestanden.filter(f=>!tekst(f)&&r.paden.some(p=>p.endsWith('/')?f.startsWith(p):f===p));
    if(!raak.length) continue;
    if(r.blok&&!blokken.includes(r.blok)){blokken.push(r.blok);redenen.push(`${r.blok}: ${r.reden} (${raak.slice(0,3).join(', ')}${raak.length>3?', …':''})`);}
    if(r.let_op) letOp.push(r.let_op);
  }
  return {blokken,letOp,redenen};
}
// Een blok draaien, met de blokken uit "ook" eerst. Geeft true als alles slaagde.
function draai(naam,{stil=false,gedaan=new Set()}={}){
  const c=cfg(), b=c.blokken[naam]; if(!b) throw new Error(`Onbekend blok: ${naam}. Kies uit: ${Object.keys(c.blokken).join(', ')}.`);
  let ok=true;
  for(const o of b.ook||[]) if(!gedaan.has(o)) ok=draai(o,{stil,gedaan})&&ok;
  gedaan.add(naam);
  if(!stil) console.log(`\n== QA ${naam} ==  ${b.wanneer}`);
  const fouten=[];
  for(const k of b.controles){
    if(k.overslaanAls&&sh(k.overslaanAls,{stdio:'ignore'}).status===0){if(!stil)console.log(`  -  ${k.naam} (al in orde)`);continue;}
    const t0=Date.now(), r=sh(k.cmd), s=((Date.now()-t0)/1000).toFixed(1);
    if(r.status===0){if(!stil)console.log(`  ✓  ${k.naam} (${s} s)`);}
    else{fouten.push(k.naam);if(stil)continue;console.log(`  ✗  ${k.naam} (${s} s): ${k.cmd}`);console.log(((r.stdout||'')+(r.stderr||'')).trim().split('\n').slice(-12).map(l=>'     '+l).join('\n'));}
  }
  const res={ok:ok&&!fouten.length,fouten,commit:git('rev-parse HEAD'),schoon:!git('status --porcelain'),tijd:new Date().toISOString()};
  let alles={};try{alles=JSON.parse(fs.readFileSync(LAATSTE,'utf8'));}catch(e){}
  alles[naam]=res;fs.writeFileSync(LAATSTE,JSON.stringify(alles,null,2));
  if(!stil){
    console.log(res.ok?`  => ${naam}: geslaagd`:`  => ${naam}: MISLUKT (${fouten.join(', ')||'zie hierboven'})`);
    for(const s of b.skills||[]) console.log(`  Skill: ${s}`);
    if(b.daarna) console.log(`  Daarna: ${b.daarna}`);
  }
  return res.ok;
}
// Laatste resultaat van een blok (voor de hook): {ok, commit, schoon, …} of null.
function laatste(naam){try{return JSON.parse(fs.readFileSync(LAATSTE,'utf8'))[naam]||null;}catch(e){return null;}}

module.exports={gewijzigd,kiesBlokken,draai,laatste,cfg};

if(require.main===module){
  const args=process.argv.slice(2), stil=args.includes('--stil'), wat=args.find(a=>!a.startsWith('--'))||'lijst';
  if(wat==='lijst'){
    const c=cfg();console.log(`QA-Center voor ${c.app}. Blokken:`);
    for(const [n,b] of Object.entries(c.blokken)) console.log(`- ${n}: ${b.wanneer}${b.skills?' Skills: '+b.skills.join('; ')+'.':''}`);
    console.log('Automatisch kiezen: node qa/qa.js auto');process.exit(0);
  }
  if(wat==='auto'){
    const f=gewijzigd(), k=kiesBlokken(f);
    console.log(`Gewijzigd t.o.v. origin/main: ${f.length} bestand(en). Blokken: ${k.blokken.join(', ')}.`);
    for(const r of k.redenen) console.log('  Reden: '+r);
    for(const l of k.letOp) console.log('  Let op: '+l);
    const gedaan=new Set();let ok=true;for(const b of k.blokken) ok=draai(b,{stil,gedaan})&&ok;
    process.exit(ok?0:1);
  }
  process.exit(draai(wat,{stil})?0:1);
}
