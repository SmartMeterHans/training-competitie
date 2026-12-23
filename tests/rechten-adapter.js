// Rechtentest per rol (QA-Center, hans-toolbox 1.5): voert elke actie echt uit tegen de lokale testdatabase
// (eerst: bash tests/setup-db.sh) en zegt per geval of het lukte. Wat elke rol wel en niet mag staat in
// qa.config.json onder "rechten"; het QA-Center ({qa}/rechten.js) vergelijkt. Los draaien:
//   echo '{"gevallen":[{"rol":"captain","actie":"competitienaam wijzigen"}]}' | node tests/rechten-adapter.js
// Rollen: zonder code (de competitie heeft hier een kijkcode), kijker (kijkcode), captain (invoercode),
// beheerder (beheercode). Elke actie begint vanaf de beginstand (reset) en controleert in de database of de
// wijziging echt is opgeslagen: script 9 negeert sommige velden van een captain zonder foutmelding.
const {BASE_CFG,state,put,importDocs,call,COMP,CODE,ADMIN}=require('./browser');
const KIJK='kijk-test-1';
const CODES={'zonder code':'',kijker:KIJK,captain:CODE,beheerder:ADMIN};
const admin=(code,action,args)=>JSON.parse(call('tc_admin',{p_code:code,p_action:action,p_args:args}));
const zetCodes=view=>{const r=admin(ADMIN,'codes',{comp:COMP,edit:CODE,view});if(r.error)throw new Error('codes: '+r.error);};
const cfgVan=()=>state(COMP,ADMIN).docs['config/main'];
const gelukt=r=>!!(r&&!r.error);
// Wijzig config/main met fn en kijk of het veld daarna echt anders is.
function cfgWijzig(code,fn,lees){
  const c=JSON.parse(JSON.stringify(cfgVan())), voor=lees(c);fn(c);
  const r=put('config/main',c,c.round||1,COMP,code);
  return gelukt(r)&&JSON.stringify(lees(cfgVan()))!==JSON.stringify(voor);
}
const ACTIES={
  'stand bekijken':code=>{const r=JSON.parse(call('tc_state',{p_comp:COMP,p_code:code,p_since:-1}));return gelukt(r)&&!!r.docs;},
  'uitslag invoeren':code=>gelukt(put('results/m1d1',{l:2,r:1},1,COMP,code))&&!!state(COMP,ADMIN).docs['results/m1d1'],
  'opstelling invoeren':code=>gelukt(put('lineups/t1r1',{assign:{}},1,COMP,code))&&!!state(COMP,ADMIN).docs['lineups/t1r1'],
  'speeldatum plannen':code=>cfgWijzig(code,c=>{c.sched=[{date:'2027-01-10'}];},c=>((c.sched||[])[0]||{}).date),
  'competitienaam wijzigen':code=>cfgWijzig(code,c=>{c.name='Andere naam';},c=>c.name),
  'teams wijzigen':code=>cfgWijzig(code,c=>{c.teams[0].name='Kapers';},c=>c.teams[0].name),
  'spelers wijzigen':code=>gelukt(put('rosters/t1',{players:[]},null,COMP,code))&&!(state(COMP,ADMIN).docs['rosters/t1'].players||[]).length,
  'nieuwe competitieronde':code=>cfgWijzig(code,c=>{c.round=(c.round||1)+1;},c=>c.round||1),
  'archief schrijven':code=>gelukt(put('archive/r1',{round:1},1,COMP,code)),
  'alles terugzetten (import)':code=>gelukt(importDocs({'config/main':cfgVan()},COMP,code)),
  'competitie aanmaken':code=>{const r=admin(code,'create',{docs:{'config/main':{name:'Proef',teams:[]}},edit:'proef-invoer-1'});
    if(r.id) admin(ADMIN,'delete',{comp:r.id});return !!r.id;},
  'codes wijzigen':code=>{const r=admin(code,'codes',{comp:COMP,edit:CODE,view:KIJK});return gelukt(r);},
  'competitie verwijderen':code=>{
    // Op een eigen proefcompetitie, zodat de testcompetitie blijft staan.
    const p=admin(ADMIN,'create',{docs:{'config/main':{name:'Proef',teams:[]}},edit:'proef-invoer-1'});
    admin(code,'delete',{comp:p.id});
    const weg=!JSON.parse(call('tc_list',{p_code:ADMIN})).comps.some(x=>x.id===p.id);
    if(!weg) admin(ADMIN,'delete',{comp:p.id});
    return weg;},
};
module.exports={ACTIES,CODES};

if(require.main===module){
  const {gevallen}=JSON.parse(require('fs').readFileSync(0,'utf8'));
  // Beginstand bewaren (met spelers): elke actie begint hiervan, en aan het eind gaat alles terug.
  const begin=state(COMP,ADMIN).docs, spelers=Object.fromEntries(Object.entries(begin).filter(([p])=>p.startsWith('rosters/')));
  const reset=()=>{const r=importDocs({'config/main':BASE_CFG,...spelers},COMP,ADMIN);if(r.error)throw new Error('herstel: '+r.error);};
  zetCodes(KIJK);
  const uit=gevallen.map(({rol,actie})=>{
    if(!(rol in CODES)) return {fout:'onbekende rol '+rol};
    if(!ACTIES[actie]) return {fout:'onbekende actie '+actie};
    try{reset();return {toegestaan:ACTIES[actie](CODES[rol])};}catch(e){return {fout:e.message.split('\n')[0]};}
    finally{try{zetCodes(KIJK);}catch(e){}}
  });
  try{importDocs(begin,COMP,ADMIN);zetCodes('');}catch(e){}       // beginstand terug voor de andere tests, zonder kijkcode
  console.log(JSON.stringify(uit));
}
