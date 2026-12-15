// Test van de skills-herinnering (.claude/hooks/herinner-skills.js): wanneer wel en wanneer niet.
// Gebruik: node tests/hook.js
const assert=require('assert');const {raaktMain}=require('../.claude/hooks/herinner-skills');
const op=b=>()=>b;
const wel=[['git merge --ff-only origin/claude/x && git push origin main','claude/x'],['git merge --ff-only fix-startlijst','main'],
  ['git push -q origin main','claude/x'],['git push origin HEAD:main','claude/x'],['git push','main'],['git push origin','main'],
  ['cd /tmp && git push origin main','claude/x']];
const niet=[['git push -u origin claude/main-fix','claude/main-fix'],['git push -u origin claude/x','claude/x'],['git status','main'],
  ['echo "git push origin main" > /dev/null','main'],['git checkout -q main','main'],['grep -n main index.html','main']];
for(const [c,b] of wel) assert.ok(raaktMain(c,op(b)),'zou moeten herinneren: '+c);
for(const [c,b] of niet) assert.ok(!raaktMain(c,op(b)),'zou niet moeten herinneren: '+c);
console.log('Hook-test geslaagd.');
