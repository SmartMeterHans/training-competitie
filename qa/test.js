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
const goed={beveiliging:{},rechten:{geen:'x'},backend:{soort:'geen',reden:'x'},invoer:{geen:'x'},blokken:{beveiliging:{controles:['beveiliging','rechten','backend','invoertest'].map(n=>({naam:n,cmd:`node "{qa}/${n}.js"`}))}}};
const V5={verplicht:true,lessenBestaat:false};
assert.strictEqual(qa.beveiligingOntbreekt(goed,V5),'','alles aanwezig');
assert.match(qa.beveiligingOntbreekt({blokken:{}},V5),/sectie "beveiliging", blok "beveiliging", sectie "rechten".*sectie "backend"/,'alles ontbreekt');
assert.match(qa.beveiligingOntbreekt({...goed,blokken:{beveiliging:{controles:[{cmd:'node beveiliging.js'}]}}},V5),/rechten.js.*backend.js/,'rechten- en backendcontrole verplicht');
assert.match(qa.beveiligingOntbreekt({...goed,blokken:{beveiliging:{}}},V5),/controle met beveiliging.js/,'leeg blok telt niet');
assert.match(qa.beveiligingOntbreekt(goed,{verplicht:true,lessenBestaat:true}),/lessen.testVanaf/,'met LESSEN.md: testVanaf verplicht');
assert.strictEqual(qa.beveiligingOntbreekt({...goed,lessen:{testVanaf:5}},{verplicht:true,lessenBestaat:true}),'','testVanaf ingesteld');
// Eis van 1.5.0 pas verplicht als alle apps zijn aangesloten (EIS_1_5); tot dan alleen een waarschuwing.
const oud14={beveiliging:{},blokken:{beveiliging:{controles:[{cmd:'node "{qa}/beveiliging.js"'}]}}};
assert.strictEqual(qa.beveiligingOntbreekt(oud14,{verplicht:false,verplicht16:false,lessenBestaat:false}),'','oude app zonder nieuwe eis: geen weigering');
if(!qa.EIS_1_5) assert.match(qa.nieuweEisWaarschuwing(oud14,{lessenBestaat:false}),/Let op: .*sectie "rechten".*verplicht zodra/,'wel een waarschuwing');
if(qa.EIS_1_5) assert.match(qa.beveiligingOntbreekt(oud14,{lessenBestaat:false}),/sectie "rechten"/,'1.5.1: oude app zonder nieuwe eis wordt geweigerd');
assert.strictEqual(qa.nieuweEisWaarschuwing(goed,{lessenBestaat:false}),'','aangesloten app: geen waarschuwing');
// Eis van 1.6.0 (invoertest): eerst waarschuwing, verplicht met verplicht16.
const zonderInvoer={...goed,invoer:undefined,blokken:{beveiliging:{controles:goed.blokken.beveiliging.controles.slice(0,3)}}};
assert.match(qa.beveiligingOntbreekt(zonderInvoer,{...V5,verplicht16:true}),/sectie "invoer".*invoertest\.js/,'1.6: invoer en invoertest verplicht');
if(!qa.EIS_1_6) assert.match(qa.nieuweEisWaarschuwing(zonderInvoer,{lessenBestaat:false}),/Let op: .*sectie "invoer"/,'1.6: eerst een waarschuwing');
if(qa.EIS_1_6) assert.match(qa.beveiligingOntbreekt(zonderInvoer,{lessenBestaat:false}),/sectie "invoer"/,'1.6.1: app zonder invoercontrole wordt geweigerd');
{ // Invoertest: gevallen uit het schema, instelling en vergelijking.
  const IT=require('./invoertest');
  const S={doelen:{uitslag:{velden:{score:{soort:'getal',geheel:true,min:1,max:60,verplicht:true,voorbeeld:36},datum:{soort:'datum',max:'31-12-2027',voorbeeld:'23-12-2026'}}}},
    bestanden:{uitslagen:{naamPatroon:'^uitslagen-\\d{4}\\.csv$',voorbeeldNaam:'uitslagen-2026.csv',velden:{score:{soort:'getal',min:1,max:60,voorbeeld:36},naam:{voorbeeld:'Rob H.'}}}}};
  assert.strictEqual(IT.instellingFout({adapter:'x'},S),'');
  assert.match(IT.instellingFout(undefined,S),/mist sectie "invoer"/);
  assert.match(IT.instellingFout({adapter:'x'},{doelen:{a:{velden:{v:{verplicht:true}}}}}),/zonder voorbeeld/);
  assert.match(IT.instellingFout({adapter:'x'},{bestanden:{a:{velden:{v:{voorbeeld:1}}}}}),/naam of naamPatroon/);
  assert.match(IT.instellingFout({adapter:'x'},{bestanden:{a:{naamPatroon:'^a$',voorbeeldNaam:'b',velden:{v:{voorbeeld:1}}}}}),/past niet/);
  const G=IT.gevallen(S), waar=w=>G.filter(g=>g.wat.includes(w));
  assert.deepStrictEqual(G.filter(g=>g.mag).map(g=>g.wat),['uitslag: goed record','uitslagen: goed bestand'],'precies één goed geval per doel en bestand');
  for(const w of ['score = 0 ','score = 61','score = 1.5','<script>','=HYPERLINK','onbekend veld _rol','datum = "01-01-2028"','verkeerde bestandsnaam','kolommen in andere volgorde','extra kolom','kolom ontbreekt','dubbele extensie'])
    assert.ok(waar(w).length&&waar(w).every(g=>!g.mag),'invoertest maakt geval: '+w);
  assert.deepStrictEqual(IT.vergelijk(G,G.map(g=>({toegestaan:g.mag}))).fouten,[]);
  assert.ok(!IT.gevallen({doelen:{a:{positioneel:true,velden:{v:{voorbeeld:1}}}}}).some(g=>/onbekend veld/.test(g.wat)),'positioneel: geen geval met extra veld');
  const lek=IT.vergelijk(G,G.map(g=>({toegestaan:true}))).fouten;
  assert.ok(lek.length===G.length-2&&/DOORGELATEN/.test(lek[0]),'doorgelaten foute invoer wordt gemeld');
  assert.match(IT.vergelijk(G,[]).fouten[0],/0 uitkomsten/);
}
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
// Rechtentest per rol (toolbox 1.5.0).
const R=require('./rechten');
const G=[{rol:'captain',actie:'naam',mag:false},{rol:'captain',actie:'uitslag',mag:true}];
assert.deepStrictEqual(R.vergelijk(G,[{toegestaan:false},{toegestaan:true}]).fouten,[],'klopt');
assert.match(R.vergelijk(G,[{toegestaan:true},{toegestaan:true}]).fouten[0],/LUKTE, maar mag niet/,'rol kan meer dan mag');
assert.match(R.vergelijk(G,[{toegestaan:false},{toegestaan:false}]).fouten[0],/hoort te mogen/,'rol kan minder dan mag');
assert.match(R.vergelijk(G,[{fout:'x'},{toegestaan:true}]).fouten[0],/niet uit te voeren/,'adapterfout telt als fout');
assert.match(R.vergelijk(G,[{toegestaan:false}]).fouten[0],/1 uitkomsten voor 2/,'aantal');
assert.match(R.instellingFout({adapter:'x',gevallen:[{mag:true}]}),/geen enkel "mag": false/,'alleen mag bewijst niets');
assert.strictEqual(R.instellingFout({geen:'statische site'}),'');
// Backend (toolbox 1.5.0).
const BE=require('./backend');
assert.deepStrictEqual(BE.controleerSql([{naam:'a.sql',tekst:'create or replace function public.f(x int) returns int language sql security definer set search_path = x as $$ select 1 $$;'}]),[]);
assert.match(BE.controleerSql([{naam:'a.sql',tekst:'create function f() returns int language sql security definer as $$ select 1 $$;'}])[0],/zonder "set search_path"/);
assert.match(BE.controleerSql([{naam:'a.sql',tekst:'create table public.t (id int);'}])[0],/tabel t in schema public zonder RLS/);
assert.deepStrictEqual(BE.controleerSql([{naam:'a.sql',tekst:'create table t (id int); alter table t enable row level security; create table tc_private.p (id int);'}]),[],'RLS aan; ander schema telt niet');
assert.match(BE.controleerSql([{naam:'a.sql',tekst:'create function public.f() returns int as $$ select 1 $$ language sql security definer;'}])[0],/f is SECURITY DEFINER/,'definer na de body');
assert.deepStrictEqual(BE.controleerSql([{naam:'a.sql',tekst:"create function f() returns int as $f$ select 'security definer' $f$ language sql;"}]),[],'tekst in de body telt niet');
assert.deepStrictEqual(BE.controleerSql([{naam:'1.sql',tekst:'create table public.t (id int);'},{naam:'2.sql',tekst:'alter table only public.t enable row level security;'}]),[],'RLS in een later script, met only');
const V={executeAs:'USER_DEPLOYING',access:'ANYONE_ANONYMOUS'};
assert.deepStrictEqual(BE.controleerAppsScript({webapp:V},{verwacht:V,toegangscontrole:'Toegang.controleer'}),[]);
assert.match(BE.controleerAppsScript({webapp:{...V,access:'ANYONE'}},{verwacht:V,toegangscontrole:'x'})[0],/webapp.access/,'toegang gewijzigd');
assert.match(BE.controleerAppsScript({webapp:V},{verwacht:V})[0],/toegangscontrole/,'open zonder controle');
assert.deepStrictEqual(BE.controleerAppsScript({webapp:V},{verwacht:V,toegangscontrole:'src/Code.gs: check_'},()=>'function check_(c){}'),[],'controlefunctie bestaat');
assert.match(BE.controleerAppsScript({webapp:V},{verwacht:V,toegangscontrole:'src/Code.gs: check_'},()=>'function andere(){}')[0],/check_ staat niet/,'controlefunctie weg');
assert.match(BE.instellingFout({soort:'supabase'}),/project/);
assert.match(BE.opdrachtVoorClaude({soort:'supabase',project:'p',bekendeMeldingen:['lint_a: reden']}),/get_advisors.*project p.*lint_a/);
// Lessen met test (toolbox 1.5.0).
const LE=require('./lessen');
const T='| # | Probleem | Borging |\n|---|---|---|\n| 1 | oud | skill |\n| 2 | nieuw | `tests/a.test.js` |\n| 3 | nieuw | `qa.config.json` |\n';
const bestaat=f=>f==='tests/a.test.js';
assert.deepStrictEqual(LE.controleer(T,bestaat,{testVanaf:2}).zonder,[1],'oude les zonder test: alleen telling');
assert.match(LE.controleer(T,bestaat,{testVanaf:2}).fouten.join(),/les 3: geen bestaande test/,'nieuwe les zonder test: fout');
assert.match(LE.controleer('| # | x |\n|1|a|',bestaat).fouten[0],/Borging/,'kolom verplicht');
assert.match(LE.controleer(T,bestaat,{testVanaf:2,draait:()=>false}).fouten.join(),/les 2: test tests\/a.test.js draait in geen enkel blok/,'test moet ook draaien');
const dv=LE.draaitVolgensConfig({blokken:{snel:{controles:[{cmd:'node tests/a.test.js'}]}},lessen:{draaiendeMappen:['qa/']}});
assert.ok(dv('tests/a.test.js')&&dv('qa/x.js')&&!dv('tests/b.test.js'),'draait: pad in controle of map');
assert.ok(LE.draaitVolgensConfig({rechten:{adapter:'node tests/r.js'}})('tests/r.js'),'draait: rechtenadapter');
assert.ok(LE.draaitVolgensConfig({blokken:{b:{controles:[{cmd:'node "{qa}/beveiliging.js"'}]}}})('qa/beveiliging.js'),'draait: {qa} is qa/ bij een kopie');
// live-check: versie-aanduiding omhoog bij gewijzigde Apps Script-code (toolbox 1.5.0).
const {versieNietOpgehoogd:VO}=require('./live-check');
const LV={bevatUit:{bestand:'src/index.html',patroon:'app-versie" content="([^"]+)"'}};
const pag=v=>`<meta name="app-versie" content="${v}">`;
assert.strictEqual(VO({live:LV,gewijzigd:['README.md'],oud:()=>pag('1'),nieuw:()=>pag('1')}),'','geen app-code gewijzigd');
assert.match(VO({live:LV,gewijzigd:['src/Code.gs'],oud:()=>pag('1'),nieuw:()=>pag('1')}),/verhoog/,'code gewijzigd, versie gelijk');
assert.strictEqual(VO({live:LV,gewijzigd:['src/Code.gs'],oud:()=>pag('1'),nieuw:()=>pag('2')}),'','versie opgehoogd');
assert.match(VO({live:LV,gewijzigd:['src/Code.gs'],oud:()=>'',nieuw:()=>''}),/ontbreekt/,'geen aanduiding');
assert.strictEqual(VO({live:{url:'x',bestand:'index.html'},gewijzigd:['index.html']}),'','GitHub Pages: niet van toepassing');
assert.ok(require('./live-check').ontsnap("APP_VERSIE \\x3d \\x27rb-2026-12-21a\\x27 \\u003c").includes("APP_VERSIE = 'rb-2026-12-21a' <"),'Apps Script-omhulsel terugvertalen');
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
  assert.ok((await L({haal:antw('<html>…versie 86…</html>'),klopt:t=>t.includes('versie 86')})).ok,'Apps Script: bevat de versie');
  const b=await L({haal:antw('v1'),pogingen:2});
  assert.ok(!b.ok&&/inhoud wijkt af/.test(b.melding),'blijft afwijken: reden in de melding');
  console.log('QA-Center-test geslaagd.');
})().catch(e=>{console.error(e);process.exit(1);});
