// End-to-end test poules binnen één competitie (eerst: bash tests/setup-db.sh).
// Test: poule kiezen per team (Instellingen), schema per poule met vrije teams, stand per poule,
// finales per poule in één finaleronde, poule vast zodra er uitslagen zijn.
// Gebruik: node tests/e2e-poules.js
const assert=require('assert');
const {reset,open,login,tab,click,state,put,fail,done,ADMIN}=require('./browser');
const cfgDoc=()=>state().docs['config/main'];
function check(naam,fn){try{fn();}catch(e){fail(`${naam}: ${e.message}`);}}
const teams=['T1','T2','T3','T4','T5','T6'].map(name=>({name,rule:'vrij'}));

(async()=>{
reset({},{name:'Poules',teams});const t=await open();const pg=t.pg;await login(pg,ADMIN,'Beheer aan');   // poules: alleen beheerder (script 9)
await tab(pg,'instellingen');
for(let i=0;i<6;i++){await pg.selectOption(`#t-poule${i}`,i<3?'A':'B');await pg.waitForTimeout(300);}
await pg.waitForTimeout(1500);
const c=cfgDoc();
check('poules opgeslagen',()=>assert.deepStrictEqual(c.teams.map(x=>x.poule),['A','A','A','B','B','B']));
assert.match(await pg.innerText('main'),/6 teams in 2 poules \(Poule A: 3, Poule B: 3\): 3 rondes/);
assert.match(await pg.innerText('main'),/Grote finale A/);
// Ronde 1: één wedstrijd per poule, één vrij team per poule.
await tab(pg,'uitslagen');await click(pg,'[data-sess="1"]');
const r1=await pg.innerText('main');
check('ronde 1',()=>{assert.match(r1,/Poule A · Wedstrijd 1/i);assert.match(r1,/Poule B · Wedstrijd 2/i);assert.match(r1,/zijn deze ronde vrij/);});
// Alle poulewedstrijden: het eerste team wint alles.
const P=c.sched.length; // 6 poule + 2 finales
for(let m=1;m<=6;m++) for(let d=1;d<=3;d++) put(`results/m${m}d${d}`,{l:3,r:1});
await pg.waitForTimeout(3500);
await tab(pg,'stand');
const st=await pg.innerText('main');
check('stand per poule',()=>{assert.match(st,/Poule A · Poulestand/);assert.match(st,/Poule B · Poulestand/);assert.match(st,/Poule B · Eindrangschikking/);});
await tab(pg,'uitslagen');await click(pg,'[data-sess="4"]');
const fin=await pg.innerText('main');
check('finales per poule',()=>{assert.strictEqual(P,8);assert.match(fin,/Grote finale A/i);assert.match(fin,/Grote finale B/i);assert.doesNotMatch(fin,/Nr 1 poule/);});
// Gelijke grote finale: sudden death via de app moet echt in de database komen (les 24).
const gf=8;
for(let d=1;d<=3;d++) put(`results/m${gf}d${d}`,{l:2,r:2});
await pg.waitForTimeout(3500);
for(const [kant,wil] of [['R','R'],['L','L'],['L','']]){
  await click(pg,`[data-sd="${gf}|${kant}"]`,1200);
  check('sudden death '+(wil||'leeg'),()=>assert.deepStrictEqual(state().docs[`results/m${gf}sd`],{w:wil}));
}
await tab(pg,'instellingen');
assert.ok(await pg.isDisabled('#t-poule0'),'poulekeuze moet vast staan');
await tab(pg,'startlijst');
assert.match(await pg.innerText('main'),/Vrij: .* en /);
await done(t,'E2E poules geslaagd.');})().catch(e=>{fail(e.message);process.exit(1);});
