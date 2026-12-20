// End-to-end test nieuwe competitieronde (eerst: bash tests/setup-db.sh).
// Controleert: archief r<n> met stand en uitslagen, uitslagen en opstellingen gewist, spelers en teams behouden,
// cfg.round verhoogd, sudden-death en speeldagen leeg, oudere archieven blijven, en een uitslag die nog
// onderweg is (debounce) mag niet in de nieuwe ronde terechtkomen (ook niet van een tweede apparaat, dat
// tijdens het afsluiten een wachtscherm ziet), een verouderde config wordt geweigerd, en uitslagen of opstellingen
// uit een andere ronde of van een oude app worden geweigerd (script 6). Nieuwe competitieronde en terugzetten
// alleen met de beheercode (script 7).
// Gebruik: node tests/e2e-competitieronde.js
const assert=require('assert');
const {reset,BASE_CFG,open,login,state,put,importDocs,fail,done,COMP,CODE,ADMIN}=require('./browser');
const docsOf=(st,pre)=>Object.keys(st.docs).filter(p=>p.startsWith(pre)).sort();
function check(name,fn){try{fn();}catch(e){fail(`${name}: ${e.message}`);}}

async function newRound(pg,n){
  await pg.click('[data-tab=stand]');await pg.click('[data-nrgo]');await pg.click('[data-nrok]');
  await pg.waitForFunction(n=>document.querySelector('#toast').textContent.includes(`Competitieronde ${n} gestart`),n,{timeout:20000})
    .catch(()=>fail(`geen bevestiging voor competitieronde ${n}`));
}

(async()=>{
// Beginstand: competitie zonder archief, met uitslagen, opstelling, sudden-death en speeldagen.
const cfg0=Object.assign({},BASE_CFG,{playoff:{1:1},
  sessions:[{label:'Dag 1',date:'2026-11-01',start:'2026-11-01T09:00:00Z',end:'2026-11-01T13:00:00Z'},{label:'Dag 2',date:'2026-11-08'},{label:'Dag 3'},{label:'Finales'}]});
const rosters=reset({'results/m1d1':{l:3,r:1},'results/m1d2':{l:2,r:2},'results/m1d3':{l:0,r:4},'results/m5d1':{l:5,r:0},
  'lineups/t1r1':{assign:{t1p1:'A',t1p2:'A'}}},cfg0);

// Captain (invoercode): geen knop Nieuwe competitieronde en geen Export terugzetten; de database weigert het ook.
const tc=await open();await login(tc.pg);
await tc.pg.click('[data-tab=stand]');
if(await tc.pg.$('[data-nrgo]')) fail('captain ziet de knop Nieuwe competitieronde');
await tc.pg.click('[data-tab=instellingen]');
if(await tc.pg.$('#imp-file')) fail('captain ziet Export terugzetten');
await done(tc,'Captain zonder nieuwe competitieronde.');
check('invoercode: geen nieuwe ronde, geen archief, geen terugzetten (script 7)',()=>{
  const c0=state().docs['config/main'];
  assert.deepStrictEqual(put('config/main',Object.assign({},c0,{round:2})),{error:'toegang_geweigerd'});
  assert.deepStrictEqual(put('archive/r1',{round:1}),{error:'toegang_geweigerd'});
  assert.deepStrictEqual(importDocs({'config/main':c0},COMP,CODE),{error:'toegang_geweigerd'});
  assert.ok(put('config/main',Object.assign({},c0,{baan:'Golfparc'})).version,'zelfde ronde mag wel');
  assert.ok(!state().docs['archive/r1']);
});

const t=await open();const pg=t.pg;
await login(pg,ADMIN,'Beheer aan');
await newRound(pg,2);
let st=state(), c=st.docs['config/main'], a=st.docs['archive/r1']||{};

check('archief r1 bestaat',()=>assert.ok(st.docs['archive/r1']));
check('archief bevat ronde, uitslagen, stand en spelers',()=>{
  assert.strictEqual(a.round,1);
  assert.deepStrictEqual(a.results&&a.results.m1d1,{l:3,r:1});
  assert.strictEqual((a.poule||[]).length,4);
  assert.strictEqual((a.teams||[])[0].players.length,6);
  assert.strictEqual(a.period,'1-11-2026 t/m 8-11-2026');
});
check('uitslagen en opstellingen gewist',()=>{assert.deepStrictEqual(docsOf(st,'results/'),[]);assert.deepStrictEqual(docsOf(st,'lineups/'),[]);});
check('spelers behouden',()=>{for(const p in rosters) assert.deepStrictEqual(st.docs[p],rosters[p],p);});
check('config: ronde 2, teams behouden, sudden-death en speeldagen leeg',()=>{
  assert.strictEqual(c.round,2);
  assert.deepStrictEqual(c.teams.map(x=>x.name),['Team A','Team B','Team C','Team D']);
  assert.deepStrictEqual(c.playoff,{});
  assert.deepStrictEqual(c.sessions.map(s=>s.label),['Dag 1','Dag 2','Dag 3','Finales']);
  assert.ok(c.sessions.every(s=>!s.date&&!s.start&&!s.end),JSON.stringify(c.sessions));
});
if(!(await pg.innerText('#subtitle')).includes('Competitieronde 2')) fail('ondertitel toont geen Competitieronde 2');
if(!(await pg.innerText('#view')).includes('Eerdere competitierondes')) fail('archief niet zichtbaar bij Stand');

// Ronde 2 -> 3, met een uitslag die net is ingevoerd en nog niet is opgeslagen (opslaan wacht 450 ms).
await pg.click('[data-tab=uitslagen]');
await pg.click('[data-step="1|1|l|1"]');
await newRound(pg,3);
await pg.waitForTimeout(2500);   // ruim na alle debounce-timers
st=state(); c=st.docs['config/main'];
check('oudere archieven blijven bewaard',()=>assert.deepStrictEqual(docsOf(st,'archive/'),['archive/r1','archive/r2']));
check('regressie: config na snelle nieuwe ronde staat op ronde 3',()=>assert.strictEqual(c.round,3,'round='+c.round));
check('regressie: uitslag van vlak vóór de nieuwe ronde lekt niet in de nieuwe ronde',()=>assert.deepStrictEqual(docsOf(st,'results/'),[]));
check('regressie: die uitslag staat wel in het archief van ronde 2',()=>assert.deepStrictEqual(((st.docs['archive/r2']||{}).results||{}).m1d1,{l:1,r:0}));

// Twee apparaten: captain (t2) voert een uitslag in vlak voordat de organisator een nieuwe ronde start.
// Verwacht: t2 ziet binnen enkele seconden het wachtscherm, de uitslag komt in het archief en niet in de nieuwe ronde,
// en daarna kan t2 weer invoeren.
const t2=await open();const pg2=t2.pg;await login(pg2);
await pg2.click('[data-tab=uitslagen]');
await pg.click('[data-tab=stand]');await pg.click('[data-nrgo]');
await pg2.click('[data-step="1|1|l|1"]');
await pg.click('[data-nrok]');
const locked=await pg2.waitForSelector('#closing',{timeout:6000}).then(()=>true,()=>false);
if(!locked) fail('tweede apparaat toont geen wachtscherm binnen 6 s');
else if(await pg2.$('[data-step]')) fail('tweede apparaat kan tijdens het wachten nog invoeren');
await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Competitieronde 4 gestart'),null,{timeout:20000}).catch(()=>fail('geen bevestiging voor competitieronde 4'));
await pg2.waitForSelector('[data-step]',{timeout:5000}).catch(()=>fail('tweede apparaat komt niet terug in het invulscherm'));
st=state(); c=st.docs['config/main'];
check('twee apparaten: ronde 4, uitslag captain in archief r3, niet in ronde 4',()=>{
  assert.strictEqual(c.round,4); assert.ok(!c.closing,'vergrendeling niet opgeheven');
  assert.deepStrictEqual(docsOf(st,'results/'),[]);
  assert.deepStrictEqual(((st.docs['archive/r3']||{}).results||{}).m1d1,{l:1,r:0});
});
if(t2.errs.length) fail('JS-fouten tweede apparaat: '+t2.errs.join('; '));
await t2.browser.close();

// Servercontrole (supabase/5_ronde_bewaken.sql): een verouderde app mag de ronde niet terugzetten.
check('verouderde config (lagere ronde) wordt geweigerd',()=>{
  assert.deepStrictEqual(put('config/main',Object.assign({},c,{round:3})),{error:'verouderd'});
  assert.deepStrictEqual(put('config/main',Object.assign({},c,{round:undefined})),{error:'verouderd'});
  assert.strictEqual(state().docs['config/main'].round,4);
});
check('config van dezelfde ronde mag gewoon',()=>{assert.ok(put('config/main',Object.assign({},c,{baan:'Testbaan'})).version);});

// Servercontrole (supabase/6_ronde_uitslagen.sql): uitslagen en opstellingen alleen in de huidige ronde (4).
check('uitslag en opstelling: alleen huidige ronde, oude app geweigerd',()=>{
  assert.ok(put('results/m2d1',{l:2,r:1},4).version,'huidige ronde');
  assert.deepStrictEqual(put('results/m2d2',{l:1,r:0},3),{error:'verouderd'});
  assert.deepStrictEqual(put('lineups/t1r2',{assign:{}},5),{error:'verouderd'});
  assert.deepStrictEqual(put('results/m2d2',{l:1,r:0},null),{error:'app_verouderd'});
  assert.deepStrictEqual(put('lineups/t1r2',{assign:{}},null),{error:'app_verouderd'});
  assert.ok(put('rosters/t1',state().docs['rosters/t1'],null,COMP,ADMIN).version,'spelers mogen ook zonder rondenummer');
  const d=state().docs; assert.deepStrictEqual(d['results/m2d1'],{l:2,r:1}); assert.ok(!d['results/m2d2']); assert.ok(!d['lineups/t1r2']);
});

// Apparaat dat de nieuwe ronde (nog) niet heeft gezien: zijn uitslag wordt geweigerd en hij krijgt een melding.
await t.ctx.route('**/rpc/tc_state',r=>r.abort());
put('config/main',Object.assign({},state().docs['config/main'],{round:5}),1,COMP,ADMIN);
await t.pg.click('[data-tab=uitslagen]');await t.pg.click('[data-sess="1"]');
await t.pg.click('[data-step="1|3|l|1"]');
await t.pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('nieuwe competitieronde gestart'),null,{timeout:5000})
  .catch(()=>fail('verouderd apparaat krijgt geen melding'));
await t.ctx.unroute('**/rpc/tc_state');
check('uitslag van een verouderd apparaat komt niet in de nieuwe ronde',()=>{assert.ok(!state().docs['results/m1d3']);});

await done(t,'E2E nieuwe competitieronde geslaagd.');})();
