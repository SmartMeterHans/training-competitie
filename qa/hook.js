// QA-Center-hook (PreToolUse, Bash). In Node, zodat hij ook op Windows werkt. Test: node qa/test.js
// - git commit:                  draait het blok uit "bijCommit" (qa.config.json) en meldt het resultaat.
// - merge in / push naar de hoofdtak: controleert of de blokken die bij de wijzigingen horen ("regels") voor
//                                precies de gemergede of gepushte inhoud zijn geslaagd, en noemt de skills.
// Herinnert en informeert; blokkeert niets, tenzij "blokkeren": true in qa.config.json staat.
const path=require('path');const qa=require('./qa');
const HOME=process.env.HOME||process.env.USERPROFILE||'~';
// Pad uit een shell-opdracht: aanhalingstekens weg, ~ naar de thuismap.
const pad=s=>s.replace(/^["']|["']$/g,'').replace(/^~(?=[\/\\]|$)/,HOME);
// Welke git-acties zitten er in een Bash-commando? [{soort:'commit'|'merge'|'push', ref, refs}]
// Alleen git in dit project telt: een `cd` naar of `git -C` met een map buiten `project` wordt overgeslagen.
function gitActies(cmd,start=process.cwd(),project=start){
  const uit=[], binnen=d=>{const r=path.relative(path.resolve(project),d);return !r.startsWith('..')&&!path.isAbsolute(r);};
  let map=path.resolve(start);
  for(const deel of String(cmd).split(/&&|\|\||[;|\n]/)){
    let w=deel.trim().split(/\s+/);
    if(w[0]==='cd'){map=path.resolve(map,pad(w[1]||'~'));continue;}
    if(w[0]!=='git') continue;                        // alleen echte git-commando's, geen echo of grep
    // Algemene opties vóór het subcommando overslaan: -C <map> (onthouden), -c <x=y>, --git-dir=…, --no-pager enz.
    let waar=map, i=1;
    while(i<w.length&&w[i].startsWith('-')){
      if(w[i]==='-C'&&w[i+1]){waar=path.resolve(map,pad(w[i+1]));i+=2;}
      else if(w[i]==='-c'||w[i]==='--git-dir'||w[i]==='--work-tree'||w[i]==='--namespace') i+=2;
      else i+=1;
    }
    w=['git',...w.slice(i)];
    if(!binnen(waar)) continue;                       // git in een andere repo
    const opties=w.slice(1).filter(x=>x.startsWith('-')), args=w.slice(1).filter(x=>!x.startsWith('-'));
    if(args[0]==='commit') uit.push({soort:'commit'});
    if(args[0]==='merge'&&args.length>1&&!opties.some(o=>/^--(abort|continue|quit)$/.test(o))) uit.push({soort:'merge',ref:args[args.length-1]});
    if(args[0]==='push') uit.push({soort:'push',refs:args.slice(2)});   // na "push <remote>"
  }
  return uit;
}
// Welke inhoud gaat er naar de hoofdtak `tak`? Geeft de bron-ref ('HEAD', 'main', 'origin/claude/x', …) of null.
// huidigeBranch() geeft de actieve branch. Een merge telt alleen als je op de hoofdtak staat.
function naarHoofdtak(a,huidigeBranch,tak='main'){
  if(a.soort==='merge') return huidigeBranch()===tak?a.ref:null;
  if(a.soort!=='push') return null;
  if(!a.refs.length) return huidigeBranch()===tak?'HEAD':null;      // "git push" vanaf de hoofdtak
  for(const r of a.refs){
    if(r===tak) return tak;                                         // "git push origin main": lokale main
    if(r.endsWith(':'+tak)) return r.slice(0,-(tak.length+1))||null; // "src:main"
  }
  return null;
}
// Welke blokken ontbreken nog voor ref? Geslaagd telt als de inhoud (tree-hash van die ref) gelijk is.
function ontbrekend(ref){
  const boom=qa.inhoudVan(ref), {blokken,letOp}=qa.kiesBlokken(qa.gewijzigd(ref,{ophalen:false}));   // geen netwerk in de hook
  const mis=blokken.filter(b=>{const l=qa.laatste(b);return !(l&&l.ok&&l.inhoud===boom);});
  return {mis,letOp,blokken};
}

module.exports={gitActies,naarHoofdtak};
if(require.main===module){
  let input='';process.stdin.on('data',d=>input+=d).on('end',()=>{
    let cmd='';try{cmd=(JSON.parse(input).tool_input||{}).command||'';}catch(e){}
    const acties=gitActies(cmd,process.cwd(),process.env.CLAUDE_PROJECT_DIR||path.join(__dirname,'..'));if(!acties.length) return;
    const c=qa.cfg(), {tak}=qa.hoofdtakDelen(), regels=[];let melding='', weiger=false;
    if(c.bijCommit&&acties.some(a=>a.soort==='commit')){
      const ok=qa.draai(c.bijCommit,{stil:true});
      melding=`QA ${c.bijCommit}: ${ok?'geslaagd':'MISLUKT'}`;
      regels.push(ok?`QA-blok ${c.bijCommit} is geslaagd.`:`QA-blok ${c.bijCommit} faalt (${qa.laatste(c.bijCommit).fouten.join(', ')}); draai node qa/qa.js ${c.bijCommit} voor details en los het op vóór de commit.`);
      weiger=!ok&&!!c.blokkeren;
    }
    const huidig=()=>qa.git('rev-parse --abbrev-ref HEAD');
    const bron=acties.map(a=>naarHoofdtak(a,huidig,tak)).find(Boolean);
    if(bron){
      const {mis,letOp,blokken}=ontbrekend(bron);
      melding=mis.length?`QA: nog niet geslaagd voor deze inhoud: ${mis.join(', ')}`:'QA: alle blokken voor deze inhoud geslaagd';
      if(mis.length) regels.push(`QA-Center: voor de inhoud van ${bron} zijn nog niet geslaagd: ${mis.join(', ')}. Draai op de branch: node qa/qa.js auto.`);
      const skills=[...new Set([...blokken.flatMap(b=>(c.blokken[b]||{}).skills||[]),...(c.naarMainSkills||[])])];
      if(skills.length) regels.push('Skills bij deze stap: '+skills.join('; ')+'.');
      regels.push(...letOp);
      if(c.naarMainMelding) regels.push(c.naarMainMelding);
      weiger=weiger||(mis.length>0&&!!c.blokkeren);
    }
    if(!regels.length) return;
    const uit={systemMessage:melding,hookSpecificOutput:{hookEventName:'PreToolUse',additionalContext:regels.join(' ')}};
    if(weiger){uit.hookSpecificOutput.permissionDecision='deny';uit.hookSpecificOutput.permissionDecisionReason=regels.join(' ');}
    process.stdout.write(JSON.stringify(uit));
  });
}
