// Maakt de schermafdrukken voor de Word-handleidingen: één PNG per plaatsaanduiding, met verzonnen namen.
// Vereist de testdatabase (bash tests/setup-db.sh). Zet daarna de testcompetitie terug in de beginstand.
// Gebruik: node tests/handleiding-schermen.js [map]   (standaard: schermafdrukken/handleiding/, staat in .gitignore)
// Bestandsnamen volgen de hoofdstukken van de handleiding (bijv. 4-2-wedstrijd.png).
const path=require('path');const fs=require('fs');
const {open,login,click,tab,reset,done,call,ADMIN}=require('./browser');
const {loadLogic}=require('./lib');
const DIR=path.resolve(process.argv[2]||path.join(__dirname,'..','schermafdrukken','handleiding'));
const PHONE={width:390,height:844}, WIDE={width:1100,height:900};

// Opzet zoals de Wintercompetitie: 10 teams in poule A en B (elk 5 teams, per ronde één vrij), daarna één finaledag.
const TEAMS=[['Heren 1','A'],['Heren 2','A'],['Heren 3','A'],['Heren 4','A'],['Dames 1','A'],
             ['Heren 50+ 1','B'],['Heren 65+ 1','B'],['Heren 65+ 2','B'],['Heren 65+ 3','B'],['Dames 2','B']];
// Verzonnen spelers (geen echte namen: de repository is openbaar), 6 per team, allemaal verschillend.
const VOOR=['Bas','Joost','Mark','Ruud','Erik','Wim','Frank','Henk','Peter','Kees','Arjan','Dirk','Gert','Sander','Thijs','Marco','Ivo','Paul','Rik','Tom','Leon','Jeroen','Niels','Koen','Anne','Ellen','Iris','Sanne','Floor','Merel'];
const ROSTERS=Object.fromEntries(TEAMS.map((_,i)=>['rosters/t'+(i+1),{players:Array.from({length:6},(_,k)=>{const n=i*6+k;
  return {id:`t${i+1}p${k+1}`,name:`${VOOR[n%VOOR.length]} ${'BDGHJKLMNPRSTVW'[(n*7+i)%15]}.`,hcp:+(4+i*1.1+k*3.1).toFixed(1)};})}]));
const LU=t=>({assign:{[`t${t}p1`]:'A',[`t${t}p2`]:'A',[`t${t}p3`]:'B',[`t${t}p4`]:'B',[`t${t}p5`]:'C',[`t${t}p6`]:'C'}});
const UIT=[[3,1],[2,2],[0,4],[4,2],[1,3],[3,0],[2,1],[3,3],[4,1],[1,2]];   // gewonnen holes per duo, rondgaand gebruikt
// Ronde 1 afgerond, ronde 2 bezig: elke wedstrijd met een eigen speeldatum, één in fourball; de eerste compleet, de tweede half.
function scenario(extraCfg={}){
  const app=loadLogic();
  const plan=app.set({name:'Wintercompetitie',baan:'Golfparc',teams:TEAMS.map(([name,poule])=>({name,rule:'vrij',poule})),
    sessions:[{label:'Ronde 1',date:'2026-12-06',start:'2026-12-06T08:45:00Z',end:'2026-12-20T16:00:00Z'},{label:'Ronde 2',date:'2026-12-27',start:'2026-12-27T08:50:00Z',end:''}]});
  const cfg=Object.assign(app.S.cfg,extraCfg), docs=Object.assign({},ROSTERS);
  for(let t=1;t<=TEAMS.length;t++) for(const r of [1,2]) docs[`lineups/t${t}r${r}`]=LU(t);
  let u=0;const vul=(m,n)=>{for(let d=1;d<=n;d++){const [l,r]=UIT[u++%UIT.length];docs[`results/m${m}d${d}`]={l,r};}};
  const r1=plan.matches.filter(x=>x.s===1), r2=plan.matches.filter(x=>x.s===2);
  r1.forEach((mt,i)=>{cfg.sched[mt.m-1].date=`2026-12-${String(6+i*3).padStart(2,'0')}`;vul(mt.m,3);});
  r2.forEach((mt,i)=>{cfg.sched[mt.m-1].date=`2027-01-${String(3+i*4).padStart(2,'0')}`;});
  cfg.sched[r2[0].m-1].date='2026-12-27';cfg.sched[r2[1].m-1].vorm='fourball';
  vul(r2[0].m,3);vul(r2[1].m,1);
  reset(docs,cfg);
}
const LIVE='https://sandurgolf.github.io/winter/';
const admin=(action,args)=>{const r=JSON.parse(call('tc_admin',{p_code:ADMIN,p_action:action,p_args:args}));if(r.error)throw new Error(action+': '+r.error);return r;};
// App op het live adres (dus ook de echte links in Beheer), scherp (2x) en zonder meldingen (toast) in beeld.
const start=async viewport=>{const t=await open(undefined,{scale:2,viewport,base:LIVE,locale:'nl-NL'});
  await t.pg.addStyleTag({content:'#toast{display:none!important}'});return t;};
// Bij een onderdeel dat hoger is dan het scherm zet de vaste kopbalk (sticky) zich anders midden over de afbeelding.
const STICKY=on=>{for(const e of document.querySelectorAll('body *'))
  if(on?e.dataset.wasSticky:getComputedStyle(e).position==='sticky'){if(on){e.style.position='';delete e.dataset.wasSticky;}else{e.style.position='static';e.dataset.wasSticky='1';}}};
// kaders = {naam: selector}: oranje kaders voor de film (film.js uit hans-kit), in beeldpixels (2x) in kaders.json.
// Bij een onderdeel (sel) zoekt de selector binnen dat onderdeel en tellen de maten vanaf de linkerbovenhoek ervan.
const KADERS={}, SCALE=2;
const shot=async(pg,name,sel,kaders={})=>{const f=path.join(DIR,name+'.png'), root=sel?pg.locator(sel).first():pg;
  if(sel) await pg.evaluate(STICKY,false);
  const o=sel?await root.boundingBox():{x:0,y:0};
  for(const [k,q] of Object.entries(kaders)){const b=await root.locator(q).first().boundingBox();
    if(!b) throw new Error(`Kader ${k} (${q}) niet gevonden op ${name}`);
    (KADERS[name]=KADERS[name]||{})[k]=[b.x-o.x,b.y-o.y,b.x-o.x+b.width,b.y-o.y+b.height].map(v=>Math.round(v*SCALE));}
  if(!sel) return pg.screenshot({path:f});
  await root.screenshot({path:f});await pg.evaluate(STICKY,true);};

(async()=>{
  fs.mkdirSync(DIR,{recursive:true});
  const ORIG=reset();
  // Tweede competitie, zodat de keuzelijst bovenaan verschijnt; wordt aan het eind weer verwijderd.
  const extra=admin('create',{edit:'invoer-vrijdag-1',view:'',docs:{'config/main':{name:'Winter Heren Vrijdag',teams:['Vrijdag A','Vrijdag B','Vrijdag C'].map(name=>({name,rule:'vrij'}))}}}).id;
  try{
  // Telefoon: wat spelers en captains zien.
  scenario();
  let t=await start(PHONE);const pg=t.pg;
  await click(pg,'[data-login]',300);
  await shot(pg,'3-inloggen',null,{code:'#code-in'});
  await pg.click('[data-logincancel]');
  await login(pg);
  await tab(pg,'uitslagen');
  await click(pg,'[data-sess="3"]');await shot(pg,'4-1-speeldag-starten',null,{rondes:'.chips',vrij:'.note b',wedstrijd:'.card-h .lbl'});
  await click(pg,'[data-sess="2"]');await shot(pg,'4-2-wedstrijd','section.card',{datum:'input[type=date]',vorm:'select',plus:'[data-step$="|l|1"]',wis:'[data-clear]',uitslag:'.foot'});
  await pg.evaluate(()=>window.scrollTo(0,0));await shot(pg,'4-3-afronden',null,{afronden:'[data-sendask]'});
  await click(pg,'[data-sess="1"]');await shot(pg,'4-4-afgerond',null,{afgerond:'.sbar'});
  await tab(pg,'opstelling');
  await click(pg,'[data-team="1"]');
  await click(pg,'[data-round="3"]');
  for(const [p,k] of [[1,'A'],[2,'A'],[3,'B'],[4,'B'],[5,'C'],[6,'C']]) await click(pg,`[data-assign="t1p${p}|${k}"]`,100);
  await shot(pg,'5-opstelling');
  await tab(pg,'stand');await shot(pg,'6-stand');
  await tab(pg,'startlijst');await shot(pg,'7-startlijst');
  await done(t,'Telefoon klaar.');

  // Oefencompetitie (cfg.oefen): oranje kopbalk en waarschuwingsbalk, voor film 1.
  scenario({name:'Oefencompetitie (wordt 23 december gewist)',oefen:true});
  t=await start(PHONE);
  await login(t.pg);await tab(t.pg,'uitslagen');await click(t.pg,'[data-sess="2"]');await shot(t.pg,'2-oefen',null,{titel:'#title',waarschuwing:'.strip.crit'});
  await done(t,'Oefencompetitie klaar.');

  // Breed: instellingen en beheer (organisator werkt meestal op een computer).
  scenario();
  t=await start(WIDE);const p2=t.pg;
  await shot(p2,'2-2-bovenbalk','header');
  await login(p2);
  await tab(p2,'stand');await shot(p2,'6-stand-breed');
  await click(p2,'[data-logout]',500);
  await login(p2,ADMIN,'Beheer aan');   // Instellingen en spelers: alleen beheerder (script 9)
  await tab(p2,'instellingen');
  await shot(p2,'8-3-teams-poules','section.card:has(#t-poule0)');
  await shot(p2,'8-4-speelschema','section.card:has(#sd1)');
  await click(p2,'[data-pastetoggle="1"]',300);
  await p2.fill('#paste-1','Hendrik Verbeek 12,4\nOtto Lammers 18');await p2.waitForTimeout(600);
  await shot(p2,'8-5-spelers-plakken','section.card:has(#paste-1)');
  await tab(p2,'stand');
  await click(p2,'[data-nrgo="1"]');await shot(p2,'10-bevestiging','section.card:has([data-nrok])');
  await tab(p2,'beheer');await shot(p2,'9-1-beheer');
  const csv=path.join(DIR,'..','import-voorbeeld.csv');
  fs.writeFileSync(csv,'Competitie;Voornaam;Achternaam;Handicap;Team;Poule\nWintercompetitie;Hendrik;Verbeek;12,4;Heren 1;A\nWintercompetitie;Jaap;Smit;9,7;Heren 1;A\n'+
    'Wintercompetitie;Otto;Lammers;8,1;Heren 65+ 1;B\nWintercompetitie;Ger;van der Laan ©;15,0;Heren 65+ 1;B\nWintercompetitie;Bram;de Wit;22,3;Dames 2;B\n');
  await p2.setInputFiles('#imp-sheet',csv);await p2.waitForTimeout(1200);fs.unlinkSync(csv);
  await shot(p2,'9-2-import','section.card:has(#imp-sheet)');
  await done(t,'Breed klaar.');

  // Wachtscherm op een tweede apparaat tijdens een nieuwe competitieronde.
  scenario({closing:new Date().toISOString()});
  t=await start(PHONE);await shot(t.pg,'10-wachtscherm');
  await done(t,'Wachtscherm klaar.');
  } finally { admin('delete',{comp:extra}); reset(ORIG); }
  fs.writeFileSync(path.join(DIR,'kaders.json'),JSON.stringify(KADERS,null,1));
  console.log('Opgeslagen in '+DIR+' (testcompetitie teruggezet).');
})();
