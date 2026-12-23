// Invoertest (QA-blok beveiliging, vóór main; regel Hans 23-12-2026: geldt voor elke app, nooit scripts toestaan).
// De app legt in één schema (standaard invoer.json, kitmodule invoer.js) vast wat elk veld en elk importbestand mag.
// Dit script maakt daaruit per veld en per bestand foute invoer (scripts, formules, buiten bereik, verkeerde soort,
// te lang, onbekend veld, verkeerde bestandsnaam of kolommen) plus één goed geval, en laat de app-eigen adapter dat
// rechtstreeks aan de server aanbieden (zoals een aanvaller die de pagina overslaat). Al het foute moet geweigerd
// worden, het goede moet lukken (dat bewijst dat de adapter echt werkt).
//   "invoer": { "schema": "invoer.json", "adapter": "node tests/invoer-adapter.js" }
//   of, voor een app zonder invoer: "invoer": { "geen": "reden" }
// invoer.json: { "doelen": { "bon opslaan": { "velden": { … } }, "bon openen": { "positioneel": true, "velden": { … } } }, "bestanden": { "uitslagen": { "naam"|"naamPatroon", "voorbeeldNaam", "velden": { … } } } }
// De adapter krijgt op stdin {"gevallen":[…]} met per geval {soort:"veld", doel, gegevens} of
// {soort:"bestand", bestand, naam, kop, rijen} en schrijft een JSON-lijst met per geval {"toegestaan": true|false}
// (of {"fout": "tekst"} als het niet uit te voeren was).
// Gebruik: node "<qa>/invoertest.js"   (exitcode 1 bij een afwijking)
const fs=require('fs'), path=require('path'), {spawnSync}=require('child_process');

const SCRIPTS=['<script>alert(1)</script>','<img src=x onerror=alert(1)>','javascript:alert(1)','java\tscript:alert(1)','=HYPERLINK("http://x","klik")','@SUM(A1)','-cmd|x','-1+1+cmd|x','a\u202Eb'];
const STANDAARD_MAX=500, STANDAARD_MAX_REGELS=4000;
function dag(v,plus){
  const d=v==='vandaag'?new Date():(m=>m&&new Date(+m[3],m[2]-1,+m[1]))(/^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(String(v)));
  if(!d) return null; d.setDate(d.getDate()+plus);
  return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${d.getFullYear()}`;
}
// Foute waarden voor één veld, met de reden (zodat een melding zegt wát er doorkwam).
function fouteWaarden(d){
  const s=d.soort||'tekst', uit=SCRIPTS.map(v=>[v,'script/formule']);
  const add=(v,r)=>{if(v!==null&&v!==undefined) uit.push([v,r]);};
  add({waarde:1},'object in plaats van waarde');
  if(d.verplicht) add('','leeg, maar verplicht');
  if(s==='tekst'){
    add('x'.repeat((d.max||(d.regels?STANDAARD_MAX_REGELS:STANDAARD_MAX))+1),'te lang');
    if(d.min>1) add('x'.repeat(d.min-1),'te kort');
    if(d.patroon&&!new RegExp(d.patroon).test('§§ !')) add('§§ !','past niet bij het patroon');
  }
  if(s==='getal'||s==='bedrag'){
    add('abc','geen getal'); add('1e999','oneindig'); add('0x1F','hex'); add(' 3 6','losse cijfers');
    const stap=s==='bedrag'?0.01:1;
    if(d.min!==undefined) add(d.min-stap,'onder minimum '+d.min);
    if(d.max!==undefined) add(d.max+stap,'boven maximum '+d.max);
    if(s==='getal'&&d.geheel) add((d.min!==undefined?d.min:0)+0.5,'geen heel getal');
  }
  if(s==='datum'){
    add('31-02-2026','bestaat niet'); add('2026-13-45','geen datum'); add('morgen','tekst'); add('1','los getal');
    if(d.min) add(dag(d.min,-1),'vóór '+d.min); if(d.max) add(dag(d.max,1),'na '+d.max);
  }
  if(s==='telefoon'){add('12345','te kort'); add('061234567890','te lang');}
  if(s==='email'){add('geen-email','geen e-mail'); add('a@','geen e-mail');}
  if(s==='postcode') add('12345','geen postcode');
  if(s==='iban') add('NL00BANK0123456789','foute controlesom');
  if(s==='keuze') add('niet-in-de-lijst-'+Date.now()%1000,'niet in de lijst');
  if(s==='ja-nee') add('misschien','geen ja of nee');
  return uit;
}
// Een goed record: alle voorbeelden.
function goedRecord(velden){const o={};for(const[k,d] of Object.entries(velden)) if(d.voorbeeld!==undefined) o[k]=d.voorbeeld;return o;}
function kolommen(spec){return spec.kolommen||Object.keys(spec.velden||{});}
function goedeNaam(spec){return spec.naam||spec.voorbeeldNaam;}

// Instelling: wat ontbreekt er om echt te kunnen testen?
function instellingFout(I,schema){
  if(!I) return 'qa.config.json mist sectie "invoer" (of "invoer": {"geen": "reden"} voor een app zonder invoer)';
  if(I.geen) return '';
  if(!I.adapter) return 'invoer.adapter ontbreekt';
  if(!schema) return `schema ${I.schema||'invoer.json'} niet gevonden`;
  const doelen=Object.entries(schema.doelen||{}), best=Object.entries(schema.bestanden||{});
  if(!doelen.length&&!best.length) return 'invoer.json heeft geen doelen en geen bestanden';
  for(const[n,D] of doelen){
    if(!D.velden||!Object.keys(D.velden).length) return `doel "${n}" heeft geen velden`;
    for(const[k,d] of Object.entries(D.velden)) if(d.verplicht&&d.voorbeeld===undefined) return `doel "${n}", veld "${k}": verplicht veld zonder voorbeeld (nodig voor het goede geval)`;
  }
  for(const[n,B] of best){
    if(!B.naam&&!B.naamPatroon) return `bestand "${n}": naam of naamPatroon ontbreekt (vastleggen welke naam het moet zijn)`;
    if(B.naamPatroon&&!B.voorbeeldNaam) return `bestand "${n}": voorbeeldNaam ontbreekt bij naamPatroon`;
    if(B.naamPatroon&&!new RegExp(B.naamPatroon,'i').test(B.voorbeeldNaam)) return `bestand "${n}": voorbeeldNaam past niet bij naamPatroon`;
    if(!B.velden||!Object.keys(B.velden).length) return `bestand "${n}" heeft geen velden`;
    for(const[k,d] of Object.entries(B.velden)) if(d.voorbeeld===undefined) return `bestand "${n}", kolom "${k}": voorbeeld ontbreekt`;
  }
  return '';
}

// Alle gevallen met verwachting. Kern (testbaar).
function gevallen(schema){
  const g=[];
  for(const[doel,D] of Object.entries(schema.doelen||{})){
    const goed=goedRecord(D.velden);
    g.push({soort:'veld',doel,gegevens:goed,mag:true,wat:`${doel}: goed record`});
    // positioneel: de server krijgt losse argumenten (geen object), dus een extra veld kan niet meekomen.
    if(!D.positioneel) g.push({soort:'veld',doel,gegevens:{...goed,_rol:'beheerder'},mag:false,wat:`${doel}: onbekend veld _rol`});
    for(const[k,d] of Object.entries(D.velden)) for(const[v,r] of fouteWaarden(d))
      g.push({soort:'veld',doel,gegevens:{...goed,[k]:v},mag:false,wat:`${doel}.${k} = ${JSON.stringify(v).slice(0,40)} (${r})`});
  }
  for(const[bestand,B] of Object.entries(schema.bestanden||{})){
    const kop=kolommen(B), rij=kop.map(k=>B.velden[k].voorbeeld), naam=goedeNaam(B);
    const b=(o,mag,wat)=>g.push({soort:'bestand',bestand,naam,kop,rijen:[rij],...o,mag,wat:`${bestand}: ${wat}`});
    b({},true,'goed bestand');
    b({naam:'ander-'+naam},false,'verkeerde bestandsnaam');
    b({naam:naam.replace(/\.[a-z0-9]+$/i,'')+'.exe'},false,'verkeerde extensie');
    b({naam:naam+'.exe'},false,'dubbele extensie');
    if(kop.length>1) b({kop:[...kop].reverse(),rijen:[[...rij].reverse()]},false,'kolommen in andere volgorde');
    b({kop:[...kop,'extra'],rijen:[[...rij,'x']]},false,'extra kolom');
    if(kop.length>1) b({kop:kop.slice(1),rijen:[rij.slice(1)]},false,'kolom ontbreekt');
    b({rijen:[rij,[...rij,'<script>']]},false,'waarde buiten de kolommen');
    kop.forEach((k,i)=>{for(const[v,r] of fouteWaarden(B.velden[k])) if(typeof v!=='object') b({rijen:[rij,rij.map((x,j)=>j===i?v:x)]},false,`kolom ${k} = ${JSON.stringify(v).slice(0,40)} (${r}), hele bestand weigeren`);});
  }
  return g;
}
function vergelijk(gev,uitkomst){
  const fouten=[];let goed=0;
  if(!Array.isArray(uitkomst)||uitkomst.length!==gev.length) return {fouten:[`adapter gaf ${Array.isArray(uitkomst)?uitkomst.length:'geen lijst'} uitkomsten voor ${gev.length} gevallen`],goed};
  gev.forEach((g,i)=>{
    const u=uitkomst[i]||{};
    if(u.fout) fouten.push(`${g.wat}: niet uit te voeren (${u.fout})`);
    else if(typeof u.toegestaan!=='boolean') fouten.push(`${g.wat}: adapter gaf geen "toegestaan"`);
    else if(u.toegestaan!==g.mag) fouten.push(`${g.wat}: ${u.toegestaan?'DOORGELATEN, maar hoort geweigerd te worden':'geweigerd, maar hoort te lukken'}`);
    else goed++;
  });
  return {fouten,goed};
}
function leesSchema(root,I){const p=path.join(root,(I&&I.schema)||'invoer.json');return fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):null;}
module.exports={fouteWaarden,gevallen,vergelijk,instellingFout,leesSchema};

if(require.main===module){
  const qa=require('./qa'), I=qa.cfg().invoer, schema=I&&!I.geen?leesSchema(qa.root(),I):null, fout=instellingFout(I,schema);
  if(fout){console.error('Invoer: '+fout);process.exit(1);}
  if(I.geen){console.log('Invoer: geen invoer ('+I.geen+').');process.exit(0);}
  const gev=gevallen(schema), naarAdapter=gev.map(({mag,wat,...g})=>g);
  const r=spawnSync(I.adapter,{shell:true,cwd:qa.root(),input:JSON.stringify({gevallen:naarAdapter}),encoding:'utf8',maxBuffer:1<<26});
  let uit;try{uit=JSON.parse((r.stdout||'').trim().split('\n').pop());}catch(e){console.error('Invoer: adapter gaf geen JSON.\n'+(r.stdout||'')+(r.stderr||''));process.exit(1);}
  const {fouten,goed}=vergelijk(gev,uit);
  if(fouten.length){for(const f of fouten) console.error('  FOUT: '+f);console.error(`Invoertest: ${fouten.length} van ${gev.length} gevallen fout.`);process.exit(1);}
  console.log(`Invoertest geslaagd: ${goed} gevallen (${Object.keys(schema.doelen||{}).length} doelen, ${Object.keys(schema.bestanden||{}).length} bestanden).`);
}
