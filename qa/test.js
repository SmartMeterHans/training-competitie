// Test van het QA-Center zelf: hook (welke git-acties, raakt het de hoofdtak) en blokkeuze uit regels.
// Generiek: gebruikt een eigen testconfiguratie, niet die van de app. Gebruik: node <qa>/test.js
const assert=require('assert');const fs=require('fs');const {gitActies,naarHoofdtak}=require('./hook');const {kiesBlokken}=require('./qa');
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
assert.strictEqual(anders('A=/werk/kit; cd $A && git commit -m x'),0,'cd naar een variabele: onbekende map, niet meetellen');
assert.strictEqual(anders('cd "$A" && git commit -m x; cd /werk/app && git commit -m y'),1,'na cd naar een echte map telt het weer');
// Geforceerd of met volledige ref naar main (toolbox 1.0.2).
assert.strictEqual(bron('git push origin +HEAD:main','claude/x'),'HEAD','+HEAD:main');
assert.strictEqual(bron('git push --force origin HEAD:refs/heads/main','claude/x'),'HEAD','HEAD:refs/heads/main');
assert.strictEqual(bron('git push origin refs/heads/main','claude/x'),'main','refs/heads/main');
assert.strictEqual(bron('git push origin +main','claude/x'),'main','+main');
assert.ok(!naarMain('git push origin HEAD:refs/heads/claude/main-x','claude/x'),'branch met main in de naam');
// PowerShell en cmd: Set-Location/sl/chdir wisselen van map, git.exe telt als git (toolbox 1.0.2).
assert.strictEqual(anders('Set-Location /werk/kit; git commit -m x'),0,'Set-Location naar een andere repo');
assert.strictEqual(anders('Set-Location -Path /werk/kit; git commit -m x'),0,'Set-Location -Path');
assert.strictEqual(anders('sl $env:TEMP; git commit -m x'),0,'PowerShell-variabele: onbekende map');
assert.strictEqual(anders('git.exe commit -m x'),1,'git.exe');
// Beveiliging (toolbox 1.4.0): verplicht in qa.config.json; controle op verboden bestanden, geheimen, sleutel, scripts, workflows.
const {controleer}=require('./beveiliging');
const goed={beveiliging:{},blokken:{beveiliging:{controles:[{naam:'b',cmd:'node "{qa}/beveiliging.js"'}]}}};
assert.strictEqual(qa.beveiligingOntbreekt(goed),'','alles aanwezig');
assert.match(qa.beveiligingOntbreekt({blokken:{}}),/sectie "beveiliging", blok "beveiliging"/,'alles ontbreekt');
assert.match(qa.beveiligingOntbreekt({beveiliging:{},blokken:{beveiliging:{}}}),/controle met beveiliging.js/,'leeg blok telt niet');
// auto kiest beveiliging altijd bij wijzigingen, ook zonder regel (een los .xlsx in de hoofdmap); zonder wijzigingen niet.
assert.deepStrictEqual(kiesBlokken(['spelers.xlsx'],{...C,blokken:goed.blokken}).blokken,['snel','beveiliging']);
assert.deepStrictEqual(kiesBlokken([],{...C,blokken:goed.blokken}).blokken,['snel']);
const sh=crypto=>require('crypto').createHash('sha384').update('x()').digest('base64');
const B={'index.html':`<script src="https://cdn.x/a.js"></script><script src="vendor/v.js" integrity="sha384-${sh()}"></script>`,
  'vendor/v.js':'x()','config.js':'key:"sb_publishable_abcdefghijkl"','.github/workflows/a.yml':'on: push\njobs: {}',
  'geheim.txt':'k='+'sb_'+'secret_abcdefghijklmn','data/namen.csv':'a,b','b.js':'"postgres'+'://u:wachtwoord@h/db"'};
const lees=(f,ruw)=>f in B?(ruw?Buffer.from(B[f]):B[f]):null;
const r1=controleer(Object.keys(B),lees,{appBestanden:['index.html'],sleutel:{bestand:'config.js',patroon:'sb_publishable_'}});
const heeft=(r,re)=>r.fouten.some(f=>re.test(f));
assert.ok(heeft(r1,/verboden bestand in git: data\/namen.csv/),'csv');
assert.ok(heeft(r1,/Supabase secret key in geheim.txt/),'secret');
assert.ok(heeft(r1,/wachtwoord in databaselink in b.js/),'databaselink');
assert.ok(heeft(r1,/externe code van een niet-toegestaan adres: https:\/\/cdn.x\/a.js/),'extern script');
// JWT: openbare anon-sleutel mag, service_role niet.
const jwt=rol=>'eyJhbGci'+'OiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({role:rol,iss:'supabase'})).toString('base64url')+'.handtekening';
assert.deepStrictEqual(controleer(['config.js'],()=>`k="${jwt('anon')}"`,{}).fouten,[],'anon-sleutel is openbaar');
assert.ok(heeft(controleer(['x.js'],()=>`k="${jwt('service_role')}"`,{}),/service_role in x.js/),'service_role-sleutel');
// Externe bronnen: ook stylesheet, iframe, setAttribute en import(); gewone links en data-src niet.
const {externeBronnen}=require('./beveiliging');
assert.deepStrictEqual(externeBronnen('<a href="https://a">x</a><img data-src="https://b"><link rel="icon" href="https://c">\nlink.href = "https://www.google.com/search?q=";').map(x=>x.u),[],'links tellen niet');
const css=controleer(['i.html'],()=>'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X">',{appBestanden:['i.html']});
assert.ok(!css.fouten.length&&css.waarsch.some(w=>/extern stylesheet/.test(w)),'extern stylesheet: waarschuwing, geen fout');
assert.deepStrictEqual(externeBronnen('<link rel="stylesheet" href="https://f/c.css"><script src=https://s/a.js></script><iframe src="//v/x"></iframe>\nel.setAttribute("src","https://z/b.js");\nimport("https://m/x.mjs");').map(x=>x.u),
  ['https://f/c.css','https://s/a.js','//v/x','https://z/b.js','https://m/x.mjs']);
const dyn=externeBronnen('x\nimport("https://m/x.mjs");\nsc.src="https://cdn/q.js";sc.integrity="sha384-x";document.head.appendChild(sc);');
assert.deepStrictEqual(dyn.map(x=>/integrity/.test(x.stuk)),[false,true],'integrity alleen in dezelfde opdracht');
assert.ok(heeft(r1,/a.yml: geen "permissions:"/),'workflow');
assert.ok(!heeft(r1,/integrity van vendor/)&&!heeft(r1,/config.js/),'goede integrity en sleutel: geen fout');
const r2=controleer(['index.html','vendor/v.js'],(f,ruw)=>f==='vendor/v.js'?(ruw?Buffer.from('y()'):'y()'):lees(f,ruw),{appBestanden:['index.html'],externeScripts:['https://cdn.x/a.js']});
assert.ok(heeft(r2,/integrity van vendor\/v.js past niet/),'verkeerde integrity');
assert.ok(r2.waarsch.some(w=>/a.js zonder integrity/.test(w))&&!heeft(r2,/niet-toegestaan/),'toegestaan zonder SRI: waarschuwing');
assert.ok(heeft(controleer(['config.js'],()=>'JOUW_SLEUTEL',{sleutel:{bestand:'config.js',patroon:'sb_publishable_'}}),/config.js:/),'placeholder');
assert.deepStrictEqual(controleer(['a.csv'],()=>'',{toegestaneBestanden:['a.csv']}).fouten,[],'bewust toegestaan bestand');
assert.deepStrictEqual(controleer(['beveiliging.js'],f=>fs.readFileSync(__dirname+'/beveiliging.js','utf8'),{}).fouten,[],'vindt zichzelf niet');
// live-check (toolbox 1.0.3): achter een proxy opnieuw starten met NODE_USE_ENV_PROXY; netwerkfout ≠ "wijkt af".
const {moetOpnieuw,vergelijkLive}=require('./live-check');
assert.ok(moetOpnieuw({HTTPS_PROXY:'http://p:1'})&&moetOpnieuw({https_proxy:'http://p:1'}),'proxy: opnieuw starten');
assert.ok(!moetOpnieuw({})&&!moetOpnieuw({HTTPS_PROXY:'http://p:1',NODE_USE_ENV_PROXY:'1'}),'geen proxy of al ingesteld: niet');
const antw=(tekst,status=200)=>async()=>({ok:status<300,status,text:async()=>tekst});
const netfout=async()=>{const e=new Error('fetch failed');e.cause={code:'ENOTFOUND'};throw e;};
const rij=(...h)=>{let i=0;return(...a)=>h[Math.min(i++,h.length-1)](...a);};
const L=o=>vergelijkLive({url:'https://x/i.html',verwacht:'v2',naam:'origin/main',wacht:0,...o});
(async()=>{
  assert.ok((await L({haal:antw('v2\n')})).ok,'gelijk (witruimte telt niet)');
  assert.ok((await L({haal:rij(antw('v1'),antw('',404),antw('v2'))})).ok,'na publicatievertraging gelijk');
  let n=0;const r=await L({haal:(...a)=>{n++;return netfout(...a);}});
  assert.ok(!r.ok&&/niet bereikbaar \(ENOTFOUND\)/.test(r.melding)&&n===3,'netwerkfout: na 3 pogingen stoppen met duidelijke melding');
  const a=await L({haal:rij(antw('v1'),netfout),pogingen:4});
  assert.ok(!a.ok&&/wijkt na/.test(a.melding),'eerst wel antwoord, daarna netwerkfout: geen "niet bereikbaar"');
  const b=await L({haal:antw('v1'),pogingen:2});
  assert.ok(!b.ok&&/inhoud wijkt af/.test(b.melding),'blijft afwijken: reden in de melding');
  console.log('QA-Center-test geslaagd.');
})().catch(e=>{console.error(e);process.exit(1);});
