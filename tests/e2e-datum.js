// End-to-end test datum per wedstrijd (eerst: bash tests/setup-db.sh).
// Test: speeldatum invoeren in de wedstrijdkaart en in het speelschema; zonder eigen datum geldt de datum van de
// wedstrijd in dezelfde groep (poule of finales) die als eerste een datum kreeg; de startlijst groepeert per datum.
// Gebruik: node tests/e2e-datum.js
const assert=require('assert');
const {reset,open,login,tab,click,state,fail,done}=require('./browser');
const sched=()=>state().docs['config/main'].sched;
const zet=async(pg,sel,waarde)=>{await pg.fill(sel,waarde);await pg.dispatchEvent(sel,'change');await pg.waitForTimeout(700);};
function check(naam,fn){try{fn();}catch(e){fail(`${naam}: ${e.message}`);}}

(async()=>{
reset();const t=await open();const pg=t.pg;await login(pg);

// 1. In de wedstrijdkaart (ronde 2, wedstrijd 3) eerst een latere datum, daarna in wedstrijd 1 een vroegere.
await tab(pg,'uitslagen');await click(pg,'[data-sess="2"]');
await zet(pg,'#ud3','2027-01-17');
await click(pg,'[data-sess="1"]');
await zet(pg,'#ud1','2027-01-10');
let s=sched();
check('eigen datums opgeslagen',()=>{assert.strictEqual(s[2].date,'2027-01-17');assert.strictEqual(s[0].date,'2027-01-10');assert.ok(s[2].dateAt<s[0].dateAt,'volgorde van invoer');});

// 2. Wedstrijd 2 zonder eigen datum: standaard is de EERST ingevoerde poule-datum (17-1), niet de vroegste.
const kop2=await pg.innerText('section.card:has(#ud2) .lbl');
check('standaard = eerst ingevoerde datum',()=>assert.match(kop2,/17-1-2027/));
assert.match(await pg.innerText('section.card:has(#ud2) .wd-datum'),/standaard 17-1-2027/);

// 3. Finales zijn een eigen groep: zonder finaledatum geen poule-datum (finalekaart toont dan nog geen datum).
await click(pg,'[data-sess="4"]');
const kopF=await pg.innerText('section.card .lbl');
check('finale neemt geen poule-datum over',()=>assert.doesNotMatch(kopF,/2027/));

// 4. In het speelschema (Instellingen) de grote finale een datum geven.
await tab(pg,'instellingen');
await zet(pg,'#sd8','2027-03-07');
check('finaledatum via speelschema',()=>assert.strictEqual(sched()[7].date,'2027-03-07'));
await tab(pg,'uitslagen');await click(pg,'[data-sess="4"]');
const kopT=await pg.innerText('section.card:has-text("Troostfinale") .lbl');
check('troostfinale krijgt standaard de finaledatum',()=>assert.match(kopT,/7-3-2027/));

// 5. Startlijst groepeert per datum, wedstrijden zonder datum onderaan.
await tab(pg,'startlijst');
const koppen=await pg.$$eval('main h2',hs=>hs.map(h=>h.textContent));
check('startlijst per datum',()=>{
  assert.ok(koppen.some(k=>/^10-1-2027/.test(k)),'kop 10-1-2027: '+koppen);
  assert.ok(koppen.some(k=>/^17-1-2027/.test(k)),'kop 17-1-2027');
  assert.ok(koppen.findIndex(k=>/^10-1-2027/.test(k))<koppen.findIndex(k=>/^17-1-2027/.test(k)),'op datum gesorteerd');
});

// 6. Datum wissen: dan geldt weer de standaard.
await tab(pg,'uitslagen');await click(pg,'[data-sess="2"]');
await zet(pg,'#ud3','');
check('wissen haalt datum en volgorde weg',()=>{const x=sched()[2];assert.ok(!x.date&&!x.dateAt);});
assert.match(await pg.innerText('section.card:has(#ud3) .lbl'),/10-1-2027/);   // nu is wedstrijd 1 de eerste

await done(t,'E2E datum per wedstrijd geslaagd.');})();
