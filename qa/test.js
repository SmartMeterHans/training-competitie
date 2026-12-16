// Test van het QA-Center zelf: hook (welke git-acties, raakt het de hoofdtak) en blokkeuze uit regels.
// Generiek: gebruikt een eigen testconfiguratie, niet die van de app. Gebruik: node qa/test.js
const assert=require('assert');const {gitActies,naarHoofdtak}=require('./hook');const {kiesBlokken}=require('./qa');
const bron=(cmd,branch,tak='main')=>gitActies(cmd,"/p","/p").map(a=>naarHoofdtak(a,()=>branch,tak)).find(Boolean)||null;
const naarMain=(cmd,branch)=>!!bron(cmd,branch);
const wel=[['git merge --ff-only origin/claude/x && git push origin main','main'],['git merge --ff-only fix-startlijst','main'],
  ['git push origin claude/x main','claude/x'],
  ['git push -q origin main','claude/x'],['git push origin HEAD:main','claude/x'],['git push','main'],['git push origin','main'],
  ['cd /p/sub && git push origin main','claude/x']];
const niet=[['git push -u origin claude/main-fix','claude/main-fix'],['git push -u origin claude/x','claude/x'],['git status','main'],
  ['echo "git push origin main" > /dev/null','main'],['git checkout -q main','main'],['grep -n main index.html','main'],
  ['git merge origin/main','claude/x'],['git merge --abort','main'],['git push','claude/x']];
for(const [c,b] of wel) assert.ok(naarMain(c,b),'zou de hoofdtak moeten raken: '+c);
for(const [c,b] of niet) assert.ok(!naarMain(c,b),'zou de hoofdtak niet moeten raken: '+c);
assert.strictEqual(bron('git push origin productie','x','productie'),'productie','andere hoofdtak');
// De bron is wat er echt naar de hoofdtak gaat, niet de werkmap.
assert.strictEqual(bron('git push origin HEAD:main','claude/x'),'HEAD');
assert.strictEqual(bron('git push origin main','claude/x'),'main');
assert.strictEqual(bron('git push','main'),'HEAD');
assert.strictEqual(bron('git merge --ff-only origin/claude/y','main'),'origin/claude/y');
assert.deepStrictEqual(gitActies('git add -A && git commit -qm "x"',"/p","/p").map(a=>a.soort),['commit']);
assert.deepStrictEqual(gitActies('git merge --ff-only -q origin/claude/y',"/p","/p")[0].ref,'origin/claude/y');
// Blokkeuze met een testconfiguratie: tekst → alleen "altijd"; code → ook volledig, met aandachtspunten.
const C={altijd:['snel'],regels:[{paden:['index.html','supabase/','qa/'],behalve:['.md'],blok:'volledig',reden:'code'},
  {paden:['supabase/'],let_op:'script eerst'},{paden:['index.html'],let_op:'handleiding'}]};
assert.deepStrictEqual(kiesBlokken(['OVERDRACHT.md'],C).blokken,['snel']);
assert.deepStrictEqual(kiesBlokken(['qa/LESSEN.md'],C).blokken,['snel'],'tekst in een codemap vraagt geen e2e');
const k=kiesBlokken(['index.html','supabase/7_x.sql'],C);
assert.deepStrictEqual(k.blokken,['snel','volledig']); assert.deepStrictEqual(k.letOp,['script eerst','handleiding']);
// Inhoud: een schone werkmap heeft dezelfde tree-hash als HEAD (zo houdt een commit van geteste inhoud zijn resultaat).
const qa=require('./qa');
assert.match(qa.inhoudVan('HEAD'),/^[0-9a-f]{40,64}$/,'inhoudVan(HEAD) geeft een tree-hash (op Windows faalde ^ via cmd)');
if(!qa.git('status --porcelain')) assert.strictEqual(qa.inhoud(),qa.inhoudVan('HEAD'),'inhoud() moet bij een schone werkmap gelijk zijn aan HEAD');
// Algemene git-opties vóór het subcommando (zoals de publicatie-skill ze gebruikt).
assert.strictEqual(bron('git -c push.negotiate=true push -q origin main','claude/x'),'main','git -c … push');
assert.deepStrictEqual(gitActies('git -c core.autocrlf=true commit -m x',"/p","/p").map(a=>a.soort),['commit'],'git -c … commit');
assert.deepStrictEqual(gitActies('git --no-pager -c a=b commit -m x',"/p","/p").map(a=>a.soort),['commit']);
// Alleen git in het eigen project telt.
const P='/werk/app', anders=(cmd,start=P)=>gitActies(cmd,start,P).length;
assert.strictEqual(anders('cd /werk/kit && git commit -m x'),0,'cd naar een andere repo');
assert.strictEqual(anders('git -C /werk/kit commit -m x'),0,'git -C met een andere repo');
assert.strictEqual(anders('cd sub && git commit -m x'),1,'submap van het project telt wel');
assert.strictEqual(anders('git commit -m x','/werk/kit'),0,'shell staat al in een andere repo');
assert.strictEqual(anders('cd /werk/kit && git status; cd /werk/app && git commit -m x'),1,'terug naar het project');
console.log('QA-Center-test geslaagd.');
