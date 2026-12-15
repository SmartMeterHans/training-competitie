// Herbruikbare browser-opzet voor e2e-tests: Chromium, nagebootste Supabase (srv.js) en de app vanaf schijf.
// Gebruik:
//   const {open,login,state,fail,done}=require('./browser');
//   const t=await open(); await login(t.pg); ... ; await done(t,'E2E ... geslaagd.');
const {chromium}=require('playwright');const path=require('path');const {call}=require('./srv');
const ROOT=path.join(__dirname,'..');
const COMP='test', CODE='invoer-test-1';

// scale: deviceScaleFactor (2 voor scherpe schermafdrukken in documenten).
async function open(comp=COMP,{scale=1}={}){
  const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:1100,height:900},deviceScaleFactor:scale});const pg=await ctx.newPage();
  const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://x.supabase.co/**',async r=>{const fn=r.request().url().split('/').pop();const body=JSON.parse(r.request().postData()||'{}');
    try{r.fulfill({contentType:'application/json',body:call(fn,body)});}catch(e){r.fulfill({status:500,body:String(e)});}});
  await ctx.route('http://local/**',r=>{const f=path.normalize(decodeURIComponent(new URL(r.request().url()).pathname)).replace(/^[\/\\]+/,'')||'index.html';
    if(f.startsWith('..')) return r.fulfill({status:404});
    if(f==='config.js') return r.fulfill({contentType:'application/javascript',body:'window.TC_CONFIG={supabaseUrl:"https://x.supabase.co",supabaseAnonKey:"sb_publishable_test"};'});
    r.fulfill({path:path.join(ROOT,f)});});
  await pg.goto('http://local/index.html?c='+comp);await pg.waitForTimeout(1500);
  return {browser,ctx,pg,errs};
}
async function login(pg,code=CODE){
  await pg.click('[data-login]');await pg.fill('#code-in',code);await pg.press('#code-in','Enter');await pg.waitForTimeout(1500);
  if(!(await pg.innerText('#authbtn')).includes('Invoer aan')) fail('inloggen');
}
// Database-stand rechtstreeks (zonder de app): {version, docs, canEdit}
const state=(comp=COMP,code=CODE)=>JSON.parse(call('tc_state',{p_comp:comp,p_code:code,p_since:-1}));
// round: competitieronde van de invoer (zoals de app); null = oude app zonder rondenummer.
const put=(p,data,round=1,comp=COMP,code=CODE)=>JSON.parse(call('tc_put',Object.assign({p_comp:comp,p_code:code,p_path:p,p_data:data},round==null?{}:{p_round:round})));
const importDocs=(docs,comp=COMP,code=CODE)=>JSON.parse(call('tc_import',{p_comp:comp,p_code:code,p_docs:docs}));
// Zet de testcompetitie terug naar de beginstand (4 teams, spelers behouden, geen uitslagen of archief).
const BASE_CFG={name:'Testcompetitie',teams:['Team A','Team B','Team C','Team D'].map(name=>({name,rule:'vrij'}))};
function reset(extra={},cfg=BASE_CFG){const st=state();
  const rosters=Object.fromEntries(Object.keys(st.docs).filter(p=>p.startsWith('rosters/')).map(p=>[p,st.docs[p]]));
  const r=importDocs(Object.assign({'config/main':cfg},rosters,extra));if(r.error)throw new Error('reset: '+r.error);return rosters;}
function fail(m){console.error('MISLUKT: '+m);process.exitCode=1;}
async function done(t,okMsg){
  if(t.errs.length) fail('JS-fouten: '+t.errs.join('; '));
  if(!process.exitCode) console.log(okMsg);
  await t.browser.close();
}
module.exports={reset,BASE_CFG,open,login,state,put,importDocs,fail,done,call,COMP,CODE};
