// Controleert of de live site dezelfde versie toont als de hoofdtak: vergelijkt het live bestand byte voor byte
// met de hoofdtak (bijv. origin/main). Wacht maximaal 3 minuten, want GitHub Pages publiceert met vertraging.
// Gebruik: node <qa>/live-check.js [url] [bestand]   (standaard uit qa.config.json, onderdeel "live")
// In qa.config.json: "node \"{qa}/live-check.js\"" ({qa} = de map van het QA-Center).
// Achter een proxy (cloudsessie: HTTPS_PROXY) gebruikt de fetch van Node die alleen met NODE_USE_ENV_PROXY=1
// (Node 22.21 of nieuwer); daarom start dit script zichzelf dan opnieuw met die instelling.
const {spawnSync}=require('child_process');

// Opnieuw starten met proxy-ondersteuning? Alleen als er een proxy is en de instelling nog ontbreekt.
const moetOpnieuw=env=>!!(env.HTTPS_PROXY||env.https_proxy)&&!env.NODE_USE_ENV_PROXY;

// Haalt url op tot de inhoud gelijk is aan `verwacht`. Geeft {ok, melding}.
// Geen enkel antwoord na `netwerkGrens` pogingen = niet bereikbaar: meteen stoppen, niet 3 minuten wachten.
async function vergelijkLive({url,verwacht,naam,pogingen=12,wacht=15000,netwerkGrens=3,haal=fetch}){
  let antwoord=false, laatste='';
  for(let i=0;i<pogingen;i++){
    try{
      const r=await haal(url+(url.includes('?')?'&':'?')+'qa='+Date.now(),{cache:'no-store'});
      antwoord=true;
      if(r.ok&&(await r.text()).trim()===verwacht) return {ok:true,melding:`Live gelijk aan ${naam}: ${url}`};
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
if(require.main===module){
  if(moetOpnieuw(process.env)){
    const r=spawnSync(process.execPath,process.argv.slice(1),{stdio:'inherit',env:{...process.env,NODE_USE_ENV_PROXY:'1',NODE_NO_WARNINGS:'1'}});
    process.exit(r.status===null?1:r.status);
  }
  const qa=require('./qa');
  const live=qa.cfg().live||{}, url=process.argv[2]||live.url, bestand=process.argv[3]||live.bestand;
  if(!url||!bestand){console.error('Geen live-adres: zet "live": {"url","bestand"} in qa.config.json.');process.exit(1);}
  const {remote,tak}=qa.hoofdtakDelen();
  if(remote) qa.git(`fetch -q ${remote} ${tak}`);
  vergelijkLive({url,verwacht:qa.git(`show ${qa.hoofdtak()}:${bestand}`),naam:qa.hoofdtak()}).then(({ok,melding})=>{
    if(ok) console.log(melding); else {console.error(melding);process.exit(1);}
  });
}
