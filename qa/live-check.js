// Controleert of de live site dezelfde versie toont als de hoofdtak: vergelijkt het live bestand byte voor byte
// met de hoofdtak (bijv. origin/main). Wacht maximaal 3 minuten, want GitHub Pages publiceert met vertraging.
// Gebruik: node <qa>/live-check.js [url] [bestand]   (standaard uit qa.config.json, onderdeel "live")
// Apps Script: "live": {"url": "<exec-link>", "bevatUit": {"bestand": "src/Code.gs", "patroon": "VERSIE = '([^']+)'"}}:
// de live pagina moet de versie uit de hoofdtak bevatten (Google zet de pagina om, dus byte voor byte kan niet).
// In qa.config.json: "node \"{qa}/live-check.js\"" ({qa} = de map van het QA-Center).
// Achter een proxy (cloudsessie: HTTPS_PROXY) gebruikt de fetch van Node die alleen met NODE_USE_ENV_PROXY=1
// (Node 22.21 of nieuwer); daarom start dit script zichzelf dan opnieuw met die instelling.
const {spawnSync}=require('child_process');

// Opnieuw starten met proxy-ondersteuning? Alleen als er een proxy is en de instelling nog ontbreekt.
const moetOpnieuw=env=>!!(env.HTTPS_PROXY||env.https_proxy)&&!env.NODE_USE_ENV_PROXY;

// Haalt url op tot de inhoud gelijk is aan `verwacht`. Geeft {ok, melding}.
// Geen enkel antwoord na `netwerkGrens` pogingen = niet bereikbaar: meteen stoppen, niet 3 minuten wachten.
// klopt(tekst): standaard byte voor byte gelijk; met live.bevatUit (Apps Script) alleen: bevat de versie-aanduiding.
async function vergelijkLive({url,verwacht,naam,pogingen=12,wacht=15000,netwerkGrens=3,haal=fetch,klopt=t=>t.trim()===verwacht}){
  let antwoord=false, laatste='';
  for(let i=0;i<pogingen;i++){
    try{
      const r=await haal(url+(url.includes('?')?'&':'?')+'qa='+Date.now(),{cache:'no-store'});
      antwoord=true;
      if(r.ok&&klopt(await r.text())) return {ok:true,melding:`Live gelijk aan ${naam}: ${url}`};
      laatste=r.ok?'inhoud wijkt af':`HTTP ${r.status}`;
    }catch(e){
      laatste=(e.cause&&e.cause.code)||e.message;
      if(!antwoord&&i+1>=netwerkGrens) return {ok:false,melding:`Live site niet bereikbaar (${laatste}): ${url}. `+
        `Geen fout in de site, maar in het netwerk: in een cloudsessie de host toestaan in de omgeving; achter een proxy Node 22.21 of nieuwer.`};
    }
    if(i+1<pogingen) await new Promise(r=>setTimeout(r,wacht));
  }
  return {ok:false,melding:`Live wijkt na ${Math.round(pogingen*wacht/60000)} minuten nog af van ${naam} (${laatste}): ${url}. Kijk bij GitHub, Actions, pages-build-deployment.`};
}

module.exports={moetOpnieuw,vergelijkLive};
// Apps Script (live.bevatUit): zijn bestanden onder live.bevatUit.bewaakt (standaard de map van het bestand) gewijzigd,
// dan moet de versie-aanduiding anders zijn dan in de hoofdtak; anders kan publiceren een oude versie goedkeuren.
// oud/nieuw(bestand) → inhoud in hoofdtak / HEAD. Geeft een weigertekst of ''.
function versieNietOpgehoogd({live,gewijzigd,oud,nieuw}){
  const v=(live||{}).bevatUit; if(!v) return '';
  const map=v.bestand.includes('/')?v.bestand.slice(0,v.bestand.lastIndexOf('/')+1):'';
  const bewaakt=v.bewaakt||[map||v.bestand];
  if(!gewijzigd.some(f=>bewaakt.some(b=>b.endsWith('/')?f.startsWith(b):f===b))) return '';
  const re=new RegExp(v.patroon), merk=t=>{const m=(t||'').match(re);return m?(m[1]||m[0]):null;};
  const a=merk(oud(v.bestand)), b=merk(nieuw(v.bestand));
  if(!b) return `Versie-aanduiding ontbreekt in ${v.bestand} (patroon ${v.patroon}).`;
  if(a===b) return `App-code gewijzigd, maar de versie-aanduiding in ${v.bestand} is nog "${b}": verhoog hem, anders kan qa publiceren de live versie niet herkennen.`;
  return '';
}
// Apps Script zet de pagina als JS-tekst in een omhulsel (' wordt \x27, < wordt \x3c): eerst terugvertalen.
const ontsnap=t=>t.replace(/\\x([0-9a-f]{2})/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/\\u([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));
module.exports.versieNietOpgehoogd=versieNietOpgehoogd;module.exports.ontsnap=ontsnap;

if(require.main===module){
  if(moetOpnieuw(process.env)){
    const r=spawnSync(process.execPath,process.argv.slice(1),{stdio:'inherit',env:{...process.env,NODE_USE_ENV_PROXY:'1',NODE_NO_WARNINGS:'1'}});
    process.exit(r.status===null?1:r.status);
  }
  const qa=require('./qa');
  const live=qa.cfg().live||{}, url=process.argv[2]||live.url, bestand=process.argv[3]||live.bestand||(live.bevatUit||{}).bestand;
  if(!url||!bestand){console.error('Geen live-adres: zet "live": {"url","bestand"} (of "bevatUit") in qa.config.json.');process.exit(1);}
  const {remote,tak}=qa.hoofdtakDelen();
  if(remote) qa.git(`fetch -q ${remote} ${tak}`);
  const inhoud=qa.git(`show ${qa.hoofdtak()}:${bestand}`);
  let opties={url,verwacht:inhoud,naam:qa.hoofdtak()};
  // Apps Script (of een site die de pagina omzet): de live pagina moet de versie-aanduiding uit de hoofdtak bevatten.
  if(live.bevatUit){
    const m=inhoud.match(new RegExp(live.bevatUit.patroon));
    if(!m){console.error(`Versie-aanduiding niet gevonden in ${bestand} (patroon ${live.bevatUit.patroon}).`);process.exit(1);}
    const merk=m[1]||m[0], re=new RegExp(live.bevatUit.patroon,'g');
    // Hetzelfde patroon op de live pagina: de gevangen versie moet precies gelijk zijn (niet alleen ergens als stukje tekst).
    opties={...opties,verwacht:merk,naam:`${qa.hoofdtak()} (versie ${merk})`,klopt:t=>[...ontsnap(t).matchAll(re)].some(x=>(x[1]||x[0])===merk)};
  }
  vergelijkLive(opties).then(({ok,melding})=>{
    if(ok) console.log(melding); else {console.error(melding);process.exit(1);}
  });
}
