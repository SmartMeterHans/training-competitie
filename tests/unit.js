// Unit-tests zonder database: speelschema, namen verkorten en teams plakken.
// Gebruik: node tests/unit.js   (vanuit de hoofdmap van de repository)
const assert=require('assert');
const {pick}=require('./lib');
const lib=pick(['rondsysteem','POULES','pouleGroups','buildPlan','anonNames','parseTeams','TV','SUFRE','baseName','capW','splitName','toHcp']);
const buildPlan=lib.buildPlan;

// 1. Rondsysteem: elk paar precies één keer, elk team één keer per ronde
for(let N=2;N<=10;N++){
  const P=buildPlan(N,N>=4?'beide':'groot'), pairs=new Set();
  for(let r=1;r<=P.R;r++){const seen=new Set();
    for(const m of P.matches.filter(x=>x.s===r)){assert(!seen.has(m.L)&&!seen.has(m.R),`N=${N} ronde ${r}: team dubbel`);seen.add(m.L);seen.add(m.R);pairs.add(m.L+'-'+m.R);}
    for(const t of P.byes[r]||[])seen.add(t); assert.strictEqual(seen.size,N,`N=${N} ronde ${r}: niet alle teams`);}
  assert.strictEqual(pairs.size,N*(N-1)/2,`N=${N}: paren`);
}
// Bij 4 teams moet het schema gelijk blijven aan het oorspronkelijke (bestaande uitslagen!)
assert.deepStrictEqual(buildPlan(4,'beide').matches.map(m=>m.fase||`${m.L}-${m.R}`),['1-4','2-3','1-3','2-4','1-2','3-4','Troostfinale','Grote finale']);

// Poules: per poule iedereen tegen iedereen, rondes gelijk op, één finaleronde met finales per poule.
{const pl=['A','A','B','A','B','B','A','B','A','B'], P=buildPlan(10,'beide',pl), pairs=new Set();
  assert.strictEqual(P.R,5); assert.strictEqual(P.poule,20); assert.strictEqual(P.fs,6);
  for(let r=1;r<=P.R;r++){const seen=new Set([...(P.byes[r]||[])]);
    for(const m of P.matches.filter(x=>x.s===r)){assert.strictEqual(pl[m.L-1],m.p);assert.strictEqual(pl[m.R-1],m.p);seen.add(m.L);seen.add(m.R);pairs.add(m.L+'-'+m.R);}
    assert.strictEqual(seen.size,10,`ronde ${r}: niet alle teams`); assert.strictEqual(P.byes[r].length,2);}
  assert.strictEqual(pairs.size,20);
  assert.deepStrictEqual(P.matches.filter(m=>m.fase).map(m=>m.fase+' '+m.p),['Troostfinale A','Grote finale A','Troostfinale B','Grote finale B']);
  // Allemaal dezelfde poule = geen poules: schema gelijk aan het gewone.
  assert.deepStrictEqual(buildPlan(4,'beide',['A','A','A','A']).matches.map(m=>m.fase||`${m.L}-${m.R}`),buildPlan(4,'beide').matches.map(m=>m.fase||`${m.L}-${m.R}`));
  // Kleine poule: alleen grote finale (3 teams) of geen (1 team).
  assert.deepStrictEqual(buildPlan(7,'beide',['A','A','A','A','B','B','B']).matches.filter(m=>m.fase).map(m=>m.fase+' '+m.p),['Troostfinale A','Grote finale A','Grote finale B']);
}

// 2. Namen verkorten
assert.deepStrictEqual(lib.anonNames(['Rob Hendriks','Jan Willem de Vries','Bakker, Piet','Andre van der Kuip (c)','Rob H.']),
  ['Rob He.','Jan Willem V.','Piet B.','Andre K. ©','Rob H.']);
assert.deepStrictEqual(lib.anonNames(['Jan Kok','Jan Kramer']),['Jan Ko.','Jan Kr.']);

// 3. Teams plakken
const t=lib.parseTeams('Heren 1\nHeren 2\nHeren 3',true); assert.deepStrictEqual(t.map(x=>x.name),['Heren 1','Heren 2','Heren 3']);
const t2=lib.parseTeams('Heren 1:\nRob Hendriks 2,1\nPiet Jansen\t18,3\n\nHeren 2:\nKees Bakker +1,2 (c)',true);
assert.strictEqual(t2.length,2); assert.strictEqual(t2[0].players[1].hcp,18.3); assert.strictEqual(t2[1].players[0].hcp,-1.2);

// 4. Invoer gelijk aan wat de app echt schrijft (code-review 23-12: sudden death schreef L/R, schema had l/r)
{ const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8'), inv=JSON.parse(fs.readFileSync(path.join(root,'invoer.json'),'utf8'));
  const app=[...new Set([...html.matchAll(/data-sd="\$\{mt\.m\}\|([A-Za-z]+)"/g)].map(m=>m[1]))].sort();
  assert.deepStrictEqual(inv.doelen['sudden death'].velden.w.opties.slice().sort(),app,'sudden death: invoer.json gelijk aan de knoppen in de app');
  const sql=fs.readFileSync(path.join(root,'supabase','11_invoer_inhoud.sql'),'utf8');
  for(const w of app) assert(sql.includes(`'${w}'`),`script 11 accepteert sudden-death-winnaar ${w}`);
  // handicap: de app accepteert wat de database accepteert (-10 t/m 54)
  assert.strictEqual(lib.toHcp('+10'),-10); assert.strictEqual(lib.toHcp('+11'),null); assert.strictEqual(lib.toHcp('54'),54); assert.strictEqual(lib.toHcp('55'),null);
}
console.log('Alle unit-tests geslaagd.');
