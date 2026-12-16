// Herbruikbare loader: haalt losse functies uit index.html zodat unit-tests ze zonder browser kunnen draaien.
// Gebruik:
//   const {pick, loadLogic}=require('./lib');
//   const {buildPlan}=pick(['buildPlan']);                 // losse functies zonder app-toestand
//   const app=loadLogic(); app.set({teams:4},{'m1d1':{l:3,r:1}}); app.standings();
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const start=html.indexOf('<script>\n(function(){');
const SRC=html.slice(start,html.indexOf('</script>',start));

// Broncode van één top-level functie of const-regel uit de app.
// Functies worden op accolades afgeteld (strings met { of } in een functie zouden dit breken; die zijn er nu niet in de rekenkern).
function source(name){
  let m=SRC.match(new RegExp(`\\n(async )?function ${name}\\(`));
  if(m){let i=SRC.indexOf('{',m.index),depth=0;
    for(;i<SRC.length;i++){if(SRC[i]==='{')depth++;else if(SRC[i]==='}'&&--depth===0)break;}
    return SRC.slice(m.index,i+1)+'\n';}
  m=SRC.match(new RegExp(`\\nconst ${name}=[^\\n]*\\n`));
  if(m) return m[0];
  throw new Error(`Niet gevonden in index.html: ${name}`);
}
const HELPERS=['num','addMin','fmtDate','RULES','MAXT'];
// Losse functies (plus de basishulpjes) als object.
function pick(names,extra=''){
  const all=[...new Set([...HELPERS,...names])];
  return new Function(all.map(source).join('')+extra+`;return {${names.join(',')}};`)();
}

// Rekenkern van de stand met een eigen, nagebootste toestand S.
// set(cfg, results): cfg is een (gedeeltelijke) config/main, results is {"m1d1":{l,r}, "m7sd":{w:"L"}}.
// Teams mag ook een getal zijn: teams:4 wordt Team 1..4.
const LOGIC=['finalsFor','POULES','pouleGroups','pouleNaam','rondsysteem','normCfg','buildPlan','planVan','standVan','duoRes','tot','rankTeams','wpOf','standings','teamsOf','seedTeam','winner','finalMatch','finalRanking'];
function loadLogic(){
  const pre=`const S={cfg:null,rosters:{},lineups:{},results:{}};let PLAN;
    const cfg=()=>S.cfg||normCfg(null);const NT=()=>cfg().teams.length;const tname=t=>(cfg().teams[t-1]||{}).name||("Team "+t);
    function set(c,results){c=Object.assign({},c);if(typeof c.teams==="number")c.teams=Array.from({length:c.teams},(_,i)=>({name:"Team "+(i+1)}));
      S.cfg=normCfg(c);PLAN=planVan(S.cfg);S.results=JSON.parse(JSON.stringify(results||{}));return PLAN;}
    const plan=()=>PLAN;`;
  return new Function(pre+[...HELPERS,...LOGIC].map(source).join('')+`;return {set,plan,S,${LOGIC.join(',')}};`)();
}

// Uitslagen voor een poulewedstrijd: winnaar per duo. uit('L','L','=') => links wint duo 1 en 2, duo 3 gelijk.
// Gewonnen holes standaard 3-1 (winst) of 2-2 (gelijk); geef getallen mee voor andere holes: [[5,0],[1,4],[2,2]].
function match(m,...duos){
  const out={};
  duos.forEach((d,i)=>{const [l,r]=Array.isArray(d)?d:d==='L'?[3,1]:d==='R'?[1,3]:[2,2];out[`m${m}d${i+1}`]={l,r};});
  return out;
}

module.exports={SRC,source,pick,loadLogic,match};
