// Test van het wijzigingenlog (supabase/12_wijzigingen.sql) op de testdatabase; eerst: bash tests/setup-db.sh.
// Gebruik: node tests/wijzigingen.js
const assert=require('assert');
const {reset,state,put,importDocs,fail,call,COMP,ADMIN,BASE_CFG}=require('./browser');
const {sql,lit}=require('./srv');
const lijst=(comp=COMP)=>JSON.parse(sql(`select coalesce(jsonb_agg(jsonb_build_object('path',path,'old',old,'new',new) order by at desc,id desc),'[]') from tc_private.changes where comp_id=${lit(comp)}`));
const paden=()=>lijst().map(w=>w.path);
const leeg=()=>sql('delete from tc_private.changes');
function check(naam,fn){try{fn();}catch(e){fail(`${naam}: ${e.message}`);}}

reset();leeg();
check('uitslag met oude en nieuwe waarde',()=>{
  put('results/m1d1',{l:3,r:1});put('results/m1d1',{l:3,r:2});
  const [b,a]=lijst();
  assert.deepStrictEqual([a.old,a.new,b.old,b.new],[null,{l:3,r:1},{l:3,r:1},{l:3,r:2}]);
});
check('twee captains kort na elkaar: beide waarden blijven staan, ook na terugzetten van de score',()=>{
  leeg();put('results/m1d1',{l:1,r:3});put('results/m1d1',{l:3,r:2});
  assert.deepStrictEqual(lijst().map(w=>w.new),[{l:3,r:2},{l:1,r:3}]);leeg();
});
check('zelfde waarde opnieuw en ongewijzigd terugzetten: geen regel',()=>{
  put('results/m1d1',{l:3,r:2});importDocs(state().docs);assert.deepStrictEqual(paden(),[]);
});
check('niet bereikbaar via de API',()=>assert.throws(()=>sql('set role anon; select * from tc_private.changes')));
check('terugzetten met een andere waarde: één regel, van oud naar nieuw',()=>{
  importDocs({...state().docs,'results/m1d1':{l:5,r:0}});
  assert.deepStrictEqual(lijst(),[{path:'results/m1d1',old:{l:3,r:2},new:{l:5,r:0}}]);leeg();
});
check('oefencompetitie: niets bijgehouden, oudere regels blijven',()=>{
  put('results/m1d2',{l:1,r:0});assert.strictEqual(paden().length,1);
  importDocs({...state().docs,'config/main':{...BASE_CFG,oefen:true}});put('results/m1d3',{l:1,r:0});
  assert.deepStrictEqual(paden(),['results/m1d2']);
});
check('bijhouden mislukt: invoer gaat door',()=>{
  reset();sql('alter table tc_private.changes rename to changes_weg');
  try{assert.ok(put('results/m2d1',{l:2,r:0}).version);}finally{sql('alter table tc_private.changes_weg rename to changes');}
});
check('verwijderde competitie: regels ook weg',()=>{
  const r=JSON.parse(call('tc_admin',{p_code:ADMIN,p_action:'create',p_args:{docs:{'config/main':{name:'Proef',teams:[]}},edit:'proef-invoer-1'}}));
  assert.strictEqual(lijst(r.id).length,1);
  assert.ok(JSON.parse(call('tc_admin',{p_code:ADMIN,p_action:'delete',p_args:{comp:r.id}})).ok);
  assert.strictEqual(sql(`select count(*) from tc_private.changes where comp_id=${lit(r.id)}`),'0');
});

reset();leeg();
if(!process.exitCode) console.log('Wijzigingenlog geslaagd.');
