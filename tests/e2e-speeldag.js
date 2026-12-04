// End-to-end test in Chromium tegen de lokale testdatabase (eerst: bash tests/setup-db.sh).
// Test: inloggen, uitslag met één kant (andere kant 0), speeldag starten/afronden/heropenen,
// melding onvolledige opstelling één keer per wedstrijd, winnend duo vet, finaleplaatsen in de stand.
// Gebruik: node tests/e2e-speeldag.js
const {reset,open,login,state,fail,done}=require('./browser');
(async()=>{reset({'lineups/t1r1':{assign:{t1p1:'A',t1p2:'A',t1p3:'B',t1p4:'B',t1p5:'C',t1p6:'C'}}});const t=await open();const pg=t.pg;
await login(pg);
await pg.click('[data-tab=uitslagen]');
await pg.click('[data-step="1|1|l|1"]');await pg.click('[data-step="1|1|l|1"]');await pg.waitForTimeout(1200);
const st=state();
const r=st.docs['results/m1d1']||{}; if(r.l!==2||r.r!==0) fail('uitslag m1d1: '+JSON.stringify(r));
if(!st.docs['config/main'].sessions[0].start) fail('speeldag niet automatisch gestart');
const kaart=pg.locator('section.card',{has:pg.locator('[data-step="1|1|l|1"]')});
const miss=await kaart.locator('.lu-miss').allInnerTexts();
if(miss.length!==1||!miss[0].includes('Team D')||miss[0].includes('Team A')) fail('melding opstelling: '+JSON.stringify(miss));
if(await kaart.locator('.duo').first().locator('.names.win').count()!==1) fail('winnend duo niet vet');
if(await pg.locator('text=Opstelling nog niet compleet').count()!==2) fail('melding opstelling niet één keer per wedstrijd');
await pg.click('[data-tab=stand]');
if(await pg.locator('tr.zone-groot').count()!==2||await pg.locator('tr.zone-troost').count()!==2) fail('finaleplaatsen in de stand');
await pg.click('[data-tab=uitslagen]');
await pg.click('[data-sendask="1"]');await pg.click('[data-send="1"]');await pg.waitForTimeout(1200);
await pg.click('[data-sess="1"]'); if(!(await pg.isDisabled('[data-step="1|1|l|1"]'))) fail('afgeronde speeldag niet vergrendeld');
await pg.click('[data-sreopen="1"]');await pg.waitForTimeout(500); if(await pg.isDisabled('[data-step="1|1|l|1"]')) fail('heropenen');
await done(t,'E2E speeldag geslaagd.');})();
