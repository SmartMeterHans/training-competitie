// QA-Center-hook (PreToolUse, Bash). In Node, zodat hij ook op Windows werkt. Test: node tests/hook.js
// - git commit:            draait blok "snel" en meldt het resultaat.
// - git merge / push main: controleert of de blokken die bij de wijzigingen horen (qa.config.json, "regels")
//                          voor precies die versie zijn geslaagd, en noemt de skills uit die blokken.
// Herinnert en informeert; blokkeert niets, tenzij "blokkeren": true in qa.config.json staat.
const {execSync}=require('child_process');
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
// Raakt deze actie main? huidigeBranch() geeft de actieve branch.
function raaktMain(a,huidigeBranch){
  if(a.soort==='merge') return true;
  if(a.soort!=='push') return false;
  return a.ref==='main'||a.ref.endsWith(':main')||(!a.ref&&huidigeBranch()==='main');
}
const git=c=>{try{return execSync('git '+c,{stdio:['ignore','pipe','ignore']}).toString().trim();}catch(e){return '';}};

// Welke QA-blokken ontbreken nog voor versie `ref` (gewijzigd t.o.v. origin/main)?
function ontbrekend(ref){
  const sha=git(`rev-parse ${ref}`);
  const {blokken,letOp}=qa.kiesBlokken(git(`diff --name-only origin/main...${ref}`).split('\n').filter(Boolean));
  const mis=blokken.filter(b=>{const l=qa.laatste(b);return !(l&&l.ok&&l.commit===sha);});
  return {mis,letOp,skills:blokken.flatMap(b=>(qa.cfg().blokken[b]||{}).skills||[])};
}

module.exports={gitActies,raaktMain};
if(require.main===module){
  let input='';process.stdin.on('data',d=>input+=d).on('end',()=>{
    let cmd='';try{cmd=(JSON.parse(input).tool_input||{}).command||'';}catch(e){}
    const acties=gitActies(cmd);if(!acties.length) return;
    const regels=[];let melding='', weiger=false;
    if(acties.some(a=>a.soort==='commit')){
      const ok=qa.draai('snel',{stil:true});
      melding=ok?'QA snel: geslaagd':'QA snel: MISLUKT';
      regels.push(ok?'QA-blok snel is geslaagd.':`QA-blok snel faalt (${qa.laatste('snel').fouten.join(', ')}); draai node qa/qa.js snel voor details en los het op vóór de commit.`);
      if(!ok&&qa.cfg().blokkeren) weiger=true;
    }
    const naarMain=acties.find(a=>raaktMain(a,()=>git('rev-parse --abbrev-ref HEAD')));
    if(naarMain){
      const {mis,letOp,skills}=ontbrekend(naarMain.soort==='merge'?naarMain.ref:'HEAD');
      melding=mis.length?`QA: nog niet gedraaid voor deze versie: ${mis.join(', ')}`:'QA: alle blokken voor deze versie geslaagd';
      if(mis.length) regels.push(`QA-Center: voor deze versie zijn nog niet geslaagd: ${mis.join(', ')}. Draai op de branch: node qa/qa.js auto.`);
      if(skills.length) regels.push('Skills bij deze blokken: '+[...new Set(skills)].join('; ')+'.');
      regels.push(...letOp, 'Naar main alleen met akkoord van Hans. Daarna: node qa/qa.js publiceren. Al gedaan? Meld het kort en ga door.');
      if(mis.length&&qa.cfg().blokkeren) weiger=true;
    }
    const uit={systemMessage:melding,hookSpecificOutput:{hookEventName:'PreToolUse',additionalContext:regels.join(' ')}};
    if(weiger){uit.hookSpecificOutput.permissionDecision='deny';uit.hookSpecificOutput.permissionDecisionReason=regels.join(' ');}
    process.stdout.write(JSON.stringify(uit));
  });
}
