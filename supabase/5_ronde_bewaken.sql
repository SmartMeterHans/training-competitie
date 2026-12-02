-- ============================================================================
-- 5. Competitieronde bewaken
--
-- Een app die nog de config van een vorige competitieronde heeft (bijvoorbeeld een
-- captain die de pagina open had tijdens "Nieuwe competitieronde"), mag config/main
-- niet terugzetten naar een lagere ronde. Anders verwijst de config weer naar een
-- ronde die al gearchiveerd is, en overschrijft de volgende nieuwe ronde dat archief.
-- tc_put geeft dan {error: 'verouderd'}; de app haalt daarna de actuele stand op.
--
-- Idempotent: mag vaker worden uitgevoerd. Na 1, 3 en 4 uitvoeren in de SQL Editor.
-- ============================================================================

-- Rondenummer uit een config-document; ontbreekt het, dan is het ronde 1.
create or replace function tc_private.round_of(p_data jsonb)
returns numeric language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_data->'round') = 'number' then (p_data->>'round')::numeric else 1 end;
$$;
revoke all on function tc_private.round_of(jsonb) from public;

create or replace function public.tc_put(p_comp text, p_code text, p_path text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint; cur numeric;
begin
  if tc_private.level(p_comp, p_code) < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if not tc_private.valid_doc(p_path, p_data) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  if p_path = 'config/main' then
    select tc_private.round_of(data) into cur from tc_private.cdocs where comp_id = p_comp and path = 'config/main';
    if cur is not null and tc_private.round_of(p_data) < cur then
      return jsonb_build_object('error', 'verouderd');
    end if;
  end if;
  insert into tc_private.cdocs (comp_id, path, data, updated_at) values (p_comp, p_path, p_data, now())
    on conflict (comp_id, path) do update set data = excluded.data, updated_at = now();
  update tc_private.competitions set version = version + 1 where id = p_comp returning version into v;
  return jsonb_build_object('version', v);
end $$;
revoke all on function public.tc_put(text, text, text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function public.tc_put(text, text, text, jsonb) to anon, authenticated';
  end if;
end $$;
