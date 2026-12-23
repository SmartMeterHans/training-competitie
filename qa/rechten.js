// Rechtentest per rol (QA-blok beveiliging, vóór main). Generiek: de app beschrijft in qa.config.json onder "rechten"
// welke rollen er zijn en wat elke rol wel en níet mag; een app-eigen adapter probeert elke actie echt uit
// (bijv. tegen een testdatabase of een nep-server) en zegt of het lukte. Dit script vergelijkt dat met de verwachting.
//   "rechten": { "adapter": "node tests/rechten-adapter.js",
//                "gevallen": [ { "rol": "captain", "actie": "naam wijzigen", "mag": false }, … ] }
//   of, voor een app zonder rollen: "rechten": { "geen": "reden" }
// De adapter krijgt op stdin {"gevallen":[{rol,actie}, …]} en schrijft op stdout een JSON-lijst met per geval
// {"toegestaan": true|false} (of {"fout": "tekst"} als de actie niet uit te voeren was).
// Gebruik: node "<qa>/rechten.js"   (exitcode 1 bij een afwijking)
const {spawnSync}=require('child_process');

// Kern (testbaar): vergelijkt verwachting en uitkomst. Geeft {fouten, regels}.
function vergelijk(gevallen,uitkomst){
  const fouten=[],regels=[];
  if(!Array.isArray(uitkomst)||uitkomst.length!==gevallen.length) return {fouten:[`adapter gaf ${Array.isArray(uitkomst)?uitkomst.length:'geen lijst'} uitkomsten voor ${gevallen.length} gevallen`],regels};
  gevallen.forEach((g,i)=>{
    const u=uitkomst[i]||{}, wat=`${g.rol}: ${g.actie}`;
    if(u.fout){fouten.push(`${wat}: niet uit te voeren (${u.fout})`);return;}
    if(typeof u.toegestaan!=='boolean'){fouten.push(`${wat}: adapter gaf geen "toegestaan"`);return;}
    if(u.toegestaan!==!!g.mag) fouten.push(`${wat}: ${u.toegestaan?'LUKTE, maar mag niet':'lukte niet, maar hoort te mogen'}`);
    else regels.push(`${g.mag?'mag    ':'mag niet'}  ${wat}`);
  });
  return {fouten,regels};
}
// Controle op de instelling zelf: een lege lijst of alleen "mag" bewijst niets.
function instellingFout(R){
  if(!R) return 'qa.config.json mist sectie "rechten" (of "rechten": {"geen": "reden"} voor een app zonder rollen)';
  if(R.geen) return '';
  if(!R.adapter) return 'rechten.adapter ontbreekt';
  if(!(R.gevallen||[]).some(g=>g.mag===false)) return 'rechten.gevallen bevat geen enkel "mag": false (wat een rol níet mag is juist de test)';
  return '';
}
module.exports={vergelijk,instellingFout};

if(require.main===module){
  const qa=require('./qa'), R=qa.cfg().rechten, fout=instellingFout(R);
  if(fout){console.error('Rechten: '+fout);process.exit(1);}
  if(R.geen){console.log('Rechten: geen rollen ('+R.geen+').');process.exit(0);}
  const gevallen=R.gevallen.map(({rol,actie})=>({rol,actie}));
  const r=spawnSync(R.adapter,{shell:true,cwd:qa.root(),input:JSON.stringify({gevallen}),encoding:'utf8',maxBuffer:1<<24});
  let uit;try{uit=JSON.parse((r.stdout||'').trim().split('\n').pop());}catch(e){console.error('Rechten: adapter gaf geen JSON.\n'+(r.stdout||'')+(r.stderr||''));process.exit(1);}
  const {fouten,regels}=vergelijk(R.gevallen,uit);
  for(const l of regels) console.log('  ✓ '+l);
  if(fouten.length){for(const f of fouten) console.error('  FOUT: '+f);process.exit(1);}
  console.log(`Rechtentest geslaagd: ${regels.length} gevallen.`);
}
