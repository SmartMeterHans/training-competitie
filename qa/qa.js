// QA-Center (hans-kit, plugin hans-toolbox; versie: .claude-plugin/plugin.json) — draait de controles uit qa.config.json in logische blokken.
// Gebruik (vanuit de app-map; <qa> = deze map: de plugin hans-toolbox, of qa/ in een app met een kopie):
//           node <qa>/qa.js <blok>      bijv. snel, volledig, publiceren, handleiding
//           node <qa>/qa.js naar-main   de enige ingang vóór een merge naar main: weigert of draait auto + beveiliging
//           node <qa>/qa.js auto        kiest de blokken op grond van wat er is gewijzigd t.o.v. de hoofdtak
//           node <qa>/qa.js lijst       toont de blokken, wanneer ze horen en welke skills erbij horen
//           node <qa>/qa.js controleer  is een QA-kopie in de app ongewijzigd? (qa/QA-VERSIE.json; zonder kopie: niets te doen)
//   --stil  alleen de samenvatting (voor de hook)
// App-map: $QA_PROJECT, anders $CLAUDE_PROJECT_DIR (de hook), anders de git-repo van de huidige map.
// In een controle in qa.config.json staat {qa} voor deze map, bijv. "node \"{qa}/live-check.js\"".
// Het resultaat per blok komt in .git/qa-laatste.json van de app (nooit in een commit), met de inhoud (git tree-hash)
// waarop het draaide: een commit van geteste inhoud houdt zo zijn resultaat.
// Generiek: alles wat per app verschilt, staat in qa.config.json. Uitbreiden zonder deze code te wijzigen.
// Bron: hans-kit/plugins/hans-toolbox/skills/qa-center/scripts/. Niet in een app wijzigen.
const {spawnSync}=require('child_process');const fs=require('fs');const path=require('path');const crypto=require('crypto');
// Een kopie in een app (tools/qa-naar-app.js, voor een GitHub Action) heeft qa/QA-VERSIE.json naast zich.
const KOPIE=fs.existsSync(path.join(__dirname,'QA-VERSIE.json'));
let _root,_gitDir,_cfg;
function root(){
  if(_root) return _root;
  const p=process.env.QA_PROJECT||process.env.CLAUDE_PROJECT_DIR;
  if(p) return _root=path.resolve(p);
  const r=spawnSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'});
  return _root=r.status===0?path.resolve(r.stdout.trim()):process.cwd();
}
const gitDir=()=>_gitDir||(_gitDir=path.resolve(root(),git('rev-parse --git-dir')||'.git'));
// De opdracht om deze runner te starten, voor meldingen (volledig pad: klopt als plugin en als kopie).
// Aanhalingstekens zelf zetten, niet met JSON.stringify: dat maakt van elke \ op Windows \\ (C:\\Users\\…).
const opdracht=()=>'node "'+__filename+'"';
const heeftConfig=()=>fs.existsSync(path.join(root(),'qa.config.json'));
const cfg=()=>_cfg||(_cfg=JSON.parse(fs.readFileSync(path.join(root(),'qa.config.json'),'utf8')));
const laatstePad=()=>path.join(gitDir(),'qa-laatste.json');
const hoofdtak=()=>cfg().hoofdtak||'origin/main';                 // bijv. origin/main
// Remote en branch van de hoofdtak: "origin/release/v2" → {remote:'origin', tak:'release/v2'}; "main" → {remote:'', tak:'main'}.
const hoofdtakDelen=()=>{const h=hoofdtak(), i=h.indexOf('/');return i<0?{remote:'',tak:h}:{remote:h.slice(0,i),tak:h.slice(i+1)};};
// {qa} in een opdracht wordt deze map. Zet hem in de configuratie tussen aanhalingstekens: "node \"{qa}/live-check.js\"".
const sh=(cmd,opts={})=>spawnSync(cmd.replace(/\{qa\}/g,()=>__dirname),{shell:true,cwd:root(),encoding:'utf8',...opts});
// git zonder shell: op Windows is de shell cmd, en die eet tekens als ^ op (HEAD^{tree} werd HEAD{tree}).
// Daarom alleen argumenten zonder spaties of aanhalingstekens.
const gitR=(args,env)=>spawnSync('git',args.split(/\s+/).filter(Boolean),{cwd:root(),encoding:'utf8',...(env?{env:{...process.env,...env}}:{})});
const git=(args,env)=>{const r=gitR(args,env);return r.status===0?r.stdout.trim():'';};

// Gewijzigde bestanden t.o.v. de hoofdtak. Zonder ref: de branch plus niet-gecommitte en nieuwe bestanden.
// Lukt de vergelijking niet (hoofdtak ontbreekt, ondiepe kloon), dan eerst ophalen; lukt het dan nog niet,
// dan telt alles als gewijzigd: liever te veel testen dan stil overslaan.
// De hoofdtak vers ophalen (als hij op een remote staat).
const haalHoofdtak=()=>{const {remote,tak}=hoofdtakDelen();if(remote)git(`fetch -q ${remote} ${tak}`);};
function gewijzigd(ref,{ophalen=true,stil=false}={}){
  const diff=()=>gitR(`diff --name-only ${hoofdtak()}...${ref||'HEAD'}`);
  let r=diff();
  if(r.status!==0&&ophalen){haalHoofdtak();r=diff();}
  if(r.status!==0){if(!stil)console.error(`QA: vergelijken met ${hoofdtak()} lukt niet; alles telt als gewijzigd.`);return git('ls-files').split('\n').filter(Boolean);}
  if(ref) return r.stdout.split('\n').filter(Boolean);
  const uit=[r.stdout,git('diff --name-only HEAD'),git('ls-files --others --exclude-standard')].join('\n');
  return [...new Set(uit.split('\n').map(s=>s.trim()).filter(Boolean))];
}
// Inhoud van de werkmap als git tree-hash (zoals hij gecommit zou worden), zonder de echte index te raken.
function inhoud(){
  const env={GIT_INDEX_FILE:path.join(gitDir(),'index-qa')};   // in .git, anders telt hij zelf mee
  git('read-tree HEAD',env);git('add -A',env);const t=git('write-tree',env);
  try{fs.unlinkSync(env.GIT_INDEX_FILE);}catch(e){}
  return t;
}
const inhoudVan=ref=>git(`rev-parse ${ref}^{tree}`);

// Welke blokken en aandachtspunten volgen uit de gewijzigde bestanden (regels in qa.config.json).
// Een pad eindigend op / is een map; "behalve" sluit bestanden uit op hun einde (bijv. ".md").
function kiesBlokken(bestanden,c=cfg()){
  const blokken=[...(c.altijd||[])], letOp=[], redenen=[];
  for(const r of c.regels||[]){
    const raak=bestanden.filter(f=>r.paden.some(p=>p.endsWith('/')?f.startsWith(p):f===p)&&!(r.behalve||[]).some(x=>f.endsWith(x)));
    if(!raak.length) continue;
    if(r.blok&&!blokken.includes(r.blok)){blokken.push(r.blok);redenen.push(`${r.blok}: ${r.reden} (${raak.slice(0,3).join(', ')}${raak.length>3?', …':''})`);}
    if(r.let_op) letOp.push(r.let_op);
  }
  // Blok beveiliging bij elke stap naar main met wijzigingen, ook als geen regel het kiest (een los .xlsx in de hoofdmap).
  if((c.blokken||{}).beveiliging&&bestanden.length&&!blokken.includes('beveiliging')){blokken.push('beveiliging');redenen.push('beveiliging: verplicht bij elke stap naar main');}
  return {blokken,letOp,redenen};
}
// Een blok draaien, met de blokken uit "ook" eerst. Geeft true als alles slaagde.
function draai(naam,{stil=false,gedaan=new Set()}={}){
  const b=cfg().blokken[naam]; if(!b) throw new Error(`Onbekend blok: ${naam}. Kies uit: ${Object.keys(cfg().blokken).join(', ')}.`);
  let ok=true;
  for(const o of b.ook||[]) if(!gedaan.has(o)) ok=draai(o,{stil,gedaan})&&ok;
  gedaan.add(naam);
  const boom=inhoud();                                  // de inhoud waarop de controles draaien (vóór, niet na)
  const log=stil?()=>{}:console.log;
  log(`\n== QA ${naam} ==  ${b.wanneer}`);
  const fouten=[];
  for(const k of b.controles||[]){
    if(k.overslaanAls&&sh(k.overslaanAls,{stdio:'ignore'}).status===0){log(`  -  ${k.naam} (al in orde)`);continue;}
    const t0=Date.now(), r=sh(k.cmd), s=((Date.now()-t0)/1000).toFixed(1);
    if(r.status===0){log(`  ✓  ${k.naam} (${s} s)`);continue;}
    fouten.push(k.naam);
    log(`  ✗  ${k.naam} (${s} s): ${k.cmd}`);
    log(((r.stdout||'')+(r.stderr||'')).trim().split('\n').slice(-12).map(l=>'     '+l).join('\n'));
  }
  const res={ok:ok&&!fouten.length,fouten,inhoud:boom,tijd:new Date().toISOString()};
  let alles={};try{alles=JSON.parse(fs.readFileSync(laatstePad(),'utf8'));}catch(e){}
  alles[naam]=res;fs.writeFileSync(laatstePad(),JSON.stringify(alles,null,2));
  log(res.ok?`  => ${naam}: geslaagd`:`  => ${naam}: MISLUKT (${fouten.join(', ')||'zie hierboven'})`);
  for(const s of b.skills||[]) log(`  Skill: ${s}`);
  if(b.daarna) log(`  Daarna: ${b.daarna}`);
  return res.ok;
}
// Is de QA-kopie ongewijzigd? Vergelijkt de bestanden met de hashes in qa/QA-VERSIE.json (geschreven door
// hans-kit tools/qa-naar-app.js). Geeft een lijst met afwijkingen (leeg = in orde) en de versie-info.
function controleerKopie(){
  const p=path.join(__dirname,'QA-VERSIE.json');
  if(!fs.existsSync(p)) return {info:null,fout:['qa/QA-VERSIE.json ontbreekt (kopie niet gemaakt met tools/qa-naar-app.js)']};
  const info=JSON.parse(fs.readFileSync(p,'utf8')), fout=[];
  for(const [f,h] of Object.entries(info.bestanden||{})){
    const q=path.join(root(),f);
    if(!fs.existsSync(q)){fout.push(f+' ontbreekt');continue;}
    // Zelfde hash als hans-kit tools/kopie.js: tekst met LF-regeleinden (een CRLF-checkout op Windows telt niet als wijziging).
    const b=fs.readFileSync(q), tekst=Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n'),'utf8');
    if(crypto.createHash('sha256').update(tekst).digest('hex')!==h) fout.push(f+' is gewijzigd');
  }
  return {info,fout};
}
// Beveiliging is verplicht voor elke app (regel van Hans, 21-12-2026): een sectie "beveiliging" en een blok "beveiliging"
// dat beveiliging.js draait. Ontbreekt iets, dan slaagt auto niet, faalt publiceren en meldt de hook het bij main.
// Sinds toolbox 1.5.0 horen daar ook bij: rechtentest per rol (rechten.js), backend-controle (backend.js) en, als de
// app qa/LESSEN.md heeft, lessen.testVanaf (een les telt pas met een test). Die nieuwe eis geldt pas als alle apps
// zijn aangesloten (besluit Hans 21-12-2026). Sinds toolbox 1.5.1 (23-12-2026, alle apps aangesloten) verplicht.
// Toolbox 1.6.0: invoertest (regel Hans 23-12-2026, elke app: wat elk veld en importbestand mag, nooit scripts).
// Zelfde aanpak: eerst een waarschuwing (EIS_1_6 false), verplicht zodra alle apps zijn aangesloten.
const EIS_1_5=true, EIS_1_6=false;
function eisen(c=cfg(),{lessenBestaat}={}){
  const basis=[], nieuw=[], b=(c.blokken||{}).beveiliging, cmds=b?(b.controles||[]).map(k=>k.cmd||'').join('\n'):'';
  if(!c.beveiliging) basis.push('sectie "beveiliging"');
  if(!b) basis.push('blok "beveiliging"');
  else if(!/beveiliging\.js/.test(cmds)) basis.push('controle met beveiliging.js in blok "beveiliging"');
  if(!c.rechten) nieuw.push('sectie "rechten" (of {"geen": "reden"})');
  if(!c.backend) nieuw.push('sectie "backend" (soort supabase, apps-script of geen)');
  if(b) for(const s of ['rechten','backend']) if(!new RegExp(s+'\\.js').test(cmds)) nieuw.push(`controle met ${s}.js in blok "beveiliging"`);
  if(lessenBestaat===undefined){const L=c.lessen||{};lessenBestaat=fs.existsSync(path.join(root(),L.bestand||'qa/LESSEN.md'));}
  if(lessenBestaat&&!Number.isFinite((c.lessen||{}).testVanaf)) nieuw.push('lessen.testVanaf (eerste lesnummer dat een test moet hebben)');
  const nieuw16=[];
  if(!c.invoer) nieuw16.push('sectie "invoer" (schema en adapter, of {"geen": "reden"})');
  if(b&&!/invoertest\.js/.test(cmds)) nieuw16.push('controle met invoertest.js in blok "beveiliging"');
  return {basis,nieuw,nieuw16};
}
const mistTekst=m=>m.length?`qa.config.json mist ${m.join(', ')}. Verplicht voor elke app; zie voorbeeld.qa.config.json van de skill qa-center.`:'';
// Geeft een lege tekst als alles er is. verplicht: ook de eis van 1.5.0 (standaard: EIS_1_5).
// verplicht16: ook de eis van 1.6.0 (standaard: EIS_1_6).
function beveiligingOntbreekt(c=cfg(),{verplicht=EIS_1_5,verplicht16=EIS_1_6,lessenBestaat}={}){
  const {basis,nieuw,nieuw16}=eisen(c,{lessenBestaat});
  return mistTekst([...basis,...(verplicht?nieuw:[]),...(verplicht16?nieuw16:[])]);
}
// Waarschuwing zolang een nieuwe eis nog niet verplicht is.
function nieuweEisWaarschuwing(c=cfg(),opts={}){
  const {nieuw,nieuw16}=eisen(c,opts), w=[...(EIS_1_5?[]:nieuw),...(EIS_1_6?[]:nieuw16)];
  return w.length?`Let op: qa.config.json mist ${w.join(', ')}. Wordt verplicht zodra alle apps zijn aangesloten; zie voorbeeld.qa.config.json.`:'';
}
// Kies en draai de blokken bij de gewijzigde bestanden. Faalt ook als de beveiliging niet is ingesteld.
function auto({stil=false}={}){
  haalHoofdtak();                                       // verouderde hoofdtak geeft valse "let op"-meldingen
  const f=gewijzigd(), k=kiesBlokken(f);
  console.log(`Gewijzigd t.o.v. ${hoofdtak()}: ${f.length} bestand(en). Blokken: ${k.blokken.join(', ')}.`);
  for(const r of k.redenen) console.log('  Reden: '+r);
  for(const l of k.letOp) console.log('  Let op: '+l);
  const gedaan=new Set();let ok=true;for(const b of k.blokken) ok=draai(b,{stil,gedaan})&&ok;
  const mist=beveiligingOntbreekt();if(mist){console.error('QA: '+mist);ok=false;}
  const w=nieuweEisWaarschuwing();if(w) console.log('QA: '+w);
  return ok;
}
// De enige ingang voor de stap naar main (regel van Hans, 21-12-2026). Weigert eerst wat niet mag, draait dan auto
// (met het verplichte blok beveiliging) en noemt de skills en de vervolgstappen. Andere skills verwijzen hiernaar.
// Weigert: beveiliging niet ingesteld, niet-gecommitte wijzigingen, of de branch is geen fast-forward van de hoofdtak.
function naarMain({stil=false}={}){
  const c=cfg(), weiger=[];
  const mist=beveiligingOntbreekt(c);if(mist) weiger.push(mist);
  if(git('status --porcelain')) weiger.push('Er zijn niet-gecommitte wijzigingen: commit eerst, dan opnieuw.');
  haalHoofdtak();
  const ff=gitR(`merge-base --is-ancestor ${hoofdtak()} HEAD`).status;
  if(ff!==0) weiger.push(`De branch is geen fast-forward van ${hoofdtak()}: rebase eerst op ${hoofdtak()} en test opnieuw.`);
  // Apps Script (live.bevatUit): bij gewijzigde app-code moet de versie-aanduiding omhoog, anders bewijst publiceren niets.
  const vw=require('./live-check').versieNietOpgehoogd({live:c.live,gewijzigd:gewijzigd(),oud:f=>git(`show ${hoofdtak()}:${f}`),nieuw:f=>git(`show HEAD:${f}`)});
  if(vw) weiger.push(vw);
  if(weiger.length){console.error('QA naar-main GEWEIGERD:\n'+weiger.map(w=>'  - '+w).join('\n'));return false;}
  // Een les telt pas met een test (regel Hans 21-12-2026): ingebouwd, niet per app uit te zetten.
  const les=sh(`node "${path.join(__dirname,'lessen.js')}"`);
  if(!stil||les.status) console.log((les.stdout||'')+(les.stderr||''));
  let ok=auto({stil})&&les.status===0;
  const backendStap=require('./backend').opdrachtVoorClaude(c.backend);
  const skills=[...new Set([...Object.values(c.blokken).flatMap(b=>b.skills||[]).filter(s=>/code-review|security-review/.test(s)),...(c.naarMainSkills||[])])];
  console.log(`\n== QA naar-main: ${ok?'blokken geslaagd':'MISLUKT, niet naar main'} ==`);
  if(ok){
    console.log('Nog doen, in deze volgorde:');
    for(const s of skills) console.log('  - Skill: '+s);
    if(backendStap) console.log('  - '+backendStap);
    console.log('  - Gevonden fouten of lekken eerst oplossen en opnieuw "naar-main" draaien.');
    if(c.naarMainMelding) console.log('  - '+c.naarMainMelding);
    console.log(`  - Mergen (fast-forward) en in een aparte opdracht pushen; daarna ${opdracht()} publiceren${c.live?'':' (als de app een blok publiceren heeft)'}.`);
  }
  return ok;
}
// Laatste resultaat van een blok: {ok, fouten, inhoud, tijd} of null.
function laatste(naam){try{return JSON.parse(fs.readFileSync(laatstePad(),'utf8'))[naam]||null;}catch(e){return null;}}

module.exports={KOPIE,EIS_1_5,EIS_1_6,opdracht,root,heeftConfig,cfg,git,hoofdtak,hoofdtakDelen,controleerKopie,gewijzigd,inhoud,inhoudVan,kiesBlokken,draai,laatste,eisen,beveiligingOntbreekt,nieuweEisWaarschuwing,auto,naarMain};

if(require.main===module){
  if(!heeftConfig()){console.error(`QA: geen qa.config.json in ${root()}. Draai vanuit de app-map, of zet QA_PROJECT. Aansluiten: zie skill qa-center.`);process.exit(2);}
  const args=process.argv.slice(2), stil=args.includes('--stil'), wat=args.find(a=>!a.startsWith('--'))||'lijst';
  if(wat==='lijst'){
    console.log(`QA-Center voor ${cfg().app}. Blokken:`);
    for(const [n,b] of Object.entries(cfg().blokken)) console.log(`- ${n}: ${b.wanneer}${b.skills?' Skills: '+b.skills.join('; ')+'.':''}`);
    console.log(`Vóór een merge naar main: ${opdracht()} naar-main`);process.exit(0);
  }
  if(wat==='controleer'){
    if(!KOPIE){console.log('QA-Center draait als plugin (hans-toolbox): geen kopie te controleren.');process.exit(0);}
    const {info,fout}=controleerKopie();
    if(fout.length){console.error(`QA-kopie wijkt af${info?' van hans-kit QA-Center v'+info.versie:''}: ${fout.join(', ')}. Verbeter in hans-kit en kopieer opnieuw.`);process.exit(1);}
    console.log(`QA-kopie ongewijzigd: hans-kit QA-Center v${info.versie} (${info.commit}), ${Object.keys(info.bestanden).length} bestanden.`);process.exit(0);
  }
  if(wat==='auto') process.exit(auto({stil})?0:1);
  if(wat==='naar-main') process.exit(naarMain({stil})?0:1);
  const ok=draai(wat,{stil});
  // Publiceren draait altijd (live gelijk aan main), maar faalt zolang de beveiliging niet is ingesteld.
  const mist=wat==='publiceren'&&beveiligingOntbreekt();if(mist) console.error('QA: '+mist);
  process.exit(ok&&!mist?0:1);
}
