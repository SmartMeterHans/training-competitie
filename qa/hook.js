// QA-Center-hook (PreToolUse, Bash). In Node, zodat hij ook op Windows werkt. Test: node qa/test.js
// - git commit:                  draait het blok uit "bijCommit" (qa.config.json) en meldt het resultaat.
// - git merge / push hoofdtak:   controleert of de blokken die bij de wijzigingen horen ("regels") voor precies
//                                die inhoud zijn geslaagd, en noemt de skills uit die blokken.
// Herinnert en informeert; blokkeert niets, tenzij "blokkeren": true in qa.config.json staat.
const qa=require('./qa');

// Welke git-acties zitten er in een Bash-commando? [{soort:'commit'|'merge'|'push', ref}]
function gitActies(cmd){
  const uit=[];
  for(const deel of String(cmd).split(/&&|\|\||[;|\n]/)){
    const w=deel.trim().split(/\s+/);
    if(w[0]!=='git') continue;                        // alleen echte git-commando's, geen echo of grep
    const args=w.slice(1).filter(x=>!x.startsWith('-'));
    if(args[0]==='commit') uit.push({soort:'commit'});
    if(args[0]==='merge') uit.push({soort:'merge',ref:args[args.length-1]});
    if(args[0]==='push') uit.push({soort:'push',ref:args[2]||''});   // na "push <remote>"
  }
  return uit;
}
// Raakt deze actie de hoofdtak (bijv. main)? huidigeBranch() geeft de actieve branch.
function raaktMain(a,huidigeBranch,tak='main'){
  if(a.soort==='merge') return true;
  if(a.soort!=='push') return false;
  return a.ref===tak||a.ref.endsWith(':'+tak)||(!a.ref&&huidigeBranch()===tak);
}
// Welke blokken ontbreken nog voor ref? Geslaagd telt als de inhoud (tree-hash) gelijk is.
function ontbrekend(ref){
  const c=qa.cfg(), boom=ref==='HEAD'?qa.inhoud():qa.inhoudVan(ref);
  const {blokken,letOp}=qa.kiesBlokken(qa.gewijzigd(ref));
  const mis=blokken.filter(b=>{const l=qa.laatste(b);return !(l&&l.ok&&l.inhoud===boom);});
  return {mis,letOp,skills:[...new Set(blokken.flatMap(b=>(c.blokken[b]||{}).skills||[]))]};
}

module.exports={gitActies,raaktMain};
if(require.main===module){
  let input='';process.stdin.on('data',d=>input+=d).on('end',()=>{
    let cmd='';try{cmd=(JSON.parse(input).tool_input||{}).command||'';}catch(e){}
    const acties=gitActies(cmd);if(!acties.length) return;
    const c=qa.cfg(), tak=qa.hoofdtak().split('/').pop(), regels=[];let melding='', weiger=false;
    if(c.bijCommit&&acties.some(a=>a.soort==='commit')){
      const ok=qa.draai(c.bijCommit,{stil:true});
      melding=`QA ${c.bijCommit}: ${ok?'geslaagd':'MISLUKT'}`;
      regels.push(ok?`QA-blok ${c.bijCommit} is geslaagd.`:`QA-blok ${c.bijCommit} faalt (${qa.laatste(c.bijCommit).fouten.join(', ')}); draai node qa/qa.js ${c.bijCommit} voor details en los het op vóór de commit.`);
      weiger=!ok&&!!c.blokkeren;
    }
    const naarMain=acties.find(a=>raaktMain(a,()=>qa.git('rev-parse --abbrev-ref HEAD'),tak));
    if(naarMain){
      const {mis,letOp,skills}=ontbrekend(naarMain.soort==='merge'?naarMain.ref:'HEAD');
      melding=mis.length?`QA: nog niet geslaagd voor deze inhoud: ${mis.join(', ')}`:'QA: alle blokken voor deze inhoud geslaagd';
      if(mis.length) regels.push(`QA-Center: voor deze inhoud zijn nog niet geslaagd: ${mis.join(', ')}. Draai op de branch: node qa/qa.js auto.`);
      if(skills.length) regels.push('Skills bij deze blokken: '+skills.join('; ')+'.');
      regels.push(...letOp);
      if(c.naarMainMelding) regels.push(c.naarMainMelding);
      weiger=weiger||(mis.length>0&&!!c.blokkeren);
    }
    const uit={systemMessage:melding,hookSpecificOutput:{hookEventName:'PreToolUse',additionalContext:regels.join(' ')}};
    if(weiger){uit.hookSpecificOutput.permissionDecision='deny';uit.hookSpecificOutput.permissionDecisionReason=regels.join(' ');}
    process.stdout.write(JSON.stringify(uit));
  });
}
