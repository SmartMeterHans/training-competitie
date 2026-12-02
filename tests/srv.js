// Nagebootste Supabase-API: voert de rpc-functies uit op een lokale PostgreSQL (rol anon), zie tests/README.md.
const {execFileSync}=require('child_process');
function lit(v){if(v===null||v===undefined)return 'null';if(typeof v==='number')return String(v);if(typeof v==='object')return '$Q$'+JSON.stringify(v)+'$Q$::jsonb';return '$Q$'+String(v)+'$Q$';}
function call(fn,args){const a=Object.entries(args).map(([k,v])=>`${k}:=${lit(v)}`).join(',');
  const sql=`set role anon; select public.${fn}(${a});`;
  const out=execFileSync('psql',['-h',process.env.PGHOST||'/var/tmp/pgt','-p',process.env.PGPORT||'5499','-U',process.env.PGUSER||'postgres','-d',process.env.PGDATABASE||'postgres','-At','-q','-c',sql]).toString().trim();return out.split('\n').pop();}
module.exports={call};
