// Maakt schermafdrukken van elk tabblad (breed en telefoon) met fictieve testgegevens, bijv. voor de handleidingen
// of om een ontwerpwijziging te bekijken. Vereist de testdatabase (bash tests/setup-db.sh).
// Gebruik: node tests/schermafdrukken.js [map]   (standaard: schermafdrukken/, staat in .gitignore)
const path=require('path');const fs=require('fs');const {open,login,reset,done}=require('./browser');
const DIR=path.resolve(process.argv[2]||path.join(__dirname,'..','schermafdrukken'));
const TABS=['uitslagen','opstelling','stand','startlijst','instellingen'];
(async()=>{
  fs.mkdirSync(DIR,{recursive:true});
  reset({'results/m1d1':{l:3,r:1},'results/m1d2':{l:2,r:2},'results/m1d3':{l:0,r:4},
         'results/m2d1':{l:5,r:0},'results/m2d2':{l:1,r:3},'lineups/t1r1':{assign:{t1p1:'A',t1p2:'A',t1p3:'B',t1p4:'B',t1p5:'C',t1p6:'C'}}});
  for(const [naam,vp] of [['breed',{width:1100,height:900}],['telefoon',{width:390,height:844}]]){
    const t=await open();await t.pg.setViewportSize(vp);await login(t.pg);
    for(const tab of TABS){await t.pg.click(`[data-tab="${tab}"]`);await t.pg.waitForTimeout(400);
      await t.pg.screenshot({path:path.join(DIR,`${tab}-${naam}.png`),fullPage:naam==='breed'});}
    await done(t,`Schermafdrukken ${naam} klaar.`);
  }
  console.log('Opgeslagen in '+DIR);
})();
