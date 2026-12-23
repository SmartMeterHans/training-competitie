// E2E beveiliging: een captain (invoercode) zet HTML met script in elk veld dat hij mag schrijven
// (speeldatum, speelvorm, speeldag, uitslagen, opstellingen). Daarna mag op geen enkel tabblad
// script draaien, ook niet bij de beheerder (die de beheercode in de browser bewaart).
// Database (script 10): ongeldige speeldatum, speelvorm en speeldagtijden worden niet opgeslagen.
const {open,login,tab,click,state,put,reset,fail,done,COMP,ADMIN}=require('./browser');
const {lit,sql}=require('./srv');
const sqlDoc=(pad,data)=>sql(`insert into tc_private.cdocs(comp_id,path,data) values (${lit(COMP)},${lit(pad)},${lit(data)}) on conflict (comp_id,path) do update set data=excluded.data;`);
const P=tag=>`<img src=data:x onerror="(window.__hit=window.__hit||[]).push('${tag}')">`;
(async()=>{
  reset();
  const cfg=state().docs['config/main'];
  cfg.sched=Array.from({length:8},(_,i)=>({date:P('sched'+i),dateAt:P('dateAt'),vorm:P('vorm')}));
  cfg.sessions=[{label:'R1',date:P('sessdate'),start:P('start'),end:P('end')}];
  put('config/main',cfg);
  const db=state().docs['config/main'];
  if(JSON.stringify([db.sched,db.sessions]).includes('<img')) fail('database nam ongeldige captain-waarden over (script 10)');
  // Formules aan het begin van een tekst, ook na witruimte (script 11); een gewoon getal met + of - mag.
  const naam=n=>!put('config/main',Object.assign({},db,{name:n}),1,COMP,ADMIN).error;
  for(const n of ['=1+1','\t=HYPERLINK("http://x")',' @SUM(A1)','+ SUM(A1)','-1-SUM(A1)','-1+1']) if(naam(n)) fail('formule als naam opgeslagen: '+JSON.stringify(n));
  for(const n of ['+1,5','Winter A = B','Heren 50+ S.2']) if(!naam(n)) fail('gewone naam geweigerd: '+n);
  // Toch in de database (bijv. oud script of import): de app moet het onschadelijk tonen.
  // Rechtstreeks in de tabel: tc_put en tc_import weigeren dit (script 11), en dan zou deze test niets testen.
  const st=state();
  const docs=Object.assign({},st.docs,{'config/main':Object.assign({},st.docs['config/main'],{sched:cfg.sched,sessions:cfg.sessions})});
  for(let m=1;m<=8;m++)for(let d=1;d<=3;d++) docs[`results/m${m}d${d}`]={l:P('l'),r:P('r'),pl:P('pl'),done:true};
  for(let t=1;t<=4;t++){const as={};for(const p of st.docs['rosters/t'+t].players) as[p.id]=P('assign');docs[`lineups/t${t}r1`]={assign:as};}
  if(!put('config/main',docs['config/main'],1,COMP,ADMIN).error) fail('database nam scripts over met de beheercode (script 11)');
  for(const [pad,data] of Object.entries(docs)) sqlDoc(pad,data);
  if(!JSON.stringify(state().docs).includes('sched0')||!JSON.stringify(state().docs).includes('assign')) throw new Error('testopzet: scripts staan niet in de database');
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
