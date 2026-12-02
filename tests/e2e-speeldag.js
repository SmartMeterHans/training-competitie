// End-to-end test in Chromium tegen de lokale testdatabase (eerst: bash tests/setup-db.sh).
// Test: inloggen, uitslag met één kant (andere kant 0), speeldag starten/afronden/heropenen.
// Gebruik: node tests/e2e-speeldag.js
const {chromium}=require('playwright');const path=require('path');const {call}=require('./srv');
const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1100,height:900}});const pg=await ctx.newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await ctx.route('https://x.supabase.co/**',async r=>{const fn=r.request().url().split('/').pop();const body=JSON.parse(r.request().postData()||'{}');
  try{r.fulfill({contentType:'application/json',body:call(fn,body)});}catch(e){r.fulfill({status:500,body:String(e)});}});
await ctx.route('http://local/**',r=>{const f=new URL(r.request().url()).pathname.split('/').pop()||'index.html';
  if(f==='config.js') return r.fulfill({contentType:'application/javascript',body:'window.TC_CONFIG={supabaseUrl:"https://x.supabase.co",supabaseAnonKey:"sb_publishable_test"};'});
  r.fulfill({path:path.join(ROOT,f)});});
const fail=m=>{console.error('MISLUKT: '+m);process.exitCode=1;};
await pg.goto('http://local/index.html?c=test');await pg.waitForTimeout(1500);
await pg.click('[data-login]');await pg.fill('#code-in','invoer-test-1');await pg.press('#code-in','Enter');await pg.waitForTimeout(1500);
if(!(await pg.innerText('#authbtn')).includes('Invoer aan')) fail('inloggen');
await pg.click('[data-tab=uitslagen]');
await pg.click('[data-step="1|1|l|1"]');await pg.click('[data-step="1|1|l|1"]');await pg.waitForTimeout(1200);
const st=JSON.parse(call('tc_state',{p_comp:'test',p_code:'invoer-test-1',p_since:-1}));
const r=st.docs['results/m1d1']||{}; if(r.l!==2||r.r!==0) fail('uitslag m1d1: '+JSON.stringify(r));
if(!st.docs['config/main'].sessions[0].start) fail('speeldag niet automatisch gestart');
await pg.click('[data-sendask="1"]');await pg.click('[data-send="1"]');await pg.waitForTimeout(1200);
await pg.click('[data-sess="1"]'); if(!(await pg.isDisabled('[data-step="1|1|l|1"]'))) fail('afgeronde speeldag niet vergrendeld');
await pg.click('[data-sreopen="1"]');await pg.waitForTimeout(500); if(await pg.isDisabled('[data-step="1|1|l|1"]')) fail('heropenen');
if(errs.length) fail('JS-fouten: '+errs.join('; '));
if(!process.exitCode) console.log('E2E speeldag geslaagd.');
await b.close();})();
