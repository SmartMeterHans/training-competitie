// Maakt invoer voor maak_excel.py uit de documenten van één competitie.
// Invoer: docs.json = {"config/main": {...}, "rosters/t1": {"players": [...]}, ...}
//   (uit Supabase: select jsonb_object_agg(path, data) from tc_private.cdocs where comp_id = '<id>';)
// Uitvoer in <uitmap>: plan.json (per team de tegenstander per ronde, plus alle wedstrijden), rosters.json (per team [id, hcp, naam])
// en opstellingen.json (de opstellingen die nu in de app staan; leeg als docs.json geen lineups/ bevat).
// Gebruik: node tools/opstelling/plan.js <docs.json> <competitie-id> <uitmap> [titel]   (titel: bijvoorbeeld met seizoen)
// Het speelschema komt uit de app zelf (buildPlan via tests/lib.js), dus de wedstrijdnummers kloppen met de app.
const fs=require('fs'),path=require('path');
const {pick}=require('../../tests/lib');
const {normCfg,planVan,faseNaam}=pick(['normCfg','planVan','buildPlan','rondsysteem','pouleGroups','POULES','finalsFor','faseNaam']);
const [docsPad,comp,uit,titel]=process.argv.slice(2);
if(!docsPad||!comp||!uit){console.error('Gebruik: node tools/opstelling/plan.js <docs.json> <competitie-id> <uitmap> [titel]');process.exit(1);}
const docs=JSON.parse(fs.readFileSync(docsPad,'utf8'));
const c=normCfg(docs['config/main']), P=planVan(c), naam=t=>c.teams[t-1].name;
const plan={comp,name:titel||c.name,nSess:P.nSess,fs:P.fs,teams:c.teams.map((x,i)=>({t:i+1,name:x.name,poule:x.poule||'',ronde:{}}))};
for(const m of P.matches) if(!m.fase){plan.teams[m.L-1].ronde[m.s]={m:m.m,tegen:naam(m.R)};plan.teams[m.R-1].ronde[m.s]={m:m.m,tegen:naam(m.L)};}
for(const [r,ts] of Object.entries(P.byes)) for(const t of ts) plan.teams[t-1].ronde[r]={vrij:true};
// Een kleinere poule is eerder klaar: ook die rondes zijn vrij.
for(const t of plan.teams) for(let r=1;r<=P.nSess;r++) if(r!==P.fs&&!t.ronde[r]) t.ronde[r]={vrij:true};
plan.wedstrijden=P.matches.map(m=>({m:m.m,s:m.s,ronde:c.sessions[m.s-1].label,poule:m.p||'',naam:m.fase?faseNaam(m):`${naam(m.L)} – ${naam(m.R)}`,finale:!!m.fase}));
plan.vrij=Object.fromEntries(Object.entries(P.byes).map(([r,ts])=>[r,ts.map(naam)]));
const opstellingen=Object.fromEntries(Object.entries(docs).filter(([p])=>p.startsWith('lineups/')).map(([p,d])=>[p.slice(8),d.assign||{}]));
const rosters={};
for(let t=1;t<=c.teams.length;t++) rosters['t'+t]=((docs['rosters/t'+t]||{}).players||[]).map(p=>[p.id,p.hcp===''?null:p.hcp,p.name]);
fs.mkdirSync(uit,{recursive:true});
fs.writeFileSync(path.join(uit,'plan.json'),JSON.stringify(plan));
fs.writeFileSync(path.join(uit,'rosters.json'),JSON.stringify(rosters));
fs.writeFileSync(path.join(uit,'opstellingen.json'),JSON.stringify(opstellingen));
console.log(`${c.name}: ${c.teams.length} teams, ${P.nSess} rondes (incl. finales) -> ${uit}`);
