// End-to-end test in Chromium tegen de lokale testdatabase (eerst: bash tests/setup-db.sh).
// Test: inloggen, uitslag met één kant (andere kant 0), speeldag starten/afronden/heropenen.
// Gebruik: node tests/e2e-speeldag.js
const {reset,open,login,state,fail,done}=require('./browser');
(async()=>{reset();const t=await open();const pg=t.pg;
await login(pg);
await pg.click('[data-tab=uitslagen]');
await pg.click('[data-step="1|1|l|1"]');await pg.click('[data-step="1|1|l|1"]');await pg.waitForTimeout(1200);
const st=state();
const r=st.docs['results/m1d1']||{}; if(r.l!==2||r.r!==0) fail('uitslag m1d1: '+JSON.stringify(r));
if(!st.docs['config/main'].sessions[0].start) fail('speeldag niet automatisch gestart');
await pg.click('[data-sendask="1"]');await pg.click('[data-send="1"]');await pg.waitForTimeout(1200);
await pg.click('[data-sess="1"]'); if(!(await pg.isDisabled('[data-step="1|1|l|1"]'))) fail('afgeronde speeldag niet vergrendeld');
await pg.click('[data-sreopen="1"]');await pg.waitForTimeout(500); if(await pg.isDisabled('[data-step="1|1|l|1"]')) fail('heropenen');
await done(t,'E2E speeldag geslaagd.');})();
