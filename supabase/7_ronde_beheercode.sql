-- ============================================================================
-- 7. Nieuwe competitieronde en terugzetten alleen met de beheercode
--
-- Met de invoercode van een competitie (captains) kon tot nu toe ook:
--   * een nieuwe competitieronde worden gestart (archive/r<n> en een hogere ronde in config/main);
--   * alle gegevens worden vervangen met tc_import ("Export terugzetten").
-- Beide wissen uitslagen en opstellingen. Vanaf dit script kan dat alleen met de beheercode:
--   * tc_import                                   -> alleen beheercode (anders toegang_geweigerd)
--   * tc_put op archive/...                       -> alleen beheercode
--   * tc_put van config/main met een hogere ronde -> alleen beheercode
-- Uitslagen, opstellingen, spelers en instellingen binnen dezelfde ronde blijven met de invoercode.
--
-- Volgorde: na 1, 3, 4, 5 en 6. Idempotent. Wordt 3, 5 of 6 later opnieuw uitgevoerd, voer dan
-- daarna ook dit script opnieuw uit (het vervangt tc_private.put_doc en public.tc_import).
-- Daarna ook script 9 opnieuw uitvoeren (dat vervangt tc_private.put_doc weer).
-- Invoeren: vóór de app die de knop Nieuwe competitieronde alleen aan de beheerder toont.
-- ============================================================================

create or replace function tc_private.put_doc(p_comp text, p_code text, p_path text, p_data jsonb, p_round numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint; cur numeric; lvl int;
begin
  lvl := tc_private.level(p_comp, p_code);
  if lvl < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if not tc_private.valid_doc(p_path, p_data) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  select tc_private.round_of(data) into cur from tc_private.cdocs where comp_id = p_comp and path = 'config/main';
  if p_path = 'config/main' then
    -- script 5: een config mag niet terug naar een lagere ronde
    if cur is not null and tc_private.round_of(p_data) < cur then
      return jsonb_build_object('error', 'verouderd');
    end if;
    -- script 7: een hogere ronde (nieuwe competitieronde) alleen met de beheercode
    if cur is not null and tc_private.round_of(p_data) > cur and lvl < 3 then
      return jsonb_build_object('error', 'toegang_geweigerd');
    end if;
  elsif p_path like 'archive/%' then
    if lvl < 3 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  elsif p_path like 'results/%' or p_path like 'lineups/%' then
    -- script 6: alleen in de huidige ronde, en niet van een oude app
    if p_round is null then return jsonb_build_object('error', 'app_verouderd'); end if;
    if p_round <> coalesce(cur, 1) then return jsonb_build_object('error', 'verouderd'); end if;
  end if;
  insert into tc_private.cdocs (comp_id, path, data, updated_at) values (p_comp, p_path, p_data, now())
    on conflict (comp_id, path) do update set data = excluded.data, updated_at = now();
  update tc_private.competitions set version = version + 1 where id = p_comp returning version into v;
  return jsonb_build_object('version', v);
end $$;
revoke all on function tc_private.put_doc(text, text, text, jsonb, numeric) from public;

create or replace function public.tc_import(p_comp text, p_code text, p_docs jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint; k text; val jsonb;
begin
  if tc_private.level(p_comp, p_code) < 3 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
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
revoke all on function public.tc_import(text, text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function public.tc_import(text, text, jsonb) to anon, authenticated';
  end if;
end $$;

notify pgrst, 'reload schema';
