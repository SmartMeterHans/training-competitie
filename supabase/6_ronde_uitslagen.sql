-- ============================================================================
-- 6. Uitslagen en opstellingen alleen in de huidige competitieronde
--
-- Een telefoon die de app al lang open heeft, kan een oude versie van de app gebruiken
-- (zonder vergrendeling bij "Nieuwe competitieronde") of nog de stand van de vorige
-- ronde in beeld hebben. Een uitslag of opstelling van zo'n apparaat mag niet in de
-- nieuwe ronde terechtkomen.
--
-- Daarom stuurt de app bij elke opslag het rondenummer mee waarin de invoer is gedaan
-- (tc_put met p_round). Voor results/... en lineups/... geldt:
--   * p_round is niet de huidige ronde (round in config/main)  -> {error: 'verouderd'}
--   * geen p_round (oude versie van de app, 4 argumenten)      -> {error: 'app_verouderd'}
-- Overige documenten (config, spelers) werken zoals in script 5.
--
-- Volgorde: na 1, 3, 4 en 5. Idempotent: mag vaker worden uitgevoerd. Wordt script 5
-- (of 3) later opnieuw uitgevoerd, voer dan daarna ook dit script opnieuw uit.
-- Daarna ook 7 en 9 opnieuw uitvoeren (die vervangen tc_private.put_doc).
--
-- Invoeren: voer dit script uit vlak vóór de nieuwe versie van de app online komt, op een
-- moment dat er niet wordt gespeeld. Tot de nieuwe app live is (ongeveer een minuut),
-- kunnen uitslagen en opstellingen niet worden opgeslagen.
-- ============================================================================

-- Gedeelde opslag voor beide varianten van tc_put.
create or replace function tc_private.put_doc(p_comp text, p_code text, p_path text, p_data jsonb, p_round numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint; cur numeric;
begin
  if tc_private.level(p_comp, p_code) < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if not tc_private.valid_doc(p_path, p_data) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  select tc_private.round_of(data) into cur from tc_private.cdocs where comp_id = p_comp and path = 'config/main';
  if p_path = 'config/main' then
    -- script 5: een config mag niet terug naar een lagere ronde
    if cur is not null and tc_private.round_of(p_data) < cur then
      return jsonb_build_object('error', 'verouderd');
    end if;
  elsif p_path like 'results/%' or p_path like 'lineups/%' then
    if p_round is null then return jsonb_build_object('error', 'app_verouderd'); end if;
    if p_round <> coalesce(cur, 1) then return jsonb_build_object('error', 'verouderd'); end if;
  end if;
  insert into tc_private.cdocs (comp_id, path, data, updated_at) values (p_comp, p_path, p_data, now())
    on conflict (comp_id, path) do update set data = excluded.data, updated_at = now();
  update tc_private.competitions set version = version + 1 where id = p_comp returning version into v;
  return jsonb_build_object('version', v);
end $$;
revoke all on function tc_private.put_doc(text, text, text, jsonb, numeric) from public;

-- Nieuwe app: met het rondenummer van de invoer.
create or replace function public.tc_put(p_comp text, p_code text, p_path text, p_data jsonb, p_round numeric)
returns jsonb language sql security definer set search_path = '' as $$
  select tc_private.put_doc(p_comp, p_code, p_path, p_data, p_round);
$$;

-- Oude app (zonder rondenummer): uitslagen en opstellingen worden geweigerd.
create or replace function public.tc_put(p_comp text, p_code text, p_path text, p_data jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  select tc_private.put_doc(p_comp, p_code, p_path, p_data, null);
$$;

revoke all on function public.tc_put(text, text, text, jsonb, numeric) from public;
revoke all on function public.tc_put(text, text, text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function public.tc_put(text, text, text, jsonb, numeric) to anon, authenticated';
    execute 'grant execute on function public.tc_put(text, text, text, jsonb) to anon, authenticated';
  end if;
end $$;

-- PostgREST de nieuwe functie laten zien (in Supabase gebeurt dit meestal vanzelf).
notify pgrst, 'reload schema';
