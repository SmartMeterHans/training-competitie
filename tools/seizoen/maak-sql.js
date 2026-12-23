// Maakt SQL voor drie klussen die de app (nog) niet zelf kan. Voert niets uit: lees de SQL na, vraag akkoord en draai hem dan in Supabase.
//   node tools/seizoen/maak-sql.js oefen <bron-id> <nieuw-id>
//       kopie als oefencompetitie (oranje, zonder uitslagen, nog zonder invoercode: die zet je in Beheer)
//   node tools/seizoen/maak-sql.js opstellingen <docs.json> <id> <versie>
//       ontbrekende opstellingen invullen op handicap (laagste twee duo 1, enzovoort); bestaande blijven staan
//   node tools/seizoen/maak-sql.js teams-eruit <docs.json> <id> <versie> "<team>" ["<team>" ...] [--poule "<team>=B" ...]
//       teams verwijderen en het speelschema opnieuw maken; alleen zonder uitslagen
// docs.json ophalen: zie README.md. De uitvoer bevat namen: nooit in de repository zetten.
// De laatste twee maken eerst een reservekopie en stoppen als de versie in de database intussen anders is.
const fs=require('fs');
const {pick}=require('../../tests/lib');
const {normCfg,planVan,POULES}=pick(['normCfg','planVan','buildPlan','rondsysteem','pouleGroups','POULES','finalsFor']);

const stop=m=>{throw new Error(m);};
const idOk=id=>/^[a-z0-9-]{2,24}$/.test(id||'')?id:stop('Ongeldige competitie-id: '+id);
const versieOk=v=>/^\d+$/.test(String(v))?Number(v):stop('Ongeldige versie: '+v);
const quote=d=>{const s=JSON.stringify(d);if(/\$[Jx]\$/.test(s))stop('Onverwachte tekst ($J$ of $x$) in de gegevens.');return `$J$${s}$J$::jsonb`;};
// Speeldag zonder start en end: anders is een ronde in de nieuwe opzet al gestart of vergrendeld.
const verseDag=s=>({label:(s||{}).label||'',date:(s||{}).date||''});
const ingevuld=d=>Object.values(d||{}).some(v=>v!==''&&v!=null);
// Rondes waarin team t speelt (vrije rondes niet, finaleronde wel).
const rondesVan=(P,t)=>{const r=new Set(P.matches.filter(m=>!m.fase&&(m.L===t||m.R===t)).map(m=>m.s));if(P.matches.some(m=>m.fase))r.add(P.fs);return [...r].sort((a,b)=>a-b);};

// Eén transactie: versie controleren, reservekopie, documenten schrijven (nieuw = pad -> document). vervang: al het andere weg, behalve het archief.
function schrijfSql(id,versie,nieuw,vervang){
  const rijen=Object.entries(nieuw).map(([p,d])=>`    ('${p}', ${quote(d)})`).join(',\n');
  return `do $x$
declare v bigint; bad text;
begin
  select version into v from tc_private.competitions where id = '${id}' for update;
  if v is distinct from ${versie} then raise exception 'versie is %, verwacht ${versie}: haal docs.json opnieuw op', v; end if;
  perform tc_private.make_backups();
  if not exists (select 1 from tc_private.backups where comp_id = '${id}' and version = v) then raise exception 'geen reservekopie'; end if;
  create temp table nieuw_docs (path text primary key, data jsonb) on commit drop;
  insert into nieuw_docs values
${rijen};
  select string_agg(path, ', ') into bad from nieuw_docs where not tc_private.valid_doc(path, data);
  if bad is not null then raise exception 'ongeldig: %', bad; end if;
  delete from tc_private.cdocs where comp_id = '${id}' and ${vervang?"path not like 'archive/%'":'path in (select path from nieuw_docs)'};
  insert into tc_private.cdocs (comp_id, path, data) select '${id}', path, data from nieuw_docs;
  update tc_private.competitions set version = version + 1 where id = '${id}';
end $x$;
`;}

function oefen(bron,nieuw){
  idOk(bron);idOk(nieuw);if(bron===nieuw)stop('Kies een andere id voor de oefencompetitie.');
  return `do $x$
begin
  if not exists (select 1 from tc_private.cdocs where comp_id = '${bron}' and path = 'config/main') then raise exception 'bron ${bron} bestaat niet'; end if;
  -- kijkcode van de bron gaat mee, zodat namen niet alsnog openbaar worden
  insert into tc_private.competitions (id, view_hash, sort)
    select '${nieuw}', view_hash, (select max(sort) + 1 from tc_private.competitions) from tc_private.competitions where id = '${bron}';
  insert into tc_private.cdocs (comp_id, path, data)
    select '${nieuw}', path, case when path = 'config/main' then (data - 'closing') || '{"oefen": true, "name": "Oefencompetitie", "playoff": {}}'::jsonb
        || case when jsonb_typeof(data->'sessions') = 'array' then jsonb_build_object('sessions',
             (select coalesce(jsonb_agg(s - 'start' - 'end' order by n), '[]'::jsonb) from jsonb_array_elements(data->'sessions') with ordinality x(s, n))) else '{}'::jsonb end
      else data end
    from tc_private.cdocs where comp_id = '${bron}' and (path = 'config/main' or path like 'rosters/%' or path like 'lineups/%');
end $x$;
`;}

function opstellingen(docs,id,versie){
  idOk(id);versie=versieOk(versie);
  const c=normCfg(docs['config/main']),P=planVan(c),nieuw={},meld=[];
  c.teams.forEach((team,i)=>{const t=i+1;
    const open=rondesVan(P,t).filter(r=>!ingevuld((docs[`lineups/t${t}r${r}`]||{}).assign));
    if(!open.length) return;
    if(team.rule!=='vrij'){meld.push(`${team.name}: overgeslagen, opstellingsregel is niet vrij`);return;}
    const h=p=>p.hcp===''||p.hcp==null?Infinity:Number(p.hcp);
    const sp=[...((docs['rosters/t'+t]||{}).players||[])].sort((a,b)=>h(a)===h(b)?0:h(a)-h(b));
    if(sp.length<6){meld.push(`${team.name}: overgeslagen, maar ${sp.length} spelers`);return;}
    const assign=Object.fromEntries(sp.slice(0,6).map((p,k)=>[p.id,'ABC'[k>>1]]));
    for(const r of open) nieuw[`lineups/t${t}r${r}`]={assign};
  });
  if(!Object.keys(nieuw).length) stop(['Niets in te vullen.',...meld].join('\n'));
  return {sql:schrijfSql(id,versie,nieuw,false),meld:[...meld,`${Object.keys(nieuw).length} opstellingen in te vullen`]};
}

function teamsEruit(docs,id,versie,weg,poules={}){
  idOk(id);versie=versieOk(versie);
  if(Object.entries(docs).some(([p,d])=>p.startsWith('results/')&&ingevuld(d))) stop('Er staan al uitslagen: teams verwijderen kan niet meer.');
  const oud=normCfg(docs['config/main']),namen=oud.teams.map(t=>t.name),oudP=planVan(oud),meld=[];
  if(!weg.length) stop('Noem minstens één team.');
  for(const n of [...weg,...Object.keys(poules)]) {
    const aantal=namen.filter(x=>x===n).length;
    if(!aantal) stop(`Team "${n}" bestaat niet. Teams: ${namen.join(', ')}`);
    if(aantal>1) stop(`Teamnaam "${n}" komt ${aantal} keer voor: geef de teams eerst verschillende namen in Instellingen.`);
  }
  for(const p of Object.values(poules)) if(!POULES.includes(p)) stop('Onbekende poule: '+p);
  const blijft=namen.map((n,i)=>i+1).filter(t=>!weg.includes(namen[t-1]));
  if(blijft.length<2) stop('Er blijven minder dan 2 teams over.');
  if(oud.sched.some(x=>x.date)) meld.push('let op: ingevulde speeldata vervallen, want de wedstrijden veranderen');
  const teams=blijft.map(t=>Object.assign({},oud.teams[t-1],poules[namen[t-1]]?{poule:poules[namen[t-1]]}:{}));
  // Rondes houden hun naam en datum; de finaledag houdt die van de oude finaledag.
  const basis=Object.assign({},oud,{teams,sched:[],sessions:[],playoff:{},closing:undefined}),P=planVan(normCfg(basis));
  const sessions=Array.from({length:P.nSess},(_,i)=>(P.matches.some(m=>m.fase)&&i+1===P.fs&&oudP.matches.some(m=>m.fase)?oud.sessions[oudP.fs-1]:i<oudP.R?oud.sessions[i]:null)).map(verseDag);
  const cfg=normCfg(Object.assign({},basis,{sessions})),nieuw={'config/main':cfg};
  blijft.forEach((o,i)=>{const t=i+1;
    nieuw['rosters/t'+t]=docs['rosters/t'+o]||{players:[]};
    const van=Object.keys(docs).filter(p=>new RegExp(`^lineups/t${o}r\\d+$`).test(p)&&ingevuld(docs[p].assign)).sort((a,b)=>a.split('r')[1]-b.split('r')[1]);
    if(new Set(van.map(p=>JSON.stringify(Object.entries(docs[p].assign).sort()))).size>1) meld.push(`let op: ${namen[o-1]} had per ronde een andere opstelling; laat de captain die nakijken`);
    // De finaleronde kan een ander nummer krijgen: neem dan de opstelling van de oude finaleronde.
    if(van.length) for(const r of rondesVan(P,t)){const p=`lineups/t${o}r${r===P.fs?oudP.fs:r}`;nieuw[`lineups/t${t}r${r}`]=docs[van.includes(p)?p:van[0]];}
  });
  for(const m of P.matches) meld.push(`${m.m}. ${cfg.sessions[m.s-1].label}${m.p?' poule '+m.p:''}: ${m.fase?m.fase:teams[m.L-1].name+' - '+teams[m.R-1].name}`);
  return {sql:schrijfSql(id,versie,nieuw,true),meld};
}
module.exports={oefen,opstellingen,teamsEruit};

if(require.main===module){
  try{
    const [klus,...a]=process.argv.slice(2),lees=f=>JSON.parse(fs.readFileSync(f,'utf8'));
    let uit;
    if(klus==='oefen'&&a.length===2) uit={sql:oefen(a[0],a[1]),meld:[]};
    else if(klus==='opstellingen'&&a.length===3) uit=opstellingen(lees(a[0]),a[1],a[2]);
    else if(klus==='teams-eruit'&&a.length>=4){
      const weg=[],poules={};
      for(let i=3;i<a.length;i++) if(a[i]==='--poule'){const k=String(a[++i]).lastIndexOf('=');poules[a[i].slice(0,k)]=a[i].slice(k+1);} else weg.push(a[i]);
      uit=teamsEruit(lees(a[0]),a[1],a[2],weg,poules);
    } else stop('Gebruik: zie de kop van tools/seizoen/maak-sql.js');
    uit.meld.forEach(m=>console.error(m));process.stdout.write(uit.sql);
  }catch(e){console.error(e.message);process.exit(1);}
}
