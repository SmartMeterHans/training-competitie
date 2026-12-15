// Controleert of de live site (GitHub Pages) dezelfde versie toont als main: vergelijkt het live bestand
// byte voor byte met origin/main. Wacht maximaal 3 minuten, want Pages publiceert met vertraging.
// Gebruik: node qa/hulp/live-check.js [url] [bestand]   (standaard uit qa.config.json, onderdeel "live")
const {execSync}=require('child_process');const path=require('path');const fs=require('fs');
const ROOT=path.join(__dirname,'..','..');
const live=JSON.parse(fs.readFileSync(path.join(ROOT,'qa.config.json'),'utf8')).live||{};
const url=process.argv[2]||live.url, bestand=process.argv[3]||live.bestand;
if(!url||!bestand){console.error('Geen live-adres: zet "live": {"url","bestand"} in qa.config.json.');process.exit(1);}
execSync('git fetch -q origin main',{cwd:ROOT,stdio:'ignore'});
const verwacht=execSync(`git show origin/main:${bestand}`,{cwd:ROOT}).toString();
(async()=>{
  for(let i=0;i<12;i++){
    try{const r=await fetch(url+(url.includes('?')?'&':'?')+'qa='+Date.now(),{cache:'no-store'});
      if(r.ok&&(await r.text())===verwacht){console.log(`Live gelijk aan main: ${url}`);return;}}catch(e){}
    await new Promise(r=>setTimeout(r,15000));
  }
  console.error(`Live wijkt na 3 minuten nog af van main: ${url}. Kijk bij GitHub, Actions, pages-build-deployment.`);process.exit(1);
})();
