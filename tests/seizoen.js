// Test van tools/seizoen: importvoorbeeld (zonder database) en de SQL van maak-sql.js op de testdatabase.
// Gebruik: bash tests/setup-db.sh && node tests/seizoen.js
const assert=require('assert'),fs=require('fs'),path=require('path');
const {pick}=require('./lib'),{sql,lit}=require('./srv');
const {oefen,opstellingen,teamsEruit}=require('../tools/seizoen/maak-sql');

// 1. Het importvoorbeeld heeft precies de kolommen die de app herkent.
{const {parseCsv,rowsToComps}=pick(['parseCsv','rowsToComps','toHcp','POULES'],'const comps0=()=>[];');
  const r=rowsToComps(parseCsv(fs.readFileSync(path.join(__dirname,'../tools/seizoen/README.md'),'utf8').match(/```csv\n([^`]*)```/)[1]));
  assert(!r.err&&!r.warn.length,r.err||r.warn.join());assert.strictEqual(r.comps.length,1);
  assert.deepStrictEqual(r.comps[0].teams.map(t=>t.name+t.poule),['Heren 1A','Heren 2A','Dames 1B','Dames 2B']);
  assert.deepStrictEqual(r.comps[0].teams[0].players[1],{raw:'Jan van der Test',hcp:7.2});}

// 2. Eigen competitie met 10 teams in twee poules (fictief).
const ID='seizoen-t',OEF='seizoen-o';
const weg=()=>sql(`delete from tc_private.competitions where id in ('${ID}','${OEF}'); delete from tc_private.backups where comp_id in ('${ID}','${OEF}');`);
const docsVan=id=>JSON.parse(sql(`select coalesce(jsonb_object_agg(path,data),'{}') from tc_private.cdocs where comp_id='${id}'`));
const versie=id=>Number(sql(`select version from tc_private.competitions where id='${id}'`));
const cfg0={name:'Seizoentest',teams:Array.from({length:10},(_,i)=>({name:'Team '+(i+1),rule:'vrij',poule:i<5?'A':'B'})),
  sessions:[1,2,3,4,5].map(r=>({label:'Ronde '+r})).concat({label:'Finaledag',date:'2027-03-13'})};
weg();
try{
  sql(`insert into tc_private.competitions(id,sort) values ('${ID}',9);`);
  const start={'config/main':cfg0};for(let t=1;t<=10;t++) start['lineups/t1r6']={assign:{t1p0:''}},start['rosters/t'+t]={players:Array.from({length:7},(_,p)=>({id:`t${t}p${p}`,name:`Speler${t}${p} T.`,hcp:30-p*2}))};
  sql(`insert into tc_private.cdocs(comp_id,path,data) select '${ID}',key,value from jsonb_each(${lit(start)});`);

  // Opstellingen op handicap: laagste twee in duo 1 (A), hoogste speler reserve; vrije ronde overgeslagen.
  sql(opstellingen(docsVan(ID),ID,versie(ID)).sql);
  let d=docsVan(ID);assert.deepStrictEqual(d['lineups/t1r6'].assign,{t1p6:'A',t1p5:'A',t1p4:'B',t1p3:'B',t1p2:'C',t1p1:'C'});
  assert.strictEqual(Object.keys(d).filter(p=>p.startsWith('lineups/')).length,50);   // 4 poulerondes + finale, 10 teams
  assert.throws(()=>opstellingen(d,ID,versie(ID)),/Niets in te vullen/);

  // Twee teams eruit: teams schuiven door met hun eigen spelers, twee poules van 4, finaledag behouden, reservekopie gemaakt.
  // Finaleopstelling wijkt af en ronde 1 is al gestart: finale verhuist mee (6 -> 4), rondes zijn weer open.
  const finale={t1p0:'A',t1p1:'A',t1p2:'B',t1p3:'B',t1p4:'C',t1p5:'C'};
  sql(`update tc_private.cdocs set data=${lit({assign:finale})} where comp_id='${ID}' and path='lineups/t1r6';
    update tc_private.cdocs set data=jsonb_set(data,'{sessions,0}','{"label":"Ronde 1","start":"2027-01-01T09:00:00Z","end":"2027-01-01T11:00:00Z"}') where comp_id='${ID}' and path='config/main';
    update tc_private.competitions set view_hash='x' where id='${ID}';`);d=docsVan(ID);
  const v=versie(ID),uit=teamsEruit(d,ID,v,['Team 3','Team 7']);
  sql(uit.sql);const n=docsVan(ID),c=n['config/main'];
  assert.deepStrictEqual(c.teams.map(t=>t.name),['Team 1','Team 2','Team 4','Team 5','Team 6','Team 8','Team 9','Team 10']);
  assert.strictEqual(c.sched.length,16);assert.deepStrictEqual(c.sessions.map(s=>s.label),['Ronde 1','Ronde 2','Ronde 3','Finaledag']);assert.strictEqual(c.sessions[3].date,'2027-03-13');
  c.teams.forEach((t,i)=>{const o=t.name.split(' ')[1];assert(n['rosters/t'+(i+1)].players[0].id.startsWith(`t${o}p`));
    for(let r=1;r<=4;r++) assert(Object.keys(n[`lineups/t${i+1}r${r}`].assign).every(p=>p.startsWith(`t${o}p`)),`opstelling ${t.name} ronde ${r}`);});
  assert.deepStrictEqual(n['lineups/t1r4'].assign,finale);assert(c.sessions.every(s=>!s.start&&!s.end));
  assert(!n['rosters/t9']);assert.strictEqual(versie(ID),v+1);
  assert.strictEqual(sql(`select count(*) from tc_private.backups where comp_id='${ID}' and version=${v}`),'1');
  assert.throws(()=>sql(uit.sql));assert.deepStrictEqual(docsVan(ID),n);   // tweede keer: andere versie, niets gewijzigd
  assert.strictEqual(teamsEruit(d,ID,1,['Team 3'],{'Team 6':'A'}).sql.includes('"poule":"B"'),true);
  assert.throws(()=>teamsEruit(d,ID,1,['Bestaat niet']),/bestaat niet/);
  const metNaam=(i,name)=>{const x=JSON.parse(JSON.stringify(d));x['config/main'].teams[i].name=name;return x;};
  assert.throws(()=>teamsEruit(metNaam(6,'Team 3'),ID,1,['Team 3']),/2 keer/);
  assert.throws(()=>teamsEruit(metNaam(0,'A$x$; select 1 --'),ID,1,['Team 3']),/Onverwachte tekst/);
  assert.throws(()=>teamsEruit(Object.assign({'results/m1d1':{l:3,r:1}},d),ID,1,['Team 3']),/uitslagen/);

  // Oefencompetitie: kopie met spelers en opstellingen, oranje, zonder uitslagen en zonder invoercode; bron ongewijzigd.
  sql(`insert into tc_private.cdocs(comp_id,path,data) values ('${ID}','results/m1d1','{"l":3,"r":1}');
    update tc_private.cdocs set data=jsonb_set(data,'{sessions,0,end}','"2027-01-01T11:00:00Z"')||'{"closing":"x","playoff":{"1":1}}' where comp_id='${ID}' and path='config/main';`);
  const bron=docsVan(ID);sql(oefen(ID,OEF));const o=docsVan(OEF);
  assert(o['config/main'].oefen===true&&o['config/main'].name==='Oefencompetitie'&&!o['results/m1d1']&&o['lineups/t1r1']);
  assert(o['config/main'].sessions.length===4&&o['config/main'].sessions.every(s=>!s.start&&!s.end)&&o['config/main'].sessions[3].label==='Finaledag');
  assert(!('closing' in o['config/main']));assert.deepStrictEqual(o['config/main'].playoff,{});
  assert.strictEqual(sql(`select view_hash from tc_private.competitions where id='${OEF}'`),'x');
  assert.strictEqual(sql(`select edit_hash is null from tc_private.competitions where id='${OEF}'`),'t');
  assert.deepStrictEqual(docsVan(ID),bron);
}finally{weg();}
console.log('Seizoenstest geslaagd.');
