#!/usr/bin/env bash
# PreToolUse-hook (Bash): bij een merge of push naar main herinnert dit Claude aan de vaste skills
# uit CLAUDE.md ("Skills: vaste momenten"). Blokkeert niets; geeft alleen een herinnering mee.
cmd=$(jq -r '.tool_input.command // ""')
# Een branch samenvoegen (git merge ... claude/...) of naar main pushen (git push ... main).
if printf '%s' "$cmd" | grep -Eq 'git merge[^;&|]*claude/|git push[^;&|]*\bmain\b'; then
  msg='Herinnering (CLAUDE.md, Skills: vaste momenten): naar main alleen na /simplify (na de wijziging) en /code-review op de branch, met akkoord van Hans. Gebruik bij publiceren anthropic-skills:publish-github-site. Al gedaan? Meld het kort en ga door.'
  jq -n --arg m "$msg" '{systemMessage:"Herinnering: /simplify en /code-review vóór main", hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$m}}'
fi
exit 0
