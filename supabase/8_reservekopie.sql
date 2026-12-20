-- ============================================================================
-- 8. Automatische reservekopie in de database
--
-- Het gratis Supabase-abonnement maakt geen terug te zetten back-ups. Dit script bewaart
-- elke nacht (03:00 UTC, via pg_cron) van elke competitie een kopie in tc_private.backups,
-- maar alleen als er sinds de vorige kopie iets is gewijzigd (ander versienummer).
-- Kopieën ouder dan 365 dagen worden opgeruimd; de nieuwste per competitie blijft staan. Van een
-- verwijderde competitie verdwijnen alle kopieën na 30 dagen.
-- Vorm van data: gelijk aan de knop Gegevens exporteren ({app, competitie, exported, version, docs}),
-- dus een kopie kan ook als bestand worden teruggezet via Instellingen, Export terugzetten (beheercode).
--
-- Bekijken (SQL Editor):  select id, comp_id, made_at, version from tc_private.backups order by id desc;
-- Nu een kopie maken:     select tc_private.make_backups();
-- Terugzetten:            select tc_private.restore_backup(<id>);   -- vervangt alle gegevens van die competitie
--
-- Beschermt tegen foute of kwaadwillige invoer, niet tegen het verlies van het hele Supabase-project:
-- maak daarvoor vóór de finaledag ook een export (Instellingen, Gegevens exporteren).
-- Volgorde: na 1 t/m 7. Idempotent.
-- ============================================================================

create table if not exists tc_private.backups (
  id       bigserial primary key,
  comp_id  text not null,
  made_at  timestamptz not null default now(),
  version  bigint not null,
  data     jsonb not null
);
create index if not exists backups_comp_idx on tc_private.backups (comp_id, id desc);
alter table tc_private.backups enable row level security;
revoke all on tc_private.backups from public;

create or replace function tc_private.make_backups()
returns int language plpgsql security definer set search_path = '' as $$
declare c record; n int := 0;
begin
  for c in select id, version from tc_private.competitions loop
    if exists (select 1 from tc_private.backups b where b.comp_id = c.id and b.version = c.version) then continue; end if;
    insert into tc_private.backups (comp_id, version, data)
    select c.id, c.version, jsonb_build_object(
      'app', 'training-competitie',
      'competitie', coalesce((select d.data->>'name' from tc_private.cdocs d where d.comp_id = c.id and d.path = 'config/main'), c.id),
      'exported', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'version', c.version,
      'docs', coalesce((select jsonb_object_agg(d.path, d.data) from tc_private.cdocs d where d.comp_id = c.id), '{}'::jsonb));
    n := n + 1;
  end loop;
  -- Ouder dan 365 dagen weg, behalve de nieuwste van een bestaande competitie. Van een verwijderde
  -- competitie verdwijnen alle kopieën (met namen) na 30 dagen: verwijderen in Beheer betekent ook echt weg.
  delete from tc_private.backups b where
    (b.made_at < now() - interval '365 days'
      and b.id <> (select max(x.id) from tc_private.backups x where x.comp_id = b.comp_id))
    or (b.made_at < now() - interval '30 days'
      and not exists (select 1 from tc_private.competitions k where k.id = b.comp_id));
  return n;
end $$;
revoke all on function tc_private.make_backups() from public;

create or replace function tc_private.restore_backup(p_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare b tc_private.backups; v bigint;
begin
  select * into b from tc_private.backups where id = p_id;
  if not found then return jsonb_build_object('error', 'onbekende_kopie'); end if;
  if not exists (select 1 from tc_private.competitions where id = b.comp_id) then
    return jsonb_build_object('error', 'onbekende_competitie');
  end if;
  perform tc_private.make_backups();   -- eerst de huidige stand bewaren
  delete from tc_private.cdocs where comp_id = b.comp_id;
  insert into tc_private.cdocs (comp_id, path, data) select b.comp_id, key, value from jsonb_each(b.data->'docs');
  update tc_private.competitions set version = version + 1 where id = b.comp_id returning version into v;
  return jsonb_build_object('comp', b.comp_id, 'version', v);
end $$;
revoke all on function tc_private.restore_backup(bigint) from public;

-- Elke nacht om 03:00 UTC, als pg_cron beschikbaar is (in Supabase wel, in de lokale testdatabase niet).
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    execute 'create extension if not exists pg_cron';
    perform cron.schedule('tc-reservekopie', '0 3 * * *', 'select tc_private.make_backups()');
  end if;
end $$;
