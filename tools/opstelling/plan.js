// Maakt invoer voor maak_excel.py uit de documenten van één competitie.
// Invoer: docs.json = {"config/main": {...}, "rosters/t1": {"players": [...]}, ...}
//   (uit Supabase: select jsonb_object_agg(path, data) from tc_private.cdocs where comp_id = '<id>';)
// Uitvoer in <uitmap>: plan.json (per team de tegenstander per ronde) en rosters.json (per team [id, hcp, naam]).
// Gebruik: node tools/opstelling/plan.js <docs.json> <competitie-id> <uitmap>
// Het speelschema komt uit de app zelf (buildPlan via tests/lib.js), dus de wedstrijdnummers kloppen met de app.
const fs=require('fs'),path=require('path');
const {pick}=require('../../tests/lib');
const {normCfg,planVan}=pick(['normCfg','planVan','buildPlan','rondsysteem','pouleGroups','POULES','finalsFor']);
const [docsPad,comp,uit]=process.argv.slice(2);
if(!docsPad||!comp||!uit){console.error('Gebruik: node tools/opstelling/plan.js <docs.json> <competitie-id> <uitmap>');process.exit(1);}
const docs=JSON.parse(fs.readFileSync(docsPad,'utf8'));
const c=normCfg(docs['config/main']), P=planVan(c), naam=t=>c.teams[t-1].name;
const plan={comp,name:c.name,nSess:P.nSess,fs:P.fs,teams:c.teams.map((x,i)=>({t:i+1,name:x.name,poule:x.poule||'',ronde:{}}))};
for(const m of P.matches) if(!m.fase){plan.teams[m.L-1].ronde[m.s]={m:m.m,tegen:naam(m.R)};plan.teams[m.R-1].ronde[m.s]={m:m.m,tegen:naam(m.L)};}
for(const [r,ts] of Object.entries(P.byes)) for(const t of ts) plan.teams[t-1].ronde[r]={vrij:true};
const rosters={};
for(let t=1;t<=c.teams.length;t++) rosters['t'+t]=((docs['rosters/t'+t]||{}).players||[]).map(p=>[p.id,p.hcp===''?null:p.hcp,p.name]);
fs.mkdirSync(uit,{recursive:true});
fs.writeFileSync(path.join(uit,'plan.json'),JSON.stringify(plan));
fs.writeFileSync(path.join(uit,'rosters.json'),JSON.stringify(rosters));
console.log(`${c.name}: ${c.teams.length} teams, ${P.nSess} rondes (incl. finales) -> ${uit}`);
