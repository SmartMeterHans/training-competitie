// Controleert of de live site dezelfde versie toont als de hoofdtak: vergelijkt het live bestand byte voor byte
// met de hoofdtak (bijv. origin/main). Wacht maximaal 3 minuten, want GitHub Pages publiceert met vertraging.
// Gebruik: node qa/hulp/live-check.js [url] [bestand]   (standaard uit qa.config.json, onderdeel "live")
const qa=require('../qa');
const live=qa.cfg().live||{}, url=process.argv[2]||live.url, bestand=process.argv[3]||live.bestand;
if(!url||!bestand){console.error('Geen live-adres: zet "live": {"url","bestand"} in qa.config.json.');process.exit(1);}
const [remote,...tak]=qa.hoofdtak().split('/');
qa.git(`fetch -q ${remote} ${tak.join('/')}`);
const verwacht=qa.git(`show ${qa.hoofdtak()}:${bestand}`);
(async()=>{
  for(let i=0;i<12;i++){
    try{const r=await fetch(url+(url.includes('?')?'&':'?')+'qa='+Date.now(),{cache:'no-store'});
      if(r.ok&&(await r.text()).trim()===verwacht){console.log(`Live gelijk aan ${qa.hoofdtak()}: ${url}`);return;}}catch(e){}
    await new Promise(r=>setTimeout(r,15000));
  }
  console.error(`Live wijkt na 3 minuten nog af van ${qa.hoofdtak()}: ${url}. Kijk bij GitHub, Actions, pages-build-deployment.`);process.exit(1);
})();
