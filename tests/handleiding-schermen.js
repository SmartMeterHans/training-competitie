// Maakt de schermafdrukken voor de Word-handleidingen: één PNG per plaatsaanduiding, met verzonnen namen.
// Vereist de testdatabase (bash tests/setup-db.sh). Zet daarna de testcompetitie terug in de beginstand.
// Gebruik: node tests/handleiding-schermen.js [map]   (standaard: schermafdrukken/handleiding/, staat in .gitignore)
// Bestandsnamen volgen de hoofdstukken van de handleiding (bijv. 4-2-wedstrijd.png).
const path=require('path');const fs=require('fs');
const {open,login,click,tab,reset,done,BASE_CFG,call}=require('./browser');
const DIR=path.resolve(process.argv[2]||path.join(__dirname,'..','schermafdrukken','handleiding'));
const PHONE={width:390,height:844}, WIDE={width:1100,height:900};

// Verzonnen spelers (geen echte namen: de repository is openbaar).
const NAMES=[['Bas V.','Joost K.','Mark D.','Ruud S.','Erik B.','Wim T.'],['Frank L.','Henk M.','Peter W.','Kees R.','Arjan P.','Dirk H.'],
             ['Gert J.','Sander O.','Thijs N.','Marco G.','Ivo C.','Paul Z.'],['Rik A.','Tom E.','Leon F.','Jeroen I.','Niels U.','Koen Y.']];
const ROSTERS=Object.fromEntries(NAMES.map((ns,i)=>['rosters/t'+(i+1),{players:ns.map((name,k)=>({id:`t${i+1}p${k+1}`,name,hcp:+(4+i*1.3+k*3.1).toFixed(1)}))}]));
const LU=t=>({assign:{[`t${t}p1`]:'A',[`t${t}p2`]:'A',[`t${t}p3`]:'B',[`t${t}p4`]:'B',[`t${t}p5`]:'C',[`t${t}p6`]:'C'}});
const TEAMS=['Heren 1','Heren 2','Heren 3','Heren 4'];
// Ronde 1 afgerond (m1 1-4, m2 2-3), ronde 2 bezig (m3 1-3 compleet, m4 2-4 half), ronde 3 en finales nog niet.
function scenario(extraCfg={}){
  const cfg=Object.assign({},BASE_CFG,{name:'Winter Heren Zondag',baan:'Golfparc',teams:TEAMS.map(name=>({name,rule:'vrij'})),
    sessions:[{label:'Ronde 1',date:'2026-12-06',start:'2026-12-06T08:45:00Z',end:'2026-12-06T11:30:00Z'},
              {label:'Ronde 2',date:'2026-12-13',start:'2026-12-13T08:50:00Z',end:''},{label:'Ronde 3'},{label:'Finales'}]},extraCfg);
  const docs=Object.assign({},ROSTERS);
  for(const t of [1,2,3,4]) for(const r of [1,2]) docs[`lineups/t${t}r${r}`]=LU(t);
  Object.assign(docs,{'results/m1d1':{l:3,r:1},'results/m1d2':{l:2,r:2},'results/m1d3':{l:0,r:4},
    'results/m2d1':{l:4,r:2},'results/m2d2':{l:1,r:3},'results/m2d3':{l:3,r:0},
    'results/m3d1':{l:2,r:1},'results/m3d2':{l:3,r:3},'results/m3d3':{l:4,r:1},'results/m4d1':{l:1,r:2}});
  reset(docs,cfg);
}
const ADMIN='beheer-geheim', LIVE='https://smartmeterhans.github.io/training-competitie/';
const admin=(action,args)=>{const r=JSON.parse(call('tc_admin',{p_code:ADMIN,p_action:action,p_args:args}));if(r.error)throw new Error(action+': '+r.error);return r;};
// App op het live adres (dus ook de echte links in Beheer), scherp (2x) en zonder meldingen (toast) in beeld.
const start=async viewport=>{const t=await open(undefined,{scale:2,viewport,base:LIVE});
  await t.pg.addStyleTag({content:'#toast{display:none!important}'});return t;};
const shot=(pg,name,sel)=>{const f=path.join(DIR,name+'.png');return sel?pg.locator(sel).first().screenshot({path:f}):pg.screenshot({path:f});};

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
  await shot(pg,'3-inloggen');
  await pg.click('[data-logincancel]');
  await login(pg);
  await tab(pg,'uitslagen');
  await click(pg,'[data-sess="3"]');await shot(pg,'4-1-speeldag-starten');
  await click(pg,'[data-sess="2"]');await shot(pg,'4-2-wedstrijd','section.card');
  await click(pg,'[data-sess="1"]');await shot(pg,'4-4-afgerond');
  await tab(pg,'opstelling');
  await click(pg,'[data-team="1"]');
  await click(pg,'[data-round="3"]');
  for(const [p,k] of [[1,'A'],[2,'A'],[3,'B'],[4,'B'],[5,'C'],[6,'C']]) await click(pg,`[data-assign="t1p${p}|${k}"]`,100);
  await shot(pg,'5-opstelling');
  await tab(pg,'stand');await shot(pg,'6-stand');
  await tab(pg,'startlijst');await shot(pg,'7-startlijst');
  await done(t,'Telefoon klaar.');

  // Breed: instellingen en beheer (organisator werkt meestal op een computer).
  scenario();
  t=await start(WIDE);const p2=t.pg;
  await shot(p2,'2-2-bovenbalk','header');
  await login(p2);
  await tab(p2,'stand');await shot(p2,'6-stand-breed');
  await tab(p2,'instellingen');
  await click(p2,'[data-pastetoggle="1"]',300);
  await p2.fill('#paste-1','Hendrik Verbeek 12,4\nOtto Lammers 18');await p2.waitForTimeout(600);
  await shot(p2,'8-5-spelers-plakken','section.card:has(#paste-1)');
  await tab(p2,'stand');
  await click(p2,'[data-nrgo="1"]');await shot(p2,'10-bevestiging','section.card:has([data-nrok])');
  await click(p2,'[data-logout]',500);
  await login(p2,ADMIN,'Beheer aan');
  await tab(p2,'beheer');await shot(p2,'9-1-beheer');
  const csv=path.join(DIR,'..','import-voorbeeld.csv');
  fs.writeFileSync(csv,'Competitie;Voornaam;Achternaam;Handicap;Team\nWinter Heren Zondag;Hendrik;Verbeek;12,4;Heren 1\nWinter Heren Zondag;Jaap;Smit;9,7;Heren 1\n'+
    'Winter Heren Vrijdag;Otto;Lammers;8,1;Vrijdag A\nWinter Heren Vrijdag;Ger;van der Laan ©;15,0;Vrijdag A\nWinter Heren Vrijdag;Bram;de Wit;22,3;Vrijdag B\n');
  await p2.setInputFiles('#imp-sheet',csv);await p2.waitForTimeout(1200);fs.unlinkSync(csv);
  await shot(p2,'9-2-import','section.card:has(#imp-sheet)');
  await done(t,'Breed klaar.');

  // Wachtscherm op een tweede apparaat tijdens een nieuwe competitieronde.
  scenario({closing:new Date().toISOString()});
  t=await start(PHONE);await shot(t.pg,'10-wachtscherm');
  await done(t,'Wachtscherm klaar.');
  } finally { admin('delete',{comp:extra}); reset(ORIG); }
  console.log('Opgeslagen in '+DIR+' (testcompetitie teruggezet).');
})();
