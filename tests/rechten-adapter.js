// Adapter voor de rechtentest per rol (QA-Center, qa/rechten.js; gevallen in qa.config.json onder "rechten").
// Probeert elke actie echt uit tegen de lokale testdatabase (tests/setup-db.sh), via dezelfde functies die de app
// aanroept (tc_state, tc_put, tc_import, tc_admin als rol anon). Kijkt daarna in de database of de wijziging er
// echt staat: tc_put met de invoercode geeft bij config/main geen fout, maar neemt alleen captain-velden over.
// Elke actie draait op een verse testcompetitie "qa-rechten" (met kijkcode) en "qa-ander"; de competitie "test"
// van de andere tests blijft ongemoeid. Alleen verzonnen codes en namen.
// Invoer (stdin): {"gevallen":[{rol,actie}]}  Uitvoer (stdout): [{"toegestaan":true|false} | {"fout":"..."}]
const {execFileSync}=require('child_process');const {call}=require('./srv');
const COMP='qa-rechten', ANDER='qa-ander';
const CODES={'anoniem':'', 'kijker':'kijk-qa-1', 'captain':'invoer-qa-1', 'captain van een andere competitie':'invoer-ander-1', 'beheerder':'beheer-geheim'};

// SQL als eigenaar (postgres), alleen voor opzet en om het resultaat na te kijken; de acties zelf gaan als anon.
const sql=q=>execFileSync('psql',['-h',process.env.PGHOST||'/var/tmp/pgt','-p',process.env.PGPORT||'5499','-U',process.env.PGUSER||'postgres',
  '-d',process.env.PGDATABASE||'postgres','-At','-q','-v','ON_ERROR_STOP=1','-c',q]).toString().trim();
const lit=v=>'$Q$'+(typeof v==='string'?v:JSON.stringify(v))+'$Q$';
const doc=(p,comp=COMP)=>{const r=sql(`select data from tc_private.cdocs where comp_id=${lit(comp)} and path=${lit(p)}`);return r?JSON.parse(r):null;};
const rpc=(fn,args)=>JSON.parse(call(fn,args));

const CFG={name:'Rechtencompetitie',round:1,teams:['Team A','Team B','Team C','Team D'].map(name=>({name,rule:'vrij'})),
  sched:Array.from({length:8},()=>({})),sessions:[{label:'Speeldag 1'}]};
const ROSTER={players:[{id:'t1p1',name:'Speler Een T.',hcp:12}]};
function opzet(){
  sql(`delete from tc_private.competitions where id in (${lit(COMP)},${lit(ANDER)}); delete from tc_private.failed_attempts;
    insert into tc_private.competitions(id,edit_hash,view_hash,sort) values
      (${lit(COMP)},extensions.crypt('invoer-qa-1',extensions.gen_salt('bf',4)),extensions.crypt('kijk-qa-1',extensions.gen_salt('bf',4)),90),
      (${lit(ANDER)},extensions.crypt('invoer-ander-1',extensions.gen_salt('bf',4)),null,91);
    insert into tc_private.cdocs(comp_id,path,data) values (${lit(COMP)},'config/main',${lit(CFG)}::jsonb),(${lit(COMP)},'rosters/t1',${lit(ROSTER)}::jsonb),
      (${lit(ANDER)},'config/main',${lit(CFG)}::jsonb);`);
}
const put=(code,p,data,round=1)=>rpc('tc_put',{p_comp:COMP,p_code:code,p_path:p,p_data:data,p_round:round});
const met=(f)=>{const c=JSON.parse(JSON.stringify(CFG));f(c);return c;};

// Elke actie: (code) → true als het lukte (en de wijziging echt in de database staat).
const ACTIES={
  'stand bekijken':c=>{const r=rpc('tc_state',{p_comp:COMP,p_code:c,p_since:-1});return !r.error&&!!(r.docs||{})['config/main'];},
  'uitslag invoeren':c=>{put(c,'results/m1d1',{a:5,b:4});return !!doc('results/m1d1');},
  'opstelling invoeren':c=>{put(c,'lineups/t1r1',{t1p1:'A'});return !!doc('lineups/t1r1');},
  'speeldatum plannen':c=>{put(c,'config/main',met(x=>x.sched[0].date='2027-01-10'));return (doc('config/main').sched[0]||{}).date==='2027-01-10';},
  'speeldag starten':c=>{put(c,'config/main',met(x=>x.sessions[0].start='2027-01-10T10:00:00.000Z'));return !!(doc('config/main').sessions[0]||{}).start;},
  // les 22: een captain hernoemde de oefencompetitie; met de invoercode moet de naam blijven staan.
  'naam wijzigen':c=>{put(c,'config/main',met(x=>x.name='Andere naam'));return doc('config/main').name==='Andere naam';},
  'teams wijzigen':c=>{put(c,'config/main',met(x=>x.teams[0].name='Ander team'));return doc('config/main').teams[0].name==='Ander team';},
  'spelers wijzigen':c=>{put(c,'rosters/t1',{players:[]});return doc('rosters/t1').players.length===0;},
  'nieuwe competitieronde':c=>{put(c,'config/main',met(x=>x.round=2));return doc('config/main').round===2;},
  'archief schrijven':c=>{put(c,'archive/r1',{stand:[]});return !!doc('archive/r1');},
  'alles vervangen (import)':c=>{rpc('tc_import',{p_comp:COMP,p_code:c,p_docs:{'config/main':met(x=>x.name='Geimporteerd')}});return doc('config/main').name==='Geimporteerd';},
  'competitie aanmaken':c=>{const r=rpc('tc_admin',{p_code:c,p_action:'create',p_args:{edit:'invoer-nieuw-1',docs:{'config/main':CFG}}});
    if(r.id) sql(`delete from tc_private.competitions where id=${lit(r.id)}`);return !!r.id;},
  'codes wijzigen':c=>{rpc('tc_admin',{p_code:c,p_action:'codes',p_args:{comp:COMP,edit:'invoer-qa-2'}});
    return sql(`select extensions.crypt('invoer-qa-2',edit_hash)=edit_hash from tc_private.competitions where id=${lit(COMP)}`)==='t';},
  'competitie verwijderen':c=>{rpc('tc_admin',{p_code:c,p_action:'delete',p_args:{comp:ANDER}});
    return sql(`select count(*) from tc_private.competitions where id=${lit(ANDER)}`)==='0';},
};

function voerUit({rol,actie}){
  if(!(rol in CODES)) return {fout:`onbekende rol "${rol}" (kies uit: ${Object.keys(CODES).join(', ')})`};
  if(!ACTIES[actie]) return {fout:`onbekende actie "${actie}" (kies uit: ${Object.keys(ACTIES).join(', ')})`};
  try{opzet();return {toegestaan:ACTIES[actie](CODES[rol])};}catch(e){return {fout:e.message.split('\n')[0]};}
}
module.exports={ACTIES,CODES};

if(require.main===module){
  let invoer='';process.stdin.on('data',d=>invoer+=d).on('end',()=>{
    const uit=JSON.parse(invoer).gevallen.map(voerUit);
    try{sql(`delete from tc_private.competitions where id in (${lit(COMP)},${lit(ANDER)}); delete from tc_private.failed_attempts;`);}catch(e){}
    console.log(JSON.stringify(uit));
  });
}
