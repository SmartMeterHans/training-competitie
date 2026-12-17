// End-to-end test datum en speelvorm per wedstrijd (eerst: bash tests/setup-db.sh).
// Test: speeldatum invoeren in de wedstrijdkaart en in het speelschema; zonder eigen datum geldt de datum van de
// wedstrijd in dezelfde ronde die als eerste een datum kreeg; andere rondes nemen die niet over; startlijst per datum.
// Gebruik: node tests/e2e-datum.js
const assert=require('assert');
const {reset,open,login,tab,click,state,fail,done}=require('./browser');
const sched=()=>state().docs['config/main'].sched;
const zet=async(pg,sel,waarde)=>{await pg.fill(sel,waarde);await pg.dispatchEvent(sel,'change');await pg.waitForTimeout(700);};
const kop=(pg,m)=>pg.innerText(`section.card:has(#ud${m}) .lbl`);
function check(naam,fn){try{fn();}catch(e){fail(`${naam}: ${e.message}`);}}

(async()=>{
reset();const t=await open();const pg=t.pg;await login(pg);
// Ronde 1 = wedstrijd 1 en 2, ronde 2 = wedstrijd 3 en 4.
await tab(pg,'uitslagen');await click(pg,'[data-sess="1"]');
await zet(pg,'#ud2','2027-01-17');          // eerst ingevoerd in ronde 1
await zet(pg,'#ud1','2027-01-10');          // later ingevoerd, wel vroeger
const s=sched();
check('eigen datums en volgorde',()=>{assert.strictEqual(s[1].date,'2027-01-17');assert.strictEqual(s[0].date,'2027-01-10');assert.ok(s[1].dateAt<s[0].dateAt);});
await click(pg,'[data-sess="2"]');
assert.doesNotMatch(await kop(pg,3),/2027/,'ronde 2 zonder datum');
await zet(pg,'#ud4','2027-01-24');
assert.match(await kop(pg,3),/24-1-2027/,'wedstrijd 3: standaard uit dezelfde ronde');
assert.match(await pg.innerText('section.card:has(#ud3) .wd-datum'),/standaard 24-1-2027/);
// Speelschema (Instellingen): grote finale; troostfinale krijgt die als standaard.
await tab(pg,'instellingen');await zet(pg,'#sd8','2027-03-07');
check('finaledatum via speelschema',()=>assert.strictEqual(sched()[7].date,'2027-03-07'));
await tab(pg,'uitslagen');await click(pg,'[data-sess="4"]');
assert.match(await pg.innerText('section.card:has-text("Troostfinale") .lbl'),/7-3-2027/);
// Startlijst: per datum, op datum gesorteerd, ronde 3 onder "Nog geen datum".
await tab(pg,'startlijst');
const k=await pg.$$eval('main h2',hs=>hs.map(h=>h.textContent));
check('startlijst per datum',()=>{const i=d=>k.findIndex(x=>x.startsWith(d));
  assert.ok(i('10-1-2027')>=0&&i('17-1-2027')>i('10-1-2027')&&i('24-1-2027')>i('17-1-2027'),k.join(' | '));
  assert.ok(k[k.length-1].startsWith('Nog geen datum'),'zonder datum onderaan');});
// Wissen: wedstrijd 4 weer zonder datum, dan heeft ronde 2 geen datum meer.
await tab(pg,'uitslagen');await click(pg,'[data-sess="2"]');await zet(pg,'#ud4','');
check('wissen',()=>{const x=sched()[3];assert.ok(!x.date&&!x.dateAt);});
assert.doesNotMatch(await kop(pg,3),/2027/);
// Speelvorm per wedstrijd: fourball in de kaart, zichtbaar in kop en startlijst; terug naar greensome.
await tab(pg,'uitslagen');await click(pg,'[data-sess="1"]');
await pg.selectOption('#uv1','fourball');await pg.waitForTimeout(700);
check('speelvorm opgeslagen',()=>assert.strictEqual(sched()[0].vorm,'fourball'));
assert.match(await pg.innerText('section.card:has(#uv1) .lbl'),/fourball/i);
await tab(pg,'startlijst');assert.match(await pg.innerText('main'),/Fourball/);
await tab(pg,'instellingen');assert.strictEqual(await pg.inputValue('#sv1'),'fourball');
await pg.selectOption('#sv1','greensome');await pg.waitForTimeout(700);
check('terug naar greensome',()=>assert.strictEqual(sched()[0].vorm,'greensome'));
await done(t,'E2E datum per wedstrijd geslaagd.');})();
