// QA-Center-hook (Bash en PowerShell). In Node, zodat hij ook op Windows werkt. Test: node <qa>/test.js
// Ingesteld door de plugin hans-toolbox (hooks/hooks.json) of, in een app met een kopie, in .claude/settings.json.
// Doet niets in een project zonder qa.config.json, of waar de app zelf nog een QA-hook instelt (.claude/settings.json).
// - SessionStart (argument "start"): vertelt Claude waar het QA-Center staat en welke blokken de app heeft.
// - git commit:                  draait het blok uit "bijCommit" (qa.config.json) en meldt het resultaat.
// - merge in / push naar de hoofdtak: controleert of de blokken die bij de wijzigingen horen ("regels") voor
//                                precies de gemergede of gepushte inhoud zijn geslaagd, en noemt de skills.
// Herinnert en informeert; blokkeert niets, tenzij "blokkeren": true in qa.config.json staat.
const path=require('path');const fs=require('fs');
// qa.js pas laden als er iets te doen is: deze hook draait vóór elke Bash-opdracht.
let _qa;const Q=()=>_qa||(_qa=require('./qa'));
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
    // Een map met $, ` of % (variabele) is vooraf onbekend: tel git daarna niet mee tot een volgende cd naar een echte map.
    // Mapwissel, ook in PowerShell (Set-Location, sl) en cmd (chdir); pushd telt ook.
    if(/^(cd|set-location|sl|chdir|pushd)$/i.test(w[0])){const d=pad(w.slice(1).find(x=>!x.startsWith('-'))||'~');map=/[$`%]/.test(d)?null:path.resolve(map||'/',d);continue;}
    if(!/^git(\.exe)?$/i.test(w[0])) continue;                        // alleen echte git-commando's, geen echo of grep
    // Algemene opties vóór het subcommando overslaan: -C <map> (onthouden), -c <x=y>, --git-dir=…, --no-pager enz.
    let waar=map, i=1;
    while(i<w.length&&w[i].startsWith('-')){
      if(w[i]==='-C'&&w[i+1]){waar=path.resolve(map||'/',pad(w[i+1]));i+=2;}
      else if(w[i]==='-c'||w[i]==='--git-dir'||w[i]==='--work-tree'||w[i]==='--namespace') i+=2;
      else i+=1;
    }
    w=['git',...w.slice(i)];
    if(!waar||!binnen(waar)) continue;                // git in een andere of onbekende map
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
  const naam=r=>r.replace(/^refs\/heads\//,'');                       // refs/heads/main = main
  for(let r of a.refs){
    r=r.replace(/^\+/,'');                                           // "+src:main" = geforceerd, zelfde bron
    if(naam(r)===tak) return tak;                                   // "git push origin main": lokale main
    const i=r.lastIndexOf(':');
    if(i>=0&&naam(r.slice(i+1))===tak) return r.slice(0,i)||null;    // "src:main", "src:refs/heads/main"
  }
  return null;
}
// Welke blokken ontbreken nog voor ref? Geslaagd telt als de inhoud (tree-hash van die ref) gelijk is.
function ontbrekend(ref){
  const qa=Q(), boom=qa.inhoudVan(ref), {blokken,letOp}=qa.kiesBlokken(qa.gewijzigd(ref,{ophalen:false,stil:true}));   // geen netwerk in de hook
  const mis=blokken.filter(b=>{const l=qa.laatste(b);return !(l&&l.ok&&l.inhoud===boom);});
  const mist=qa.beveiligingOntbreekt();if(mist){mis.push('beveiliging (niet ingesteld)');letOp.push(mist);}
  const w=qa.nieuweEisWaarschuwing();if(w) letOp.push(w);
  return {mis,letOp,blokken};
}

// Moet deze hook hier iets doen? Alleen in een app met qa.config.json, en niet dubbel naast een hook die de app
// zelf instelt (oude kopie, QA-Center v1.5 en eerder; vervalt als geen app die nog heeft).
function actief(){
  const qa=Q();if(!qa.heeftConfig()) return false;
  try{return !/qa\/hook\.js/.test(fs.readFileSync(path.join(qa.root(),'.claude','settings.json'),'utf8'));}catch(e){return true;}
}
// Tekst voor Claude bij de start van een sessie: waar het QA-Center staat en wat de app heeft.
function startTekst(){
  const qa=Q(), c=qa.cfg(), run=qa.opdracht();
  return `QA-Center (hans-toolbox) is actief voor ${c.app||path.basename(qa.root())}. Draai blokken met: ${run} <blok> `+
    `(blokken: ${Object.keys(c.blokken||{}).join(', ')}; vóór een merge naar de hoofdtak altijd: ${run} naar-main). `+
    `Volg de skill qa-center voor de momenten. App-eigen: qa.config.json, qa/LESSEN.md.`;
}

module.exports={gitActies,naarHoofdtak,actief,startTekst};
if(require.main===module){
  if(process.argv[2]==='start'){
    if(actief()) process.stdout.write(JSON.stringify({hookSpecificOutput:{hookEventName:'SessionStart',additionalContext:startTekst()}}));
    process.exit(0);
  }
  let input='';process.stdin.on('data',d=>input+=d).on('end',()=>{
    let cmd='';try{cmd=(JSON.parse(input).tool_input||{}).command||'';}catch(e){}
    if(!/\bgit\b/.test(cmd)||!actief()) return;      // snel weg: geen git, of niets te doen in dit project
    const qa=Q(), acties=gitActies(cmd,process.cwd(),qa.root());if(!acties.length) return;
    const c=qa.cfg(), {tak}=qa.hoofdtakDelen(), regels=[];let melding='', weiger=false;
    if(c.bijCommit&&acties.some(a=>a.soort==='commit')){
      const ok=qa.draai(c.bijCommit,{stil:true});
      melding=`QA ${c.bijCommit}: ${ok?'geslaagd':'MISLUKT'}`;
      regels.push(ok?`QA-blok ${c.bijCommit} is geslaagd.`:`QA-blok ${c.bijCommit} faalt (${qa.laatste(c.bijCommit).fouten.join(', ')}); draai ${qa.opdracht()} ${c.bijCommit} voor details en los het op vóór de commit.`);
      weiger=!ok&&!!c.blokkeren;
    }
    const huidig=()=>qa.git('rev-parse --abbrev-ref HEAD');
    const bron=acties.map(a=>naarHoofdtak(a,huidig,tak)).find(Boolean);
    if(bron){
      const {mis,letOp,blokken}=ontbrekend(bron);
      melding=mis.length?`QA: nog niet geslaagd voor deze inhoud: ${mis.join(', ')}`:'QA: alle blokken voor deze inhoud geslaagd';
      if(mis.length) regels.push(`QA-Center: voor de inhoud van ${bron} zijn nog niet geslaagd: ${mis.join(', ')}. Draai op de branch: ${qa.opdracht()} naar-main.`);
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
