// End-to-end test rechten in Instellingen (eerst: bash tests/setup-db.sh).
// Aanleiding: 20-12-2026 veranderde een captain met de invoercode de naam van de oefencompetitie.
// Test (script 9 en de app): met de invoercode zijn naam, baan, teams, speeldagen, tee times, loting en spelers
// niet te wijzigen (velden uit, en de database negeert of weigert het), speeldatum, speelvorm en speeldag
// starten/afronden wel; met de beheercode alles.
// Gebruik: node tests/e2e-instellingen.js
const assert=require('assert');
const {reset,open,login,tab,state,put,fail,done,COMP,ADMIN}=require('./browser');
const cfgDoc=()=>state().docs['config/main'];
function check(naam,fn){try{fn();}catch(e){fail(`${naam}: ${e.message}`);}}

(async()=>{
reset();
// Database: captain stuurt een hele config met andere naam, baan, team, tee time, loting en speeldag.
check('invoercode: alleen datum, speelvorm en speeldag',()=>{
  const c0=cfgDoc(), c=JSON.parse(JSON.stringify(c0));
  c.name='Heren 1 Zondag';c.baan='Geel 1-9';c.teams[0].name='Kapers';c.playoff={1:1};
  c.sched=[{t:'07:00',tee:10,date:'2027-01-10',dateAt:'2026-12-20T10:00:00Z',vorm:'fourball'}];
  c.sessions=[{label:'Andere naam',date:'2027-01-10',start:'2027-01-10T09:00:00Z',end:''}];
  assert.ok(put('config/main',c).version);
  const n=cfgDoc();
  assert.strictEqual(n.name,'Testcompetitie');assert.ok(!n.baan);assert.strictEqual(n.teams[0].name,'Team A');
  assert.deepStrictEqual(n.playoff||{},c0.playoff||{});
  assert.strictEqual(n.sched[0].date,'2027-01-10');assert.strictEqual(n.sched[0].vorm,'fourball');
  assert.strictEqual(n.sessions[0].start,'2027-01-10T09:00:00Z');
  // tweede keer: tee time en label staan nu in de database en blijven zo
  const c2=JSON.parse(JSON.stringify(n));c2.sched[0].t='06:00';c2.sessions[0].label='Weer anders';
  put('config/main',c2);const n2=cfgDoc();
  assert.strictEqual(n2.sched[0].t,n.sched[0].t);assert.strictEqual(n2.sessions[0].label,n.sessions[0].label);
});
check('invoercode: spelers geweigerd, beheercode wel',()=>{
  const r=state().docs['rosters/t1'];
  assert.deepStrictEqual(put('rosters/t1',{players:[]}),{error:'toegang_geweigerd'});
  assert.deepStrictEqual(state().docs['rosters/t1'],r);
  assert.ok(put('rosters/t1',r,1,COMP,ADMIN).version);
});
check('beheercode: naam wijzigen',()=>{
  const c=cfgDoc();c.name='Hernoemd';assert.ok(put('config/main',c,1,COMP,ADMIN).version);
  assert.strictEqual(cfgDoc().name,'Hernoemd');
});
reset();

// App, captain: velden uit, behalve speeldatum en speelvorm; uitleg zichtbaar.
const tc=await open();const pg=tc.pg;await login(pg);await tab(pg,'instellingen');
for(const sel of ['#c-name','#c-baan','#t-name0','#se-l0','#s-t1','[data-add="1"]'])
  if(await pg.isEnabled(sel)) fail('captain kan wijzigen: '+sel);
for(const sel of ['#sd1','#sv1']) if(!await pg.isEnabled(sel)) fail('captain kan niet wijzigen: '+sel);
assert.match(await pg.innerText('main'),/alleen de beheerder/);
await done(tc,'Captain: Instellingen alleen speeldatum en speelvorm.');

// App, beheerder: naam wijzigen werkt.
const ta=await open();const pa=ta.pg;await login(pa,ADMIN,'Beheer aan');await tab(pa,'instellingen');
await pa.fill('#c-name','Door beheer');await pa.dispatchEvent('#c-name','change');await pa.waitForTimeout(800);
check('beheerder wijzigt naam',()=>assert.strictEqual(cfgDoc().name,'Door beheer'));
if(await pa.locator('text=alleen de beheerder').count()) fail('beheerder ziet de captain-uitleg');
reset();
await done(ta,'E2E rechten Instellingen geslaagd.');})();
