// Unit-tests stand volgens het NGF Competitiereglement 2026, hoofdstuk 7 (singles en greensomes over 9 holes):
//   art. 7.12 telling: per duo winst 1, gelijk 0,5, verlies 0 (= matchpunten / 2); team met meeste gewonnen holes
//             1 bonuspunt (gelijk: 0,5 elk); wedstrijd gewonnen 2, gelijk 1, verloren 0 wedstrijdpunten.
//   art. 7.13 gelijke stand: wedstrijdpunten, punten, onderlinge uitslag, totaal gewonnen holes, saldo holes,
//             gewonnen holes onderling, saldo onderling, lot.
//   art. 7.14 finale gelijk: sudden-death.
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
const allLeft=ms=>Object.assign({},...ms.map(m=>match(m,'L','L','L')));
const fase=f=>app.plan().matches.find(x=>x.fase===f);

// ---- art. 7.12: telling per wedstrijd ----
test('duopunten plus bonuspunt; gelijk aantal holes: bonus 0,5 elk',()=>{
  app.set({teams:4},match(1,'L','=','R'));              // holes 3-1, 2-2, 1-3 = 6-6
  const st=app.standings();
  assert.strictEqual(row(st,1).pts,2); assert.strictEqual(row(st,4).pts,2);
  assert.strictEqual(row(st,1).wp,1); assert.strictEqual(row(st,1).G,1);
});
test('bonuspunt beslist de wedstrijd: 1,5-1,5 in duo\'s, meer holes wint',()=>{
  app.set({teams:4},match(1,[3,1],[1,2],[2,2]));       // duo's 1,5-1,5; holes 6-5
  const st=app.standings();
  assert.strictEqual(row(st,1).pts,2.5); assert.strictEqual(row(st,4).pts,1.5);
  assert.strictEqual(row(st,1).wp,2); assert.strictEqual(row(st,4).wp,0); assert.strictEqual(row(st,1).W,1);
});
test('bonus en wedstrijdpunten pas als alle 3 duo\'s binnen zijn',()=>{
  app.set({teams:4},{m1d1:{l:3,r:1}});
  const st=app.standings();
  assert.strictEqual(row(st,1).pts,1); assert.strictEqual(row(st,1).wp,0); assert.strictEqual(row(st,1).played,0);
});
test('lege kant telt als 0',()=>{
  app.set({teams:4},{m1d1:{l:2}});
  const st=app.standings();
  assert.strictEqual(row(st,1).pts,1); assert.strictEqual(row(st,4).pts,0); assert.strictEqual(st.entered,1);
});
test('saldo = gewonnen min verloren holes',()=>{
  app.set({teams:4},match(1,[5,0],[1,4],[2,2]));
  const st=app.standings();
  assert.strictEqual(row(st,1).holes,8); assert.strictEqual(row(st,1).saldo,2); assert.strictEqual(row(st,4).saldo,-2);
});

// ---- art. 7.13: elk criterium apart (rankTeams met kunstmatige standen) ----
// T(team, wedstrijdpunten, punten, holes, verloren holes, {tegenstander:[wp, holes gewonnen, holes verloren]})
const T=(t,wp,pts,holes,against,vs={})=>({t,wp,pts,holes,against,vs:Object.fromEntries(Object.entries(vs).map(([k,[w,hl,hr]])=>[k,{wp:w,hl,hr}]))});
const rank=(teams,po)=>app.rankTeams(teams,po||{}).slice().sort((a,b)=>a.rank-b.rank||a.t-b.t).map(x=>x.t);
test('1. wedstrijdpunten gaan voor punten',()=>{
  assert.deepStrictEqual(rank([T(1,2,8,30,20),T(2,4,5,20,30)]),[2,1]);
});
test('2. punten gaan voor onderlinge uitslag',()=>{
  assert.deepStrictEqual(rank([T(1,4,5,20,20,{2:[2,6,5]}),T(2,4,6,20,20,{1:[0,5,6]})]),[2,1]);
});
test('3. onderlinge uitslag gaat voor gewonnen holes',()=>{
  assert.deepStrictEqual(rank([T(1,4,6,30,20,{2:[0,5,6]}),T(2,4,6,20,20,{1:[2,6,5]})]),[2,1]);
});
test('4. gewonnen holes gaan voor saldo',()=>{
  assert.deepStrictEqual(rank([T(1,4,6,20,19,{2:[1,6,6]}),T(2,4,6,18,10,{1:[1,6,6]})]),[1,2]);
});
test('5. saldo gaat voor onderlinge holes',()=>{
  assert.deepStrictEqual(rank([T(1,4,6,20,18,{2:[1,5,7]}),T(2,4,6,20,15,{1:[1,7,5]})]),[2,1]);
});
test('6. gewonnen holes onderling gaan voor saldo onderling',()=>{
  assert.deepStrictEqual(rank([T(1,4,6,20,15,{2:[1,7,6]}),T(2,4,6,20,15,{1:[1,6,1]})]),[1,2]);
});
test('7. saldo onderling',()=>{
  assert.deepStrictEqual(rank([T(1,4,6,20,15,{2:[1,6,2]}),T(2,4,6,20,15,{1:[1,6,5]})]),[1,2]);
});
test('8. ten slotte het lot (1 = hoogste)',()=>{
  const eq=()=>[T(1,4,6,20,15,{2:[1,6,6]}),T(2,4,6,20,15,{1:[1,6,6]})];
  const a=app.rankTeams(eq(),{}); assert.ok(a.every(x=>x.tied&&x.rank===1));
  assert.deepStrictEqual(rank(eq(),{2:1,1:2}),[2,1]);
});
test('onderling telt alleen tegen teams met gelijke wedstrijdpunten en punten',()=>{
  const a=app.rankTeams([T(1,4,6,20,15,{2:[1,6,6],3:[2,9,0]}),T(2,4,6,20,15,{1:[1,6,6]}),T(3,0,1,0,9,{1:[0,0,9]})],{});
  assert.strictEqual(a.find(x=>x.t===1).h2h,1); assert.strictEqual(a.find(x=>x.t===2).h2h,1);
});
test('drie gelijke teams die elk één keer winnen: daarna beslissen de holes',()=>{
  assert.deepStrictEqual(rank([T(1,4,6,21,15,{2:[2,6,5],3:[0,5,6]}),T(2,4,6,20,15,{1:[0,5,6],3:[2,6,5]}),T(3,4,6,22,15,{1:[2,6,5],2:[0,5,6]})]),[3,1,2]);
});
test('half ingevuld lot: wie een plaats heeft staat boven wie nog leeg is',()=>{
  const eq=()=>[1,2,3].map(t=>T(t,4,6,20,15));
  const a=app.rankTeams(eq(),{3:1});
  assert.deepStrictEqual(rank(eq(),{3:1})[0],3);
  assert.ok(a.find(x=>x.t===1).tied&&a.find(x=>x.t===2).tied&&!a.find(x=>x.t===3).tied);
});

// ---- volledige competitie en finales ----
test('volledig gelijk zonder lot: gelijke stand, finales nog niet bekend',()=>{
  app.set({teams:4},allDraw([1,2,3,4,5,6]));
  const st=app.standings();
  assert.strictEqual(st.tie,true); assert.ok(st.rows.every(r=>r.rank===1&&r.wp===3&&r.pts===6));
  assert.deepStrictEqual(app.teamsOf(fase('Grote finale'),st),[null,null]);
});
test('volledig gelijk: het lot beslist',()=>{
  app.set({teams:4,playoff:{1:2,2:1,3:3,4:4}},allDraw([1,2,3,4,5,6]));
  const st=app.standings();
  assert.deepStrictEqual(order(st),[2,1,3,4]); assert.strictEqual(st.tie,false);
});
test('half ingevuld lot zet de winnaar bovenaan',()=>{
  app.set({teams:4,playoff:{2:1}},allDraw([1,2,3,4,5,6]));
  assert.strictEqual(order(app.standings())[0],2);
});
test('zonder uitslagen is er geen gelijke stand',()=>{
  app.set({teams:4},{});
  assert.strictEqual(app.standings().tie,false);
});
test('finales: 1-2 grote finale, 3-4 troostfinale; bonuspunt telt mee; gelijk in finale: sudden-death',()=>{
  // poule: lagere teamnummer wint steeds -> 1, 2, 3, 4
  const r=Object.assign(allLeft([1,2,3,4,5,6]),
    match(8,[1,3],[1,3],[3,1]),                         // grote finale: team 2 wint 2 duo's en de holes (5-7)
    allDraw([7]),{m7sd:{w:'R'}});                       // troostfinale 2-2: sudden-death naar team 4
  app.set({teams:4},r);
  const st=app.standings();
  assert.deepStrictEqual(order(st),[1,2,3,4]);
  assert.deepStrictEqual(app.teamsOf(fase('Grote finale'),st),[1,2]); assert.deepStrictEqual(app.teamsOf(fase('Troostfinale'),st),[3,4]);
  assert.deepStrictEqual(app.finalRanking(st).map(x=>x[1]),[2,1,4,3]);
});
test('finale: bonuspunt draait 1,5-1,5 in duo\'s om naar winst',()=>{
  app.set({teams:4},Object.assign(allLeft([1,2,3,4,5,6]),match(8,[3,1],[1,2],[2,2])));
  const st=app.standings();
  assert.strictEqual(app.winner(fase('Grote finale'),st),1);
});
test('finales pas bekend als de poule compleet is',()=>{
  const r=allLeft([1,2,3,4,5,6]); delete r.m6d3;
  app.set({teams:4},r);
  const st=app.standings();
  assert.strictEqual(st.complete,false); assert.deepStrictEqual(app.teamsOf(fase('Grote finale'),st),[null,null]);
});
test('gelijke stand op plaats 2-3: finales onbekend tot het lot beslist',()=>{
  // team 1 wint alles; team 2 en 3 spelen gelijk (2-2) en winnen allebei van team 4 -> volledig gelijk
  const r=Object.assign(allLeft([1,3,5,4,6]),allDraw([2]));
  app.set({teams:4},r);
  let st=app.standings();
  assert.strictEqual(row(st,2).wp,3); assert.strictEqual(row(st,3).wp,3); assert.strictEqual(st.tie,true);
  assert.deepStrictEqual(app.teamsOf(fase('Grote finale'),st),[null,null]);
  app.set({teams:4,playoff:{3:1,2:2}},r); st=app.standings();
  assert.strictEqual(st.tie,false); assert.deepStrictEqual(app.teamsOf(fase('Grote finale'),st),[1,3]);
});
test('gelijke stand op plaats 3-4 raakt de grote finale niet',()=>{
  app.set({teams:4},Object.assign(allLeft([1,2,3,4,5]),allDraw([6])));
  const st=app.standings();
  assert.deepStrictEqual(app.teamsOf(fase('Grote finale'),st),[1,2]);
  assert.deepStrictEqual(app.teamsOf(fase('Troostfinale'),st),[null,null]);
});
test('geen finales: gedeelde plaats in eindrangschikking nog niet bekend',()=>{
  app.set({teams:2,finals:'geen'},match(1,'=','=','='));
  assert.deepStrictEqual(app.finalRanking(app.standings()).map(x=>x[1]),[null,null]);
});
test('3 teams, alleen grote finale: nummer 3 uit de poulestand',()=>{
  app.set({teams:3,finals:'groot'},allLeft([1,2,3]));
  const fr=app.finalRanking(app.standings());
  assert.strictEqual(fr[2][2],'Poulestand'); assert.strictEqual(fr[2][1],3);
});

// ---- poules: stand en finales per poule ----
test('poules: aparte stand en finales per poule',()=>{
  const teams=[1,2,3,4,5,6,7,8].map(i=>({name:'Team '+i,poule:i<=4?'A':'B'}));
  app.set({teams,finals:'beide'},{});
  const P=app.plan(); const pm=P.matches.filter(m=>!m.fase);
  // Steeds wint het team met het laagste nummer (L).
  app.set({teams,finals:'beide'},allLeft(pm.map(m=>m.m)));
  const A=app.standings('A'), B=app.standings('B');
  assert.deepStrictEqual(order(A),[1,2,3,4]); assert.deepStrictEqual(order(B),[5,6,7,8]);
  assert.ok(A.complete&&B.complete); assert.strictEqual(A.total,18);
  const f=(fs,p)=>P.matches.find(x=>x.fase===fs&&x.p===p);
  assert.deepStrictEqual(app.teamsOf(f('Grote finale','B'),A),[5,6]);   // stand van een andere poule: eigen poule telt
  assert.deepStrictEqual(app.teamsOf(f('Troostfinale','A')),[3,4]);
  assert.deepStrictEqual(app.finalRanking(B).map(x=>x[2]).slice(0,1),['Winnaar grote finale: kampioen']);
  assert.strictEqual(app.finalRanking(B).length,4);
});

if(fails.length){console.error(fails.map(f=>'MISLUKT: '+f).join('\n'));process.exitCode=1;}
else console.log('Alle stand-tests geslaagd.');
