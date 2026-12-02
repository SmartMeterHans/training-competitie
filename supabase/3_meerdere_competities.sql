-- ============================================================================
-- Training Competitie v2 - meerdere competities in één app
-- Plak dit hele script in Supabase: SQL Editor > New query > Run.
-- Vereist dat 1_database.sql eerder is uitgevoerd. Veilig om opnieuw uit te voeren.
--
--  * Elke competitie heeft eigen gegevens, een eigen invoercode en een optionele kijkcode.
--  * Eén beheercode (alleen voor de organisator) geeft toegang tot alles en tot het
--    aanmaken, verwijderen en codes instellen van competities.
--  * De bestaande Training Competitie wordt eenmalig overgezet naar competitie 'training'.
--    De oude tabel tc_private.docs blijft als reservekopie staan.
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

alter table tc_private.settings add column if not exists admin_hash text;
alter table tc_private.settings add column if not exists migrated boolean not null default false;

create table if not exists tc_private.competitions (
  id          text primary key check (id ~ '^[a-z0-9-]{2,24}$'),
  edit_hash   text,
  view_hash   text,
  version     bigint not null default 1,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);
create table if not exists tc_private.cdocs (
  comp_id     text not null references tc_private.competitions(id) on delete cascade,
  path        text not null,
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  primary key (comp_id, path)
);
alter table tc_private.competitions enable row level security;
alter table tc_private.cdocs enable row level security;

-- Eenmalige overzetting van de bestaande Training Competitie
do $$ begin
  if not (select migrated from tc_private.settings where id = 1) then
    if exists (select 1 from tc_private.docs) then
      insert into tc_private.competitions (id, edit_hash, view_hash, version, sort)
        select 'training', edit_hash, view_hash, version, 1 from tc_private.settings where id = 1
        on conflict (id) do nothing;
      insert into tc_private.cdocs (comp_id, path, data, updated_at)
        select 'training', path, data, updated_at from tc_private.docs
        on conflict (comp_id, path) do nothing;
    end if;
    update tc_private.settings set migrated = true where id = 1;
  end if;
end $$;

-- Oude functies (één competitie) opruimen
drop function if exists public.tc_state(text, bigint);
drop function if exists public.tc_put(text, text, jsonb);
drop function if exists public.tc_import(text, jsonb);
drop function if exists tc_private.level(text);
drop function if exists tc_private.set_codes(text, text);

-- ---------------------------------------------------------------------------
-- Beheercode instellen (alleen vanuit de SQL Editor):
--   select tc_private.set_admin_code('jouw-beheercode');
-- ---------------------------------------------------------------------------
create or replace function tc_private.set_admin_code(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if p_code is null or length(p_code) < 10 then
    raise exception 'De beheercode moet minstens 10 tekens hebben.';
  end if;
  for c in select edit_hash, view_hash from tc_private.competitions loop
    if (c.edit_hash is not null and extensions.crypt(p_code, c.edit_hash) = c.edit_hash)
       or (c.view_hash is not null and extensions.crypt(p_code, c.view_hash) = c.view_hash) then
      raise exception 'De beheercode moet anders zijn dan de codes van de competities.';
    end if;
  end loop;
  update tc_private.settings set admin_hash = extensions.crypt(p_code, extensions.gen_salt('bf', 10)) where id = 1;
  return 'Beheercode ingesteld.';
end $$;
revoke all on function tc_private.set_admin_code(text) from public;

-- Foute code: vastleggen en remmen tegen raden
create or replace function tc_private.fail()
returns void language plpgsql security definer set search_path = '' as $$
declare recent int;
begin
  delete from tc_private.failed_attempts where at < now() - interval '10 minutes';
  insert into tc_private.failed_attempts default values;
  select count(*) into recent from tc_private.failed_attempts where at > now() - interval '1 minute';
  perform pg_sleep(least(2, 0.25 * recent));
end $$;
revoke all on function tc_private.fail() from public;

create or replace function tc_private.is_admin(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare h text;
begin
  if p_code is null or p_code = '' then return false; end if;
  select admin_hash into h from tc_private.settings where id = 1;
  return h is not null and extensions.crypt(p_code, h) = h;
end $$;
revoke all on function tc_private.is_admin(text) from public;

-- Toegangsniveau: -2 = competitie bestaat niet, 0 = geen, 1 = kijken, 2 = invoeren, 3 = beheer
create or replace function tc_private.level(p_comp text, p_code text)
returns int language plpgsql security definer set search_path = '' as $$
declare c tc_private.competitions;
begin
  select * into c from tc_private.competitions where id = p_comp;
  if not found then return -2; end if;
  if p_code is not null and p_code <> '' then
    if tc_private.is_admin(p_code) then return 3; end if;
    if c.edit_hash is not null and extensions.crypt(p_code, c.edit_hash) = c.edit_hash then return 2; end if;
    if c.view_hash is not null and extensions.crypt(p_code, c.view_hash) = c.view_hash then return 1; end if;
    perform tc_private.fail();
  end if;
  if c.view_hash is null then return 1; end if;
  return 0;
end $$;
revoke all on function tc_private.level(text, text) from public;

create or replace function tc_private.valid_doc(p_path text, p_data jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select p_path ~ '^(config/main|rosters/t([1-9]|10)|lineups/t([1-9]|10)r([1-9]|1[0-2])|results/m([1-9]|[1-5][0-9]|60)(d[1-3]|sd)|archive/r([1-9]|[1-9][0-9]))$'
     and jsonb_typeof(p_data) = 'object'
     and octet_length(p_data::text) <= 65536;
$$;
revoke all on function tc_private.valid_doc(text, jsonb) from public;

-- Controle van nieuwe competitiecodes; geeft een foutcode of null
create or replace function tc_private.check_codes(p_edit text, p_view text)
returns text language plpgsql security definer set search_path = '' as $$
declare h text;
begin
  if p_edit is null or length(p_edit) < 8 then return 'invoercode_te_kort'; end if;
  if p_view is not null and length(p_view) < 6 then return 'kijkcode_te_kort'; end if;
  if p_view is not null and p_view = p_edit then return 'codes_gelijk'; end if;
  select admin_hash into h from tc_private.settings where id = 1;
  if h is not null and (extensions.crypt(p_edit, h) = h or (p_view is not null and extensions.crypt(p_view, h) = h)) then
    return 'zelfde_als_beheercode';
  end if;
  return null;
end $$;
revoke all on function tc_private.check_codes(text, text) from public;

-- ---------------------------------------------------------------------------
-- Functies voor de app
-- ---------------------------------------------------------------------------

-- Lijst van competities (alleen namen). Met beheercode ook of de codes zijn ingesteld.
create or replace function public.tc_list(p_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare adm boolean := false; adm_set boolean; lst jsonb;
begin
  if p_code is not null and p_code <> '' then
    adm := tc_private.is_admin(p_code);
    if not adm then perform tc_private.fail(); end if;
  end if;
  select admin_hash is not null into adm_set from tc_private.settings where id = 1;
  select coalesce(jsonb_agg(
           jsonb_build_object('id', c.id,
                              'name', coalesce(d.data->>'name', c.id),
                              'teams', coalesce(jsonb_array_length(d.data->'teams'), 0))
           || case when adm then jsonb_build_object('hasEdit', c.edit_hash is not null, 'hasView', c.view_hash is not null)
                   else '{}'::jsonb end
           order by c.sort, c.created_at), '[]'::jsonb)
    into lst
    from tc_private.competitions c
    left join tc_private.cdocs d on d.comp_id = c.id and d.path = 'config/main';
  return jsonb_build_object('admin', adm, 'adminSet', adm_set, 'comps', lst);
end $$;

create or replace function public.tc_state(p_comp text, p_code text default null, p_since bigint default -1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lvl int; v bigint; d jsonb;
begin
  lvl := tc_private.level(p_comp, p_code);
  if lvl = -2 then return jsonb_build_object('error', 'onbekende_competitie'); end if;
  if lvl = 0 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  select version into v from tc_private.competitions where id = p_comp;
  if p_since = v then
    return jsonb_build_object('version', v, 'unchanged', true, 'canEdit', lvl >= 2, 'admin', lvl = 3);
  end if;
  select coalesce(jsonb_object_agg(path, data), '{}'::jsonb) into d from tc_private.cdocs where comp_id = p_comp;
  return jsonb_build_object('version', v, 'docs', d, 'canEdit', lvl >= 2, 'admin', lvl = 3);
end $$;

create or replace function public.tc_put(p_comp text, p_code text, p_path text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  if tc_private.level(p_comp, p_code) < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if not tc_private.valid_doc(p_path, p_data) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  insert into tc_private.cdocs (comp_id, path, data, updated_at) values (p_comp, p_path, p_data, now())
    on conflict (comp_id, path) do update set data = excluded.data, updated_at = now();
  update tc_private.competitions set version = version + 1 where id = p_comp returning version into v;
  return jsonb_build_object('version', v);
end $$;

create or replace function public.tc_import(p_comp text, p_code text, p_docs jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint; k text; val jsonb;
begin
  if tc_private.level(p_comp, p_code) < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if jsonb_typeof(p_docs) <> 'object' or not (p_docs ? 'config/main') then
    return jsonb_build_object('error', 'ongeldige_gegevens');
  end if;
  for k, val in select key, value from jsonb_each(p_docs) loop
    if not tc_private.valid_doc(k, val) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  end loop;
  delete from tc_private.cdocs where comp_id = p_comp;
  insert into tc_private.cdocs (comp_id, path, data) select p_comp, key, value from jsonb_each(p_docs);
  update tc_private.competitions set version = version + 1 where id = p_comp returning version into v;
  return jsonb_build_object('version', v);
end $$;

-- Beheer: competities aanmaken, codes instellen, verwijderen (alleen met beheercode)
create or replace function public.tc_admin(p_code text, p_action text, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare new_id text; k text; val jsonb; err text; n int;
begin
  if not tc_private.is_admin(p_code) then
    perform tc_private.fail();
    return jsonb_build_object('error', 'toegang_geweigerd');
  end if;
  if p_action = 'whoami' then
    return jsonb_build_object('admin', true);

  elsif p_action = 'create' then
    if jsonb_typeof(p_args->'docs') <> 'object' or not ((p_args->'docs') ? 'config/main') then
      return jsonb_build_object('error', 'ongeldige_gegevens');
    end if;
    for k, val in select key, value from jsonb_each(p_args->'docs') loop
      if not tc_private.valid_doc(k, val) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
    end loop;
    err := tc_private.check_codes(p_args->>'edit', nullif(p_args->>'view', ''));
    if err is not null then return jsonb_build_object('error', err); end if;
    select count(*) into n from tc_private.competitions;
    if n >= 50 then return jsonb_build_object('error', 'te_veel_competities'); end if;
    loop
      new_id := 'c' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
      exit when not exists (select 1 from tc_private.competitions where id = new_id);
    end loop;
    insert into tc_private.competitions (id, edit_hash, view_hash, sort)
      values (new_id,
              extensions.crypt(p_args->>'edit', extensions.gen_salt('bf', 10)),
              case when nullif(p_args->>'view', '') is null then null
                   else extensions.crypt(p_args->>'view', extensions.gen_salt('bf', 10)) end,
              (select coalesce(max(sort), 0) + 1 from tc_private.competitions));
    insert into tc_private.cdocs (comp_id, path, data)
      select new_id, key, value from jsonb_each(p_args->'docs');
    return jsonb_build_object('id', new_id);

  elsif p_action = 'codes' then
    if not exists (select 1 from tc_private.competitions where id = p_args->>'comp') then
      return jsonb_build_object('error', 'onbekende_competitie');
    end if;
    err := tc_private.check_codes(p_args->>'edit', nullif(p_args->>'view', ''));
    if err is not null then return jsonb_build_object('error', err); end if;
    update tc_private.competitions
       set edit_hash = extensions.crypt(p_args->>'edit', extensions.gen_salt('bf', 10)),
           view_hash = case when nullif(p_args->>'view', '') is null then null
                            else extensions.crypt(p_args->>'view', extensions.gen_salt('bf', 10)) end,
           version = version + 1
     where id = p_args->>'comp';
    return jsonb_build_object('ok', true);

  elsif p_action = 'delete' then
    delete from tc_private.competitions where id = p_args->>'comp';
    return jsonb_build_object('ok', true);
  end if;
  return jsonb_build_object('error', 'onbekende_actie');
end $$;

revoke all on function public.tc_list(text) from public;
revoke all on function public.tc_state(text, text, bigint) from public;
revoke all on function public.tc_put(text, text, text, jsonb) from public;
revoke all on function public.tc_import(text, text, jsonb) from public;
revoke all on function public.tc_admin(text, text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function public.tc_list(text) to anon, authenticated';
    execute 'grant execute on function public.tc_state(text, text, bigint) to anon, authenticated';
    execute 'grant execute on function public.tc_put(text, text, text, jsonb) to anon, authenticated';
    execute 'grant execute on function public.tc_import(text, text, jsonb) to anon, authenticated';
    execute 'grant execute on function public.tc_admin(text, text, jsonb) to anon, authenticated';
  end if;
end $$;
