// Unit-tests rangorde: punten, gewonnen holes, onderling resultaat, sudden-death, en wie de finales speelt.
// Gebruik: node tests/stand.js   (vanuit de hoofdmap van de repository)
// Schema 4 teams: m1 1-4, m2 2-3, m3 1-3, m4 2-4, m5 1-2, m6 3-4, m7 troostfinale, m8 grote finale.
const assert=require('assert');
const {loadLogic,match}=require('./lib');
const app=loadLogic();
const fails=[];
function test(name,fn){try{fn();}catch(e){fails.push(`${name}: ${e.message}`);}}
const order=st=>st.rows.map(r=>r.t);
const row=(st,t)=>st.rows.find(r=>r.t===t);
const allDraw=ms=>Object.assign({},...ms.map(m=>match(m,'=','=','=')));

// Poule waarin team 1 en 2 gelijk eindigen op punten (5) en holes (18); team 1 won het onderlinge duel (m5).
function h2hPoule(){return Object.assign(allDraw([1,2,3,6]),
  match(5,[3,1],[3,1],[0,4]),          // 1-2: team 1 wint 2-1, holes 6-6
  match(4,[3,1],[1,0],[2,2]));         // 2-4: team 2 wint 2,5-0,5, holes 6-3
}

test('winst 1, gelijk 0,5, verlies 0 per duo',()=>{
  app.set({teams:4},match(1,'L','=','R'));
  const st=app.standings();
  assert.strictEqual(row(st,1).pts,1.5); assert.strictEqual(row(st,4).pts,1.5);
  assert.strictEqual(row(st,1).holes,6); assert.strictEqual(row(st,1).G,1);
});
test('lege kant telt als 0',()=>{
  app.set({teams:4},{m1d1:{l:2}});
  const st=app.standings();
  assert.strictEqual(row(st,1).pts,1); assert.strictEqual(row(st,4).pts,0); assert.strictEqual(st.entered,1);
});
test('punten gaan voor holes',()=>{
  app.set({teams:2,finals:'geen'},match(1,[1,0],[1,0],[0,9]));
  assert.deepStrictEqual(order(app.standings()),[1,2]);
});
test('onderling resultaat beslist bij gelijke punten en holes',()=>{
  app.set({teams:4},h2hPoule());
  const st=app.standings();
  assert.strictEqual(row(st,1).pts,5); assert.strictEqual(row(st,2).pts,5);
  assert.strictEqual(row(st,1).holes,18); assert.strictEqual(row(st,2).holes,18);
  assert.deepStrictEqual(order(st),[1,2,3,4]); assert.strictEqual(st.tie,false); assert.strictEqual(st.complete,true);
});
test('holes gaan voor onderling resultaat',()=>{
  const r=h2hPoule(); r.m4d2={l:4,r:0};     // team 2 nu 21 holes, verloor wel van team 1
  app.set({teams:4},r);
  assert.deepStrictEqual(order(app.standings()).slice(0,2),[2,1]);
});
test('volledig gelijk: sudden-death beslist (1 = winnaar)',()=>{
  app.set({teams:4,playoff:{1:2,2:1,3:3,4:4}},allDraw([1,2,3,4,5,6]));
  const st=app.standings();
  assert.deepStrictEqual(order(st),[2,1,3,4]); assert.strictEqual(st.tie,false);
});
test('volledig gelijk zonder sudden-death: stand meldt gelijke stand',()=>{
  app.set({teams:4},allDraw([1,2,3,4,5,6]));
  const st=app.standings();
  assert.strictEqual(st.tie,true); assert.ok(st.rows.every(r=>r.rank===1),'alle teams rang 1');
});
test('finales: nummers 1-2 grote finale, 3-4 troostfinale, winnaars in eindrangschikking',()=>{
  const r=Object.assign(h2hPoule(),match(8,'R','R','L'),match(7,'=','=','='),{m7sd:{w:'R'}});
  app.set({teams:4},r);
  const st=app.standings(), P=app.plan();
  const gf=P.matches.find(x=>x.fase==='Grote finale'), tf=P.matches.find(x=>x.fase==='Troostfinale');
  assert.deepStrictEqual(app.teamsOf(gf,st),[1,2]); assert.deepStrictEqual(app.teamsOf(tf,st),[3,4]);
  assert.deepStrictEqual(app.finalRanking(st).map(x=>x[1]),[2,1,4,3]);
});
test('finales pas bekend als de poule compleet is',()=>{
  const r=h2hPoule(); delete r.m6d3;
  app.set({teams:4},r);
  const st=app.standings(), gf=app.plan().matches.find(x=>x.fase==='Grote finale');
  assert.strictEqual(st.complete,false); assert.deepStrictEqual(app.teamsOf(gf,st),[null,null]);
});
test('3 teams, alleen grote finale: nummer 3 uit de poulestand',()=>{
  app.set({teams:3,finals:'groot'},Object.assign(match(1,'L','L','L'),match(2,'L','L','L'),match(3,'L','L','L')));
  const st=app.standings();
  assert.strictEqual(app.finalRanking(st)[2][2],'Poulestand'); assert.ok(app.finalRanking(st)[2][1]);
});

test('gelijke stand op plaats 2-3: grote en troostfinale nog onbekend, daarna beslist door sudden-death',()=>{
  // team 2 en 3 volledig gelijk (ook onderling), team 1 duidelijk eerste, team 4 laatste
  const r=Object.assign(allDraw([2]),match(1,'L','L','L'),match(3,'L','L','L'),match(5,'L','L','L'),match(4,'L','L','L'),match(6,'L','L','L'));
  app.set({teams:4},r);
  let st=app.standings(); const P=app.plan(), gf=P.matches.find(x=>x.fase==='Grote finale');
  assert.deepStrictEqual(order(st),[1,2,3,4]); assert.strictEqual(st.tie,true);
  assert.deepStrictEqual(app.teamsOf(gf,st),[null,null]);
  assert.deepStrictEqual(app.finalRanking(st).slice(4),[]);
  app.set({teams:4,playoff:{3:1,2:2}},r); st=app.standings();
  assert.strictEqual(st.tie,false); assert.deepStrictEqual(app.teamsOf(gf,st),[1,3]);
});
test('gelijke stand op plaats 3-4 raakt de grote finale niet',()=>{
  const r=Object.assign(allDraw([6]),match(1,'L','L','L'),match(4,'L','L','L'),match(2,'L','L','L'),match(3,'L','L','L'),match(5,'L','L','L'));
  app.set({teams:4},r);
  const st=app.standings(), P=app.plan();
  assert.deepStrictEqual(app.teamsOf(P.matches.find(x=>x.fase==='Grote finale'),st),[1,2]);
  assert.deepStrictEqual(app.teamsOf(P.matches.find(x=>x.fase==='Troostfinale'),st),[null,null]);
});
test('geen finales: gedeelde plaats in eindrangschikking nog niet bekend',()=>{
  app.set({teams:2,finals:'geen'},match(1,'=','=','='));
  assert.deepStrictEqual(app.finalRanking(app.standings()).map(x=>x[1]),[null,null]);
});

// ---- Regressie: bevindingen van de tester (2 dec 2026) ----
test('regressie (bevinding 1): onopgeloste gelijke stand mag de finale-indeling niet op teamnummer beslissen',()=>{
  app.set({teams:4},allDraw([1,2,3,4,5,6]));
  const st=app.standings(), gf=app.plan().matches.find(x=>x.fase==='Grote finale');
  assert.deepStrictEqual(app.teamsOf(gf,st),[null,null],'grote finale is al ingevuld met '+JSON.stringify(app.teamsOf(gf,st)));
});
test('regressie (bevinding 2): half ingevulde sudden-death (alleen winnaar) zet de winnaar onderaan',()=>{
  app.set({teams:4,playoff:{2:1}},allDraw([1,2,3,4,5,6]));
  assert.strictEqual(order(app.standings())[0],2,'volgorde '+JSON.stringify(order(app.standings())));
});
test('regressie (bevinding 3): zonder uitslagen is er geen "gelijke stand" (sudden-death-blok verschijnt al vóór de eerste partij)',()=>{
  app.set({teams:4},{});
  assert.strictEqual(app.standings().tie,false);
});

if(fails.length){console.error(fails.map(f=>'MISLUKT: '+f).join('\n'));process.exitCode=1;}
else console.log('Alle stand-tests geslaagd.');
