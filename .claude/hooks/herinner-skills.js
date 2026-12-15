// PreToolUse-hook (Bash): herinnert Claude bij een merge of een push naar main aan de vaste skills uit
// CLAUDE.md ("Skills: vaste momenten"). Alleen een herinnering, geen blokkade. In Node, zodat hij ook op
// Windows werkt (zonder bash of jq). Test: node tests/hook.js
const {execSync}=require('child_process');

// true als het Bash-commando een merge doet of naar main pusht. huidigeBranch() geeft de branch die nu actief is.
function raaktMain(cmd,huidigeBranch){
  for(const deel of String(cmd).split(/&&|\|\||[;|\n]/)){
    const w=deel.trim().split(/\s+/);
    if(w[0]!=='git') continue;                         // alleen een echt git-commando, geen echo of grep
    const args=w.slice(1).filter(x=>!x.startsWith('-'));
    if(args[0]==='merge') return true;
    if(args[0]==='push'){
      const refs=args.slice(2);                        // na "push <remote>"
      if(refs.some(r=>r==='main'||r.endsWith(':main'))) return true;
      if(!refs.length&&huidigeBranch()==='main') return true;  // "git push" vanaf main
    }
  }
  return false;
}
const branch=()=>{try{return execSync('git rev-parse --abbrev-ref HEAD',{stdio:['ignore','pipe','ignore']}).toString().trim();}catch(e){return '';}};

module.exports={raaktMain};
if(require.main===module){
  let input='';process.stdin.on('data',d=>input+=d).on('end',()=>{
    let cmd='';try{cmd=(JSON.parse(input).tool_input||{}).command||'';}catch(e){}
    if(!raaktMain(cmd,branch)) return;
    process.stdout.write(JSON.stringify({systemMessage:'Herinnering: /simplify en /code-review vóór main',
      hookSpecificOutput:{hookEventName:'PreToolUse',additionalContext:'Herinnering (CLAUDE.md, Skills: vaste momenten): naar main alleen na /simplify (na de wijziging) en /code-review op de branch, met akkoord van Hans. Gebruik bij publiceren anthropic-skills:publish-github-site. Al gedaan? Meld het kort en ga door.'}}));
  });
}
