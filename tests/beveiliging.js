// Beveiligingscontrole zonder browser (QA-blok beveiliging, vóór de laatste stap naar main).
// Leest de instellingen uit "beveiliging" in qa.config.json, zodat hetzelfde script in andere apps past.
// Controleert:
//   1. geen verboden bestanden in git (Excel, CSV, mail, exports, reservekopieën, sleutels);
//   2. geen geheimen in de bestanden in git (secret key, service_role-token, privésleutel, wachtwoord in een databaselink);
//   3. de sleutel in config.js is een publishable key, geen placeholder;
//   4. externe scripts in de app alleen van toegestane adressen (zonder integrity: waarschuwing);
//      eigen scripts met integrity: vingerafdruk klopt met het bestand;
//   5. elke GitHub-workflow beperkt zijn rechten (permissions).
// Daarna toont het de bewuste keuzes (beveiliging.bewusteKeuzes) als herinnering; die worden niet gerepareerd.
// Gebruik: node tests/beveiliging.js   (exitcode 1 bij een fout; waarschuwingen laten de controle slagen)
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
const C=JSON.parse(fs.readFileSync(path.join(ROOT,'qa.config.json'),'utf8')).beveiliging||{};
const fouten=[],waarsch=[];
const bestanden=execFileSync('git',['ls-files','-z'],{cwd:ROOT,encoding:'utf8'}).split('\0').filter(Boolean);
const lees=f=>{try{return fs.readFileSync(path.join(ROOT,f),'utf8');}catch(e){return '';}};

// 1. Verboden bestanden (namen of persoonsgegevens horen niet in een openbare repo).
const verboden=(C.verbodenBestanden||[]).map(p=>new RegExp(p,'i'));
for(const f of bestanden) if(verboden.some(r=>r.test(f))) fouten.push(`verboden bestand in git: ${f}`);

// 2. Geheimen. De patronen staan in stukjes, zodat dit script zichzelf niet vindt.
const GEHEIM=[
  ['Supabase secret key',new RegExp('sb_'+'secret_[A-Za-z0-9_-]{10,}')],
  ['JWT-token (service_role?)',new RegExp('eyJhbGci'+'[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{20,}')],
  ['privésleutel',new RegExp('-----BEGIN [A-Z ]*'+'PRIVATE KEY-----')],
  ['wachtwoord in databaselink',new RegExp('postgres(ql)?:'+'//[^\\s:/@]+:[^\\s@]{3,}@')],
  ['GitHub-token',new RegExp('gh[pousr]_'+'[A-Za-z0-9]{30,}')],
];
const tekst=f=>!/\.(png|jpe?g|gif|ico|woff2?|ttf|otf|pdf|docx|mp4)$/i.test(f);
for(const f of bestanden.filter(tekst)){
  const t=lees(f);
  for(const [naam,re] of GEHEIM) if(re.test(t)) fouten.push(`${naam} in ${f}`);
}

// 3. Openbare sleutel in het configuratiebestand: publishable, geen placeholder (anders ligt de app plat).
if(C.sleutelBestand){
  const t=lees(C.sleutelBestand);
  if(!/sb_publishable_[A-Za-z0-9_-]{10,}/.test(t)) fouten.push(`${C.sleutelBestand}: geen publishable key (placeholder of verkeerde sleutel?)`);
  if(/https:\/\/[a-z0-9]{10,}\.supabase\.co/.test(t)===false) fouten.push(`${C.sleutelBestand}: geen Supabase-adres`);
}

// 4. Externe scripts: alleen toegestane adressen. Zonder integrity is het een bekend, afgewogen risico (waarschuwing).
const toegestaan=C.externeScripts||[];
for(const f of C.appBestanden||['index.html']){
  const t=lees(f);
  const urls=[...t.matchAll(/(?:\bsrc\s*=\s*|\.src\s*=\s*)["'](https?:\/\/[^"']+)["']/g)].map(m=>m[1]);
  for(const u of urls){
    if(!toegestaan.includes(u)){fouten.push(`${f}: extern script van een niet-toegestaan adres: ${u} (toevoegen aan beveiliging.externeScripts in qa.config.json na afweging)`);continue;}
    const i=t.indexOf(u), rond=t.slice(Math.max(0,i-300),i+300);
    if(!/integrity/.test(rond)) waarsch.push(`${f}: ${u} zonder integrity (SRI)`);
  }
}

// 4b. Eigen meegeleverde scripts met integrity: de vingerafdruk moet kloppen met het bestand, anders laadt de browser het niet.
for(const f of C.appBestanden||['index.html']){
  for(const m of lees(f).matchAll(/src\s*=\s*["']([^"':]+\.js)["'][^\n]{0,80}?integrity\s*=\s*["'](sha(256|384|512))-([^"']+)["']/g)){
    const [,src,,bits,want]=m, b=fs.existsSync(path.join(ROOT,src))?fs.readFileSync(path.join(ROOT,src)):null;
    if(!b){fouten.push(`${f}: ${src} ontbreekt`);continue;}
    if(require('crypto').createHash('sha'+bits).update(b).digest('base64')!==want) fouten.push(`${f}: integrity van ${src} klopt niet met het bestand`);
  }
}

// 5. Workflows: zonder "permissions:" krijgt een workflow de standaardrechten van de repo.
for(const f of bestanden.filter(f=>/^\.github\/workflows\/.+\.ya?ml$/.test(f)))
  if(!/^permissions:/m.test(lees(f))) fouten.push(`${f}: geen "permissions:" (zet de rechten zo laag mogelijk, bijv. "permissions: {}")`);

for(const w of waarsch) console.log('  let op: '+w);
// Bewuste keuzes van de eigenaar: niet repareren, wel steeds zichtbaar, zodat een wijziging ze opnieuw ter beslissing legt.
for(const k of C.bewusteKeuzes||[]) console.log('  bewuste keuze (ter beslissing bij wijziging): '+k);
if(fouten.length){for(const e of fouten) console.error('  FOUT: '+e);process.exit(1);}
console.log(`Beveiligingscontrole geslaagd: ${bestanden.length} bestanden, ${waarsch.length} waarschuwing(en).`);
