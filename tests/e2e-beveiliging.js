// E2E beveiliging: een captain (invoercode) zet HTML met script in elk veld dat hij mag schrijven
// (speeldatum, speelvorm, speeldag, uitslagen, opstellingen). Daarna mag op geen enkel tabblad
// script draaien, ook niet bij de beheerder (die de beheercode in de browser bewaart).
// Database (script 10): ongeldige speeldatum, speelvorm en speeldagtijden worden niet opgeslagen.
const {open,login,tab,click,state,put,reset,fail,done,ADMIN}=require('./browser');
const P=tag=>`<img src=data:x onerror="(window.__hit=window.__hit||[]).push('${tag}')">`;
(async()=>{
  reset();
  const cfg=state().docs['config/main'];
  cfg.sched=Array.from({length:8},(_,i)=>({date:P('sched'+i),dateAt:P('dateAt'),vorm:P('vorm')}));
  cfg.sessions=[{label:'R1',date:P('sessdate'),start:P('start'),end:P('end')}];
  put('config/main',cfg);
  const db=state().docs['config/main'];
  if(JSON.stringify([db.sched,db.sessions]).includes('<img')) fail('database nam ongeldige captain-waarden over (script 10)');
  // Toch in de database (bijv. oud script of import): de app moet het onschadelijk tonen.
  const {importDocs}=require('./browser');const st=state();
  const docs=Object.assign({},st.docs,{'config/main':Object.assign({},st.docs['config/main'],{sched:cfg.sched,sessions:cfg.sessions})});
  for(let m=1;m<=8;m++)for(let d=1;d<=3;d++) docs[`results/m${m}d${d}`]={l:P('l'),r:P('r'),pl:P('pl'),done:true};
  for(let t=1;t<=4;t++){const as={};for(const p of st.docs['rosters/t'+t].players) as[p.id]=P('assign');docs[`lineups/t${t}r1`]={assign:as};}
  importDocs(docs);
  const t=await open();
  for(const [wie,code,knop] of [['kijker'],['captain',undefined,'Invoer aan'],['beheerder',ADMIN,'Beheer aan']]){
    if(knop) await login(t.pg,code,knop);
    for(const k of await t.pg.$$eval('[data-tab]',e=>e.map(x=>x.dataset.tab))){
      await tab(t.pg,k);
      for(const e of (await t.pg.$$('[data-round],[data-sess]')).slice(0,4)){try{await e.click();await t.pg.waitForTimeout(150);}catch(_){}}
    }
    const hits=await t.pg.evaluate(()=>[...new Set(window.__hit||[])]);
    if(hits.length) fail(`script uitgevoerd bij ${wie}: ${hits.join(', ')}`);
    if(knop){await t.pg.evaluate(()=>{localStorage.clear();});await t.pg.reload();await t.pg.waitForTimeout(1200);}
  }
  reset();
  await done(t,'E2E beveiliging (geen script uit captain-invoer) geslaagd.');
})().catch(e=>{fail(String(e));process.exit(1);});
