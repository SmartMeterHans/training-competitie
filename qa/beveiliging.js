// Beveiligingscontrole van het QA-Center (blok "beveiliging", alleen bij de laatste stap naar main).
// Generiek: alles wat per app verschilt staat in qa.config.json onder "beveiliging". Gebruik vanuit de app-map:
//   node "<qa>/beveiliging.js"        (exitcode 1 bij een fout; waarschuwingen laten de controle slagen)
// Controleert in de bestanden die in git staan:
//   1. geen verboden bestanden (Excel, CSV, mail, Word, sleutels, exports, reservekopieën, .env), plus extraVerboden;
//   2. geen geheimen (Supabase secret key, JWT, privésleutel, wachtwoord in databaselink, GitHub-/Google-sleutel);
//   3. optioneel: het sleutelbestand bevat de openbare sleutel (sleutel.patroon), geen placeholder;
//   4. externe code (script, iframe, import()) in appBestanden alleen van adressen uit externeScripts (zonder integrity:
//      waarschuwing); een extern stylesheet geeft een waarschuwing;
//      eigen scripts met integrity: de vingerafdruk past bij het bestand;
//   5. elke GitHub-workflow beperkt zijn rechten (permissions:).
// Daarna toont het de bewuste keuzes van Hans (bewusteKeuzes): niet repareren, wel voorleggen bij een wijziging.
const fs=require('fs'),path=require('path'),crypto=require('crypto');

const VERBODEN=['\\.(xlsx|xlsm|xls|csv|eml|msg|docx|doc|env|pem|key|p12|pfx|dump|bak)$','(^|/)\\.env(\\.|$)',
  '(^|/)(export|backup|reservekopie)[^/]*\\.(json|sql|zip)$'];
// Patronen in stukjes, zodat dit script zichzelf niet vindt.
const GEHEIM=[
  ['Supabase secret key',new RegExp('sb_'+'secret_[A-Za-z0-9_-]{10,}')],
  ['JWT-token met service_role',new RegExp('eyJhbGci'+'[A-Za-z0-9_-]{10,}\\.([A-Za-z0-9_-]{20,})','g'),
    m=>{try{const p=JSON.parse(Buffer.from(m[1],'base64url').toString('utf8'));return p.role!=='anon';}catch(e){return true;}}],
  ['privésleutel',new RegExp('-----BEGIN [A-Z ]*'+'PRIVATE KEY-----')],
  ['wachtwoord in databaselink',new RegExp('(postgres(ql)?|mysql|mongodb(\\+srv)?):'+'//[^\\s:/@"\']+:[^\\s@"\']{3,}@')],
  ['GitHub-token',new RegExp('gh[pousr]_'+'[A-Za-z0-9]{30,}|github_pat_'+'[A-Za-z0-9_]{30,}')],
  ['Google-sleutel',new RegExp('AIza'+'[0-9A-Za-z_-]{35}')],
  ['OpenAI/Anthropic-sleutel',new RegExp('sk-'+'(ant-)?[A-Za-z0-9_-]{30,}')],
];
const BINAIR=/\.(png|jpe?g|gif|ico|webp|woff2?|ttf|otf|pdf|docx|mp4|mp3|zip)$/i;

// Externe code in een pagina: <script src>, <link href> (stylesheet, preload, modulepreload), <iframe src>,
// en in script .src=, setAttribute('src'|'href', …) en import(…). Geeft [{u: adres, stuk: tag of opdracht}].
// Gewone links (<a href>) en data-src tellen niet. Een adres zonder schema (//host) telt als extern.
function externeBronnen(t){
  const uit=[], ext=/^(https?:)?\/\//i, waarde=a=>(a||'').replace(/^["']|["']$/g,'');
  for(const m of t.matchAll(/<(script|link|iframe)\b[^>]*>/gi)){
    const tag=m[0], naam=m[1].toLowerCase(), attr=naam==='link'?'href':'src';
    if(naam==='link'&&!/\brel\s*=\s*["']?[^"'>]*\b(stylesheet|preload|modulepreload|import)\b/i.test(tag)) continue;
    const a=tag.match(new RegExp(`(?:^|\\s)${attr}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`,'i'));
    if(a&&ext.test(waarde(a[1]))) uit.push({u:waarde(a[1]),stuk:tag,css:naam==='link'&&/\bstylesheet\b/i.test(tag)});
  }
  const stukVan=i=>{const van=Math.max(t.lastIndexOf(';',i),t.lastIndexOf('\n',i)), nl=t.indexOf('\n',i), ac=t.indexOf('appendChild',i);
    return t.slice(van,ac>=0&&(nl<0||ac<nl)?ac:(nl>=0?nl:i+300));};
  // Alleen src: href in script is meestal een gewone link (a.href = zoekadres), geen code.
  for(const m of t.matchAll(/(?:\.src\s*=\s*|setAttribute\(\s*["']src["']\s*,\s*|\bimport\(\s*)["'`]((?:https?:)?\/\/[^"'`]+)["'`]/g))
    uit.push({u:m[1],stuk:stukVan(m.index)});
  return uit;
}

// Kern zonder bestandssysteem (testbaar): bestanden = paden in git, lees(pad) = inhoud, C = qa.config.json → beveiliging.
function controleer(bestanden,lees,C={}){
  const fouten=[],waarsch=[];
  const verboden=[...VERBODEN,...(C.extraVerboden||[])].map(p=>new RegExp(p,'i'));
  for(const f of bestanden) if(verboden.some(r=>r.test(f))&&!(C.toegestaneBestanden||[]).includes(f)) fouten.push(`verboden bestand in git: ${f}`);
  for(const f of bestanden.filter(f=>!BINAIR.test(f))){
    const t=lees(f)||'';
    // Een JWT telt alleen als geheim als hij geen openbare anon-sleutel is (Supabase legacy anon key mag in de app).
    for(const [naam,re,echt] of GEHEIM) if(echt?[...t.matchAll(re)].some(echt):re.test(t)) fouten.push(`${naam} in ${f}`);
  }
  if(C.sleutel&&C.sleutel.bestand){
    const t=lees(C.sleutel.bestand);
    if(t==null) fouten.push(`${C.sleutel.bestand} ontbreekt`);
    else if(C.sleutel.patroon&&!new RegExp(C.sleutel.patroon).test(t)) fouten.push(`${C.sleutel.bestand}: ${C.sleutel.omschrijving||'openbare sleutel'} niet gevonden (placeholder of verkeerde sleutel?)`);
  }
  const toegestaan=C.externeScripts||[];
  for(const f of C.appBestanden||[]){
    const t=lees(f); if(t==null){fouten.push(`${f} ontbreekt (beveiliging.appBestanden)`);continue;}
    for(const {u,stuk,css} of externeBronnen(t)){
      // Een extern stylesheet (bijv. Google Fonts) voert geen code uit en kan vaak geen vaste integrity hebben: waarschuwing.
      if(css&&!toegestaan.includes(u)){waarsch.push(`${f}: extern stylesheet ${u.slice(0,80)} (privacy: de bezoeker wordt bij die partij bekend; liever zelf meeleveren)`);continue;}
      if(!toegestaan.includes(u)){fouten.push(`${f}: externe code van een niet-toegestaan adres: ${u} (na afweging in beveiliging.externeScripts, met integrity)`);continue;}
      if(!/integrity/.test(stuk)) waarsch.push(`${f}: ${u} zonder integrity (SRI)`);
    }
    for(const m of t.matchAll(/src\s*=\s*["']([^"':]+\.js)["'][^\n]{0,80}?integrity\s*=\s*["']sha(256|384|512)-([^"']+)["']/g)){
      const [,src,bits,want]=m, inh=lees(src,true);
      if(inh==null){fouten.push(`${f}: ${src} ontbreekt`);continue;}
      if(crypto.createHash('sha'+bits).update(inh).digest('base64')!==want) fouten.push(`${f}: integrity van ${src} past niet bij het bestand`);
    }
  }
  for(const f of bestanden.filter(f=>/^\.github\/workflows\/.+\.ya?ml$/.test(f)))
    if(!/^permissions:/m.test(lees(f)||'')) fouten.push(`${f}: geen "permissions:" (rechten zo laag mogelijk, bijv. "permissions: {}" of "contents: read")`);
  return {fouten,waarsch};
}
module.exports={controleer,externeBronnen,VERBODEN,GEHEIM};

if(require.main===module){
  const qa=require('./qa');
  if(!qa.heeftConfig()){console.error('Beveiliging: geen qa.config.json in '+qa.root());process.exit(2);}
  const C=qa.cfg().beveiliging;
  if(!C){console.error('Beveiliging: qa.config.json heeft geen sectie "beveiliging". Zie voorbeeld.qa.config.json van de skill qa-center.');process.exit(1);}
  // -z en quotePath uit: namen met é of ö komen anders met aanhalingstekens terug en ontsnappen aan de controle.
  const ls=require('child_process').spawnSync('git',['-c','core.quotePath=false','ls-files','-z'],{cwd:qa.root(),encoding:'utf8'});
  const bestanden=ls.stdout.split('\0').filter(Boolean);
  const lees=(f,ruw)=>{try{return fs.readFileSync(path.join(qa.root(),f),ruw?undefined:'utf8');}catch(e){return null;}};
  const {fouten,waarsch}=controleer(bestanden,lees,C);
  for(const w of waarsch) console.log('  let op: '+w);
  for(const k of C.bewusteKeuzes||[]) console.log('  bewuste keuze (voorleggen bij een wijziging): '+k);
  if(fouten.length){for(const e of fouten) console.error('  FOUT: '+e);process.exit(1);}
  console.log(`Beveiligingscontrole geslaagd: ${bestanden.length} bestanden, ${waarsch.length} waarschuwing(en).`);
}
