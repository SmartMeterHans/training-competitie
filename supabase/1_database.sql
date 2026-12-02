-- ============================================================================
-- Training Competitie - database voor Supabase
-- Plak dit hele script in Supabase: SQL Editor > New query > Run.
-- Het script kan veilig opnieuw worden uitgevoerd; bestaande gegevens blijven staan.
--
-- Opzet:
--  * De gegevens staan in het schema tc_private. Dat schema is NIET bereikbaar
--    via de openbare API van Supabase.
--  * De app praat alleen met drie functies (tc_state, tc_put, tc_import).
--    Die controleren eerst de toegangscode.
--  * Codes worden alleen als hash opgeslagen (bcrypt), nooit leesbaar.
-- ============================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists tc_private;
revoke all on schema tc_private from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema tc_private from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on schema tc_private from authenticated';
  end if;
end $$;

create table if not exists tc_private.settings (
  id         int primary key default 1 check (id = 1),
  edit_hash  text,             -- invoercode (captains, organisator)
  view_hash  text,             -- kijkcode; leeg = iedereen met de link kan meekijken
  version    bigint not null default 1
);
insert into tc_private.settings (id) values (1) on conflict (id) do nothing;

create table if not exists tc_private.docs (
  path        text primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

create table if not exists tc_private.failed_attempts (
  at timestamptz not null default now()
);

-- Extra slot: Row Level Security aan, zonder policies. Niemand via de API kan de
-- tabellen direct lezen; alleen de functies hieronder (eigenaar = postgres) kunnen erbij.
alter table tc_private.settings enable row level security;
alter table tc_private.docs enable row level security;
alter table tc_private.failed_attempts enable row level security;

-- ---------------------------------------------------------------------------
-- Codes instellen (alleen vanuit de SQL Editor; niet bereikbaar voor de app)
--   select tc_private.set_codes('invoercode', 'kijkcode');
--   select tc_private.set_codes('invoercode', null);   -- meekijken zonder code
-- ---------------------------------------------------------------------------
create or replace function tc_private.set_codes(p_edit text, p_view text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if p_edit is null or length(p_edit) < 8 then
    raise exception 'De invoercode moet minstens 8 tekens hebben.';
  end if;
  if p_view is not null and length(p_view) < 6 then
    raise exception 'De kijkcode moet minstens 6 tekens hebben (of null voor geen kijkcode).';
  end if;
  if p_view is not null and p_view = p_edit then
    raise exception 'Kijkcode en invoercode moeten verschillen.';
  end if;
  update tc_private.settings
     set edit_hash = extensions.crypt(p_edit, extensions.gen_salt('bf', 10)),
         view_hash = case when p_view is null then null
                          else extensions.crypt(p_view, extensions.gen_salt('bf', 10)) end
   where id = 1;
  return 'Codes ingesteld' || case when p_view is null then ' (meekijken zonder code)' else '' end || '.';
end $$;
revoke all on function tc_private.set_codes(text, text) from public;

-- Hulpfunctie: welk toegangsniveau geeft deze code? -1 = codes niet ingesteld, 0 = geen, 1 = kijken, 2 = invoeren
create or replace function tc_private.level(p_code text)
returns int language plpgsql security definer set search_path = '' as $$
declare s tc_private.settings; recent int;
begin
  select * into s from tc_private.settings where id = 1;
  if s.edit_hash is null then
    return -1;   -- codes nog niet ingesteld
  end if;
  if p_code is not null and p_code <> '' then
    if extensions.crypt(p_code, s.edit_hash) = s.edit_hash then return 2; end if;
    if s.view_hash is not null and extensions.crypt(p_code, s.view_hash) = s.view_hash then return 1; end if;
    -- foute code: vastleggen en remmen tegen raden
    delete from tc_private.failed_attempts where at < now() - interval '10 minutes';
    insert into tc_private.failed_attempts default values;
    select count(*) into recent from tc_private.failed_attempts where at > now() - interval '1 minute';
    perform pg_sleep(least(2, 0.25 * recent));
  end if;
  if s.view_hash is null then return 1; end if;
  return 0;
end $$;
revoke all on function tc_private.level(text) from public;

create or replace function tc_private.valid_doc(p_path text, p_data jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select p_path ~ '^(config/main|rosters/t[1-4]|lineups/t[1-4]r[1-4]|results/m[1-8](d[1-3]|sd))$'
     and jsonb_typeof(p_data) = 'object'
     and octet_length(p_data::text) <= 65536;
$$;
revoke all on function tc_private.valid_doc(text, jsonb) from public;

-- ---------------------------------------------------------------------------
-- Functies voor de app
-- ---------------------------------------------------------------------------

-- Let op: bestaande functies met een ander returntype eerst verwijderen.
drop function if exists public.tc_put(text, text, jsonb);
drop function if exists public.tc_import(text, jsonb);

-- Huidige stand ophalen. p_since = laatst bekende versie; is er niets veranderd,
-- dan komt alleen {version, unchanged:true} terug (klein en snel).
create or replace function public.tc_state(p_code text default null, p_since bigint default -1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lvl int; v bigint; d jsonb;
begin
  lvl := tc_private.level(p_code);
  -- Geen exception: dan blijft de registratie van foute pogingen bewaard.
  if lvl = -1 then return jsonb_build_object('error', 'niet_ingesteld'); end if;
  if lvl = 0 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  select version into v from tc_private.settings where id = 1;
  if p_since = v then
    return jsonb_build_object('version', v, 'unchanged', true, 'canEdit', lvl = 2);
  end if;
  select coalesce(jsonb_object_agg(path, data), '{}'::jsonb) into d from tc_private.docs;
  return jsonb_build_object('version', v, 'docs', d, 'canEdit', lvl = 2);
end $$;

-- Een onderdeel opslaan (alleen met invoercode).
create or replace function public.tc_put(p_code text, p_path text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  if tc_private.level(p_code) < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if not tc_private.valid_doc(p_path, p_data) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  insert into tc_private.docs (path, data, updated_at) values (p_path, p_data, now())
    on conflict (path) do update set data = excluded.data, updated_at = now();
  update tc_private.settings set version = version + 1 where id = 1 returning version into v;
  return jsonb_build_object('version', v);
end $$;

-- Alle gegevens vervangen door een export (alleen met invoercode).
create or replace function public.tc_import(p_code text, p_docs jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint; k text; val jsonb;
begin
  if tc_private.level(p_code) < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if jsonb_typeof(p_docs) <> 'object' or not (p_docs ? 'config/main') then
    return jsonb_build_object('error', 'ongeldige_gegevens');
  end if;
  for k, val in select key, value from jsonb_each(p_docs) loop
    if not tc_private.valid_doc(k, val) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  end loop;
  delete from tc_private.docs where true;
  insert into tc_private.docs (path, data) select key, value from jsonb_each(p_docs);
  update tc_private.settings set version = version + 1 where id = 1 returning version into v;
  return jsonb_build_object('version', v);
end $$;

revoke all on function public.tc_state(text, bigint) from public;
revoke all on function public.tc_put(text, text, jsonb) from public;
revoke all on function public.tc_import(text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function public.tc_state(text, bigint) to anon, authenticated';
    execute 'grant execute on function public.tc_put(text, text, jsonb) to anon, authenticated';
    execute 'grant execute on function public.tc_import(text, jsonb) to anon, authenticated';
  end if;
end $$;
