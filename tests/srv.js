// Nagebootste Supabase-API: voert de rpc-functies uit op een lokale PostgreSQL (rol anon), zie tests/README.md.
const {execFileSync}=require('child_process');
function lit(v){if(v===null||v===undefined)return 'null';if(typeof v==='number')return String(v);if(typeof v==='object')return '$Q$'+JSON.stringify(v)+'$Q$::jsonb';return '$Q$'+String(v)+'$Q$';}
function call(fn,args){const a=Object.entries(args).map(([k,v])=>`${k}:=${lit(v)}`).join(',');
  const sql=`set role anon; select public.${fn}(${a});`;
  const out=execFileSync('psql',['-h',process.env.PGHOST||'/var/tmp/pgt','-p',process.env.PGPORT||'5499','-U',process.env.PGUSER||'postgres','-d',process.env.PGDATABASE||'postgres','-At','-q','-c',sql]).toString().trim();return out.split('\n').pop();}
// Alleen voor tests: documenten rechtstreeks in de tabel zetten, langs valid_doc heen (zoals een oud script of
// restore_backup dat zou kunnen). Zo blijft de weergavetest (esc) zinvol nu script 11 zulke invoer weigert.
function plant(docs,comp){
  const rijen=Object.entries(docs).map(([p,d])=>`(${lit(comp)},${lit(p)},${lit(d)})`).join(',');
  const sql=`insert into tc_private.cdocs (comp_id,path,data) values ${rijen} on conflict (comp_id,path) do update set data=excluded.data, updated_at=now();
    update tc_private.competitions set version=version+1 where id=${lit(comp)};`;
  execFileSync('psql',['-h',process.env.PGHOST||'/var/tmp/pgt','-p',process.env.PGPORT||'5499','-U',process.env.PGUSER||'postgres','-d',process.env.PGDATABASE||'postgres','-At','-q','-v','ON_ERROR_STOP=1','-c',sql]);}
module.exports={call,plant};
