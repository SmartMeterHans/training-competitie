// Backend-controle (QA-blok beveiliging, vóór main). Instelling in qa.config.json onder "backend":
//   { "soort": "supabase", "project": "<id>", "sql": "supabase/", "bekendeMeldingen": ["<lint-naam>: reden", …] }
//   { "soort": "apps-script", "manifest": "src/appsscript.json", "verwacht": {"executeAs": "…", "access": "…"},
//     "toegangscontrole": "src/Code.gs: functienaam" (verplicht bij ANYONE/ANYONE_ANONYMOUS; de functie moet bestaan) }
//   { "soort": "geen", "reden": "…" }
// Supabase: elke SECURITY DEFINER-functie in de SQL-scripts zet search_path; elke tabel in schema public heeft RLS.
//   De adviseurs van Supabase zelf draait Claude met de Supabase-koppeling (get_advisors, security): qa naar-main
//   noemt die stap; alleen meldingen uit bekendeMeldingen mogen.
// Apps Script: wie de implementatie mag openen en als wie hij draait, moet gelijk zijn aan "verwacht" (een wijziging
//   valt zo op), en een open implementatie moet een toegangscontrole op de server hebben.
const fs=require('fs'),path=require('path');

// De hele CREATE FUNCTION-opdracht, tot de ; na de body: SECURITY DEFINER en SET mogen vóór of ná de body staan.
// De body ($tag$ … $tag$) telt niet mee, zodat tekst erin niet als instelling wordt gelezen.
function functieKoppen(tekst){
  const uit=[], re=/create\s+(?:or\s+replace\s+)?function\s+([\w."]+)\s*\(/gi;
  let m;
  while((m=re.exec(tekst))){
    const rest=tekst.slice(m.index), d=rest.match(/\$(\w*)\$/);
    let kop=rest, eind=rest.length;
    if(d){const sluit=rest.indexOf(d[0],d.index+d[0].length);
      if(sluit>0){const na=rest.indexOf(';',sluit+d[0].length);eind=na<0?rest.length:na;kop=rest.slice(0,d.index)+' '+rest.slice(sluit+d[0].length,eind);}}
    else{const na=rest.indexOf(';');eind=na<0?rest.length:na;kop=rest.slice(0,eind);}
    uit.push({naam:m[1],kop});re.lastIndex=m.index+Math.max(eind,1);
  }
  return uit;
}
function controleerSql(bestanden){             // [{naam, tekst}] → fouten
  const fouten=[];
  // RLS over alle scripts samen: een tabel uit script 1 kan in script 2 RLS krijgen.
  const rls=new Set(bestanden.flatMap(({tekst})=>[...tekst.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:"?public"?\.)?"?(\w+)"?\s+enable\s+row\s+level\s+security/gi)].map(m=>m[1].toLowerCase())));
  for(const {naam,tekst} of bestanden){
    for(const f of functieKoppen(tekst))
      if(/security\s+definer/i.test(f.kop)&&!/set\s+search_path/i.test(f.kop)) fouten.push(`${naam}: ${f.naam} is SECURITY DEFINER zonder "set search_path"`);
    for(const m of tekst.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?((?:"?\w+"?\.)?"?\w+"?)\s*\(/gi)){
      const [schema,tabel]=m[1].replace(/"/g,'').toLowerCase().split('.').reduce((a,x,i,all)=>all.length>1?all:['public',x],[]);
      if(schema==='public'&&!rls.has(tabel)) fouten.push(`${naam}: tabel ${tabel} in schema public zonder RLS`);
    }
  }
  return fouten;
}
// toegangscontrole "src/Code.gs: controleerCode_" = de functie moet in dat bestand staan (lees(bestand) → tekst of null),
// zodat een hernoemde of verwijderde controle opvalt. Vrije tekst zonder ":" wordt alleen getoond.
function controleerAppsScript(manifest,B,lees=()=>null){
  const fouten=[], w=manifest.webapp;
  if(!w) return fouten;
  for(const k of ['executeAs','access']) if(!B.verwacht||w[k]!==B.verwacht[k]) fouten.push(`webapp.${k} is "${w[k]}", verwacht "${(B.verwacht||{})[k]}" (wijziging van toegang: eerst Hans vragen, dan backend.verwacht aanpassen)`);
  if(/^ANYONE/.test(w.access||'')&&!B.toegangscontrole) fouten.push('implementatie is voor iedereen open, maar backend.toegangscontrole (waar de server de code controleert) ontbreekt');
  const m=(B.toegangscontrole||'').match(/^([^:\s]+):\s*([\w$]+)/);
  if(m){const t=lees(m[1]);
    if(t===null) fouten.push(`toegangscontrole: ${m[1]} niet gevonden`);
    else if(!new RegExp('function\\s+'+m[2].replace(/\$/g,'\\$')+'\\s*\\(').test(t)) fouten.push(`toegangscontrole: functie ${m[2]} staat niet (meer) in ${m[1]}`);}
  return fouten;
}
function instellingFout(B){
  if(!B) return 'qa.config.json mist sectie "backend" (soort supabase, apps-script of geen)';
  if(!['supabase','apps-script','geen'].includes(B.soort)) return 'backend.soort moet supabase, apps-script of geen zijn';
  if(B.soort==='geen'&&!B.reden) return 'backend.reden ontbreekt';
  if(B.soort==='supabase'&&!B.project) return 'backend.project ontbreekt';
  if(B.soort==='apps-script'&&!B.manifest) return 'backend.manifest ontbreekt';
  return '';
}
// Wat Claude zelf nog moet doen (qa naar-main noemt het).
function opdrachtVoorClaude(B){
  if(B&&B.soort==='supabase') return `Supabase-adviseurs: get_advisors (type security) voor project ${B.project}; alleen bekende meldingen mogen (${(B.bekendeMeldingen||[]).map(m=>m.split(':')[0]).join(', ')||'geen'}). Nieuwe melding = eerst oplossen of aan Hans voorleggen.`;
  return '';
}
module.exports={controleerSql,controleerAppsScript,instellingFout,opdrachtVoorClaude};

if(require.main===module){
  const qa=require('./qa'), B=qa.cfg().backend, fout=instellingFout(B);
  if(fout){console.error('Backend: '+fout);process.exit(1);}
  let fouten=[];
  if(B.soort==='geen'){console.log('Backend: geen ('+B.reden+').');process.exit(0);}
  if(B.soort==='supabase'){
    const map=path.join(qa.root(),B.sql||'supabase');
    const bestanden=fs.existsSync(map)?fs.readdirSync(map).filter(f=>f.endsWith('.sql')).map(f=>({naam:path.join(B.sql||'supabase',f),tekst:fs.readFileSync(path.join(map,f),'utf8')})):[];
    fouten=controleerSql(bestanden);
    console.log(`Backend Supabase: ${bestanden.length} SQL-scripts gecontroleerd.`);
    console.log('  Nog door Claude: '+opdrachtVoorClaude(B));
  }
  if(B.soort==='apps-script'){
    const p=path.join(qa.root(),B.manifest);
    if(!fs.existsSync(p)) fouten.push(B.manifest+' ontbreekt');
    else fouten=controleerAppsScript(JSON.parse(fs.readFileSync(p,'utf8')),B,f=>{const q=path.join(qa.root(),f);return fs.existsSync(q)?fs.readFileSync(q,'utf8'):null;});
    if(!fouten.length) console.log(`Backend Apps Script: toegang ${B.verwacht.access}, draait als ${B.verwacht.executeAs}; toegangscontrole: ${B.toegangscontrole||'n.v.t.'}.`);
  }
  if(fouten.length){for(const f of fouten) console.error('  FOUT: '+f);process.exit(1);}
  console.log('Backend-controle geslaagd.');
}
