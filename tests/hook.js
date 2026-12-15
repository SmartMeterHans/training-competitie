// Test van de QA-Center-hook (qa/hook.js) en de blokkeuze (qa/qa.js): wanneer wel en wanneer niet.
// Gebruik: node tests/hook.js
const assert=require('assert');const {gitActies,raaktMain}=require('../qa/hook');const {kiesBlokken}=require('../qa/qa');
const naarMain=(cmd,branch)=>gitActies(cmd).some(a=>raaktMain(a,()=>branch));
const wel=[['git merge --ff-only origin/claude/x && git push origin main','claude/x'],['git merge --ff-only fix-startlijst','main'],
  ['git push -q origin main','claude/x'],['git push origin HEAD:main','claude/x'],['git push','main'],['git push origin','main'],
  ['cd /tmp && git push origin main','claude/x']];
const niet=[['git push -u origin claude/main-fix','claude/main-fix'],['git push -u origin claude/x','claude/x'],['git status','main'],
  ['echo "git push origin main" > /dev/null','main'],['git checkout -q main','main'],['grep -n main index.html','main']];
for(const [c,b] of wel) assert.ok(naarMain(c,b),'zou main moeten raken: '+c);
for(const [c,b] of niet) assert.ok(!naarMain(c,b),'zou main niet moeten raken: '+c);
assert.deepStrictEqual(gitActies('git add -A && git commit -qm "x"').map(a=>a.soort),['commit']);
assert.deepStrictEqual(gitActies('git merge --ff-only -q origin/claude/y')[0].ref,'origin/claude/y');
// Blokkeuze: alleen tekst → snel; app-code → ook volledig, met aandachtspunten.
assert.deepStrictEqual(kiesBlokken(['OVERDRACHT.md']).blokken,['snel']);
assert.deepStrictEqual(kiesBlokken(['tests/README.md','qa/LESSEN.md']).blokken,['snel'],'tekst in tests/ of qa/ vraagt geen e2e');
const k=kiesBlokken(['index.html','supabase/7_x.sql']);
assert.deepStrictEqual(k.blokken,['snel','volledig']); assert.strictEqual(k.letOp.length,2);
console.log('Hook-test geslaagd.');
