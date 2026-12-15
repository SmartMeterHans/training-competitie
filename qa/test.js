// Test van het QA-Center zelf: hook (welke git-acties, raakt het de hoofdtak) en blokkeuze uit regels.
// Generiek: gebruikt een eigen testconfiguratie, niet die van de app. Gebruik: node qa/test.js
const assert=require('assert');const {gitActies,raaktMain}=require('./hook');const {kiesBlokken}=require('./qa');
const naarMain=(cmd,branch)=>gitActies(cmd).some(a=>raaktMain(a,()=>branch,'main'));
const wel=[['git merge --ff-only origin/claude/x && git push origin main','claude/x'],['git merge --ff-only fix-startlijst','main'],
  ['git push -q origin main','claude/x'],['git push origin HEAD:main','claude/x'],['git push','main'],['git push origin','main'],
  ['cd /tmp && git push origin main','claude/x']];
const niet=[['git push -u origin claude/main-fix','claude/main-fix'],['git push -u origin claude/x','claude/x'],['git status','main'],
  ['echo "git push origin main" > /dev/null','main'],['git checkout -q main','main'],['grep -n main index.html','main']];
for(const [c,b] of wel) assert.ok(naarMain(c,b),'zou de hoofdtak moeten raken: '+c);
for(const [c,b] of niet) assert.ok(!naarMain(c,b),'zou de hoofdtak niet moeten raken: '+c);
assert.ok(gitActies('git push origin productie').some(a=>raaktMain(a,()=>'x','productie')),'andere hoofdtak');
assert.deepStrictEqual(gitActies('git add -A && git commit -qm "x"').map(a=>a.soort),['commit']);
assert.deepStrictEqual(gitActies('git merge --ff-only -q origin/claude/y')[0].ref,'origin/claude/y');
// Blokkeuze met een testconfiguratie: tekst → alleen "altijd"; code → ook volledig, met aandachtspunten.
const C={altijd:['snel'],regels:[{paden:['index.html','supabase/','qa/'],behalve:['.md'],blok:'volledig',reden:'code'},
  {paden:['supabase/'],let_op:'script eerst'},{paden:['index.html'],let_op:'handleiding'}]};
assert.deepStrictEqual(kiesBlokken(['OVERDRACHT.md'],C).blokken,['snel']);
assert.deepStrictEqual(kiesBlokken(['qa/LESSEN.md'],C).blokken,['snel'],'tekst in een codemap vraagt geen e2e');
const k=kiesBlokken(['index.html','supabase/7_x.sql'],C);
assert.deepStrictEqual(k.blokken,['snel','volledig']); assert.deepStrictEqual(k.letOp,['script eerst','handleiding']);
// Inhoud: een schone werkmap heeft dezelfde tree-hash als HEAD (zo houdt een commit van geteste inhoud zijn resultaat).
const qa=require('./qa');
if(!qa.git('status --porcelain')) assert.strictEqual(qa.inhoud(),qa.inhoudVan('HEAD'),'inhoud() moet bij een schone werkmap gelijk zijn aan HEAD');
console.log('QA-Center-test geslaagd.');
