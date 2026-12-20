-- ============================================================================
-- 9. Instellingen van een competitie alleen met de beheercode
--
-- Aanleiding (20-12-2026): in de oefencompetitie veranderde een captain met de invoercode de naam
-- van de competitie. Met de invoercode kon tot nu toe de hele config/main worden overschreven:
-- naam, baan, interval, finales, teams, poules, opstellingsregels, speeldagen, tee times en loting.
--
-- Vanaf dit script geldt bij tc_put van config/main met alleen de invoercode (niveau 2):
--   * de database neemt uit de nieuwe versie ALLEEN over wat captains zelf mogen wijzigen:
--       - per wedstrijd (sched[i]): date, dateAt en vorm (speeldatum en speelvorm plannen de teams zelf);
--       - per speeldag (sessions[i]): start en end (speeldag starten, afronden, heropenen), en date
--         alleen bij het starten van een speeldag zonder datum (de app vult dan vandaag in);
--   * staat er nog geen wedstrijd of speeldag in de database, dan alleen die velden (de app vult de
--     rest aan met standaardwaarden);
--   * heeft de captain een ander aantal wedstrijden of speeldagen dan de database (de beheerder heeft
--     intussen teams of poules gewijzigd), dan wordt niets van het speelschema of de speeldagen overgenomen;
--   * al het andere blijft zoals het in de database staat (geen foutmelding; de app haalt de
--     actuele stand bij de volgende verversing op).
-- Spelers (rosters/t<n>) alleen met de beheercode (besluit Hans 20-12-2026: captains maken zo geen
-- fouten in de spelerslijsten); met de invoercode {error: 'alleen_beheer'}. Een oudere app toont dan
-- "Opslaan mislukt" en blijft in invoermodus.
-- Met de beheercode (niveau 3) blijft alles wijzigbaar. Opstellingen en uitslagen blijven met de invoercode.
--
-- Volgorde: na 1, 3, 4, 5, 6, 7 en 8. Idempotent. Vervangt tc_private.put_doc uit script 7
-- (met dezelfde controles). Wordt 3, 5, 6 of 7 later opnieuw uitgevoerd, voer dan daarna ook dit
-- script opnieuw uit. Invoeren vóór (of tegelijk met) de app die Instellingen alleen aan de
-- beheerder laat wijzigen; een oudere app werkt door, alleen worden andere wijzigingen genegeerd.
-- ============================================================================

-- Oude config met daarin alleen de velden die een captain mag wijzigen uit de nieuwe config.
create or replace function tc_private.captain_cfg(p_old jsonb, p_new jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare res jsonb := p_old; lst text; flds text[]; arr jsonb; i int; o jsonb; n jsonb; k text;
begin
  if p_old is null then return p_new; end if;
  foreach lst in array array['sched', 'sessions'] loop
    if jsonb_typeof(p_new->lst) is distinct from 'array' then continue; end if;
    arr := case when jsonb_typeof(p_old->lst) = 'array' then p_old->lst else '[]'::jsonb end;
    -- ander speelschema dan in de database: niets overnemen
    if jsonb_array_length(arr) > 0 and jsonb_array_length(arr) <> jsonb_array_length(p_new->lst) then continue; end if;
    flds := case lst when 'sched' then array['date', 'dateAt', 'vorm'] else array['start', 'end'] end;
    for i in 0 .. jsonb_array_length(p_new->lst) - 1 loop
      n := p_new->lst->i;
      if jsonb_typeof(n) is distinct from 'object' then continue; end if;
      while jsonb_array_length(arr) <= i loop arr := arr || '[{}]'::jsonb; end loop;
      o := arr->i;
      if jsonb_typeof(o) is distinct from 'object' then o := '{}'::jsonb; end if;
      -- speeldag starten zonder datum: de datum van vandaag mag mee
      if lst = 'sessions' and coalesce(o->>'start', '') = '' and coalesce(n->>'start', '') <> ''
         and coalesce(o->>'date', '') = '' and n ? 'date' then
        o := jsonb_set(o, '{date}', n->'date');
      end if;
      foreach k in array flds loop
        if n ? k then o := jsonb_set(o, array[k], n->k); else o := o - k; end if;
      end loop;
      arr := jsonb_set(arr, array[i::text], o);
    end loop;
    res := jsonb_set(res, array[lst], arr);
  end loop;
  return res;
end $$;
revoke all on function tc_private.captain_cfg(jsonb, jsonb) from public;

create or replace function tc_private.put_doc(p_comp text, p_code text, p_path text, p_data jsonb, p_round numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint; cur numeric; lvl int; old jsonb;
begin
  lvl := tc_private.level(p_comp, p_code);
  if lvl < 2 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  if not tc_private.valid_doc(p_path, p_data) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
  select data, tc_private.round_of(data) into old, cur from tc_private.cdocs where comp_id = p_comp and path = 'config/main';
  if p_path = 'config/main' then
    -- script 5: een config mag niet terug naar een lagere ronde
    if cur is not null and tc_private.round_of(p_data) < cur then
      return jsonb_build_object('error', 'verouderd');
    end if;
    -- script 7: een hogere ronde (nieuwe competitieronde) alleen met de beheercode
    if cur is not null and tc_private.round_of(p_data) > cur and lvl < 3 then
      return jsonb_build_object('error', 'toegang_geweigerd');
    end if;
    -- script 9: met de invoercode alleen speeldatum, speelvorm en speeldag starten/afronden
    if lvl < 3 and old is not null then
      p_data := tc_private.captain_cfg(old, p_data);
      if not tc_private.valid_doc(p_path, p_data) then return jsonb_build_object('error', 'ongeldige_gegevens'); end if;
    end if;
  elsif p_path like 'archive/%' then
    if lvl < 3 then return jsonb_build_object('error', 'toegang_geweigerd'); end if;
  elsif p_path like 'rosters/%' then
    -- script 9: spelers alleen met de beheercode
    if lvl < 3 then return jsonb_build_object('error', 'alleen_beheer'); end if;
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

notify pgrst, 'reload schema';
