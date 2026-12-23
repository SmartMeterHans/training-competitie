// Invoertest (QA-Center, hans-toolbox 1.6): biedt elk geval uit invoer.json rechtstreeks aan de testdatabase aan
// (eerst: bash tests/setup-db.sh), zoals iemand die de app overslaat en tc_put zelf aanroept, met de code van de rol
// die het veld mag wijzigen. Telt als toegestaan als de waarde echt is opgeslagen (script 10 negeert ongeldige
// captain-velden zonder foutmelding). Het QA-Center ({qa}/invoertest.js) maakt de gevallen en vergelijkt.
// Los: echo '{"gevallen":[{"soort":"veld","doel":"uitslag duo","gegevens":{"l":10,"r":0}}]}' | node tests/invoer-adapter.js
const {BASE_CFG,state,put,importDocs,COMP,CODE,ADMIN}=require('./browser');
const docs=()=>state(COMP,ADMIN).docs, cfg=()=>docs()['config/main'];
// jsonb zet sleutels op een eigen volgorde: vergelijk zonder op de volgorde te letten
const vast=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(vast):Object.fromEntries(Object.keys(x).sort().map(k=>[k,vast(x[k])]))):x;
const gelijk=(a,b)=>JSON.stringify(vast(a))===JSON.stringify(vast(b));
const gelukt=r=>!!(r&&!r.error);
// Zet een document en kijk of precies dat is opgeslagen.
const zet=(pad,data,code,ronde=1)=>gelukt(put(pad,data,ronde,COMP,code))&&gelijk(docs()[pad],data);
// Wijzig config/main en kijk of het veld daarna precies de nieuwe waarde heeft.
function cfgZet(code,fn,lees,waarde){const c=JSON.parse(JSON.stringify(cfg()));fn(c);return gelukt(put('config/main',c,c.round||1,COMP,code))&&gelijk(lees(cfg()),waarde);}
const DOELEN={
  'uitslag duo':g=>zet('results/m1d1',g,CODE),
  'sudden death':g=>zet('results/m7sd',g,CODE),
  opstelling:g=>zet('lineups/t1r1',{assign:{[g.speler]:g.duo}},CODE),
  speeldatum:g=>cfgZet(CODE,c=>{c.sched=[Object.assign({},g)];},c=>((c.sched||[])[0]||{}),g),
  competitienaam:g=>cfgZet(ADMIN,c=>{c.name=g.name;},c=>c.name,g.name),
  teamnaam:g=>cfgZet(ADMIN,c=>{c.teams[0].name=g.name;},c=>c.teams[0].name,g.name),
  speler:g=>zet('rosters/t1',{players:[g]},ADMIN,null)   // spelers horen niet bij een ronde
};
module.exports={DOELEN};

if(require.main===module){
  const {gevallen}=JSON.parse(require('fs').readFileSync(0,'utf8'));
  const begin=docs(), spelers=Object.fromEntries(Object.entries(begin).filter(([p])=>p.startsWith('rosters/')));
  const reset=()=>{const r=importDocs({'config/main':BASE_CFG,...spelers},COMP,ADMIN);if(r.error)throw new Error('herstel: '+r.error);};
  const uit=gevallen.map(g=>{
    if(g.soort!=='veld') return {fout:'Wintergolf importeert geen bestanden via de server'};
    if(!DOELEN[g.doel]) return {fout:'onbekend doel '+g.doel+' (voeg het toe aan tests/invoer-adapter.js)'};
    try{reset();return {toegestaan:DOELEN[g.doel](g.gegevens)};}catch(e){return {fout:e.message.split('\n')[0]};}
  });
  try{importDocs(begin,COMP,ADMIN);}catch(e){}       // beginstand terug voor de andere tests
  console.log(JSON.stringify(uit));
}
