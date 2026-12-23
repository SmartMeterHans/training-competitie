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
  assert.strictEqual(n.sessions[0].start,'2027-01-10T09:00:00Z');assert.strictEqual(n.sessions[0].date,'2027-01-10','datum bij starten');
  assert.ok(!n.sched[0].t&&!n.sched[0].tee,'geen tee time van een captain');assert.ok(!n.sessions[0].label,'geen speeldagnaam van een captain');
  // beheerder zet tee time en datum speeldag 2; captain met verouderd scherm mag die niet overschrijven
  const a=JSON.parse(JSON.stringify(n));a.sched[0].t='08:30';a.sessions[1]={label:'Ronde 2',date:'2027-02-14'};
  a.sessions[2]={label:'Ronde 3'};a.sessions[3]={label:'Finales'};assert.ok(put('config/main',a,1,COMP,ADMIN).version);
  const c2=JSON.parse(JSON.stringify(cfgDoc()));c2.sched[0].t='06:00';c2.sessions[1].date='';c2.sessions[0].date='2027-01-01';
  put('config/main',c2);const n2=cfgDoc();
  assert.strictEqual(n2.sched[0].t,'08:30');assert.strictEqual(n2.sessions[1].date,'2027-02-14');assert.strictEqual(n2.sessions[0].date,'2027-01-10');
  // ander aantal wedstrijden (scherm van voor een herindeling): speelschema niet overnemen
  const c3=JSON.parse(JSON.stringify(n2));c3.sched.push({date:'2027-05-05'});c3.sched[0].date='2027-05-05';
  put('config/main',c3);assert.strictEqual(cfgDoc().sched[0].date,'2027-01-10');
});
check('invoercode: spelers geweigerd, beheercode wel',()=>{
  const r=state().docs['rosters/t1'];
  assert.deepStrictEqual(put('rosters/t1',{players:[]}),{error:'alleen_beheer'});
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
// Een waarde die de database weigert (script 11) mag niet blijven staan en met de volgende opslag meegaan.
await pa.fill('#c-baan','=1+1');await pa.dispatchEvent('#c-baan','change');await pa.evaluate(()=>document.activeElement.blur());await pa.waitForTimeout(1500);
check('geweigerde baan staat niet meer op het scherm',()=>assert.ok(!cfgDoc().baan));
if(await pa.inputValue('#c-baan')) fail('geweigerde waarde bleef staan');
await pa.fill('#t-name0','Kapers');await pa.dispatchEvent('#t-name0','change');await pa.waitForTimeout(800);
check('volgende wijziging wordt wel opgeslagen',()=>assert.strictEqual(cfgDoc().teams[0].name,'Kapers'));
if(await pa.getAttribute('#t-name0','maxlength')!=='40') fail('teamnaam zonder maximale lengte');
if(await pa.locator('text=alleen de beheerder').count()) fail('beheerder ziet de captain-uitleg');
reset();
await done(ta,'E2E rechten Instellingen geslaagd.');})();
