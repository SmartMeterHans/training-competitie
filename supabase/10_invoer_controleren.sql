-- ============================================================================
-- 10. Invoer van captains controleren (beveiliging, 20-12-2026)
--
-- Aanleiding: beveiligingscontrole. Een captain (invoercode) kon in de speeldatum van een wedstrijd
-- willekeurige tekst opslaan, ook HTML met script. De app toonde die datum ongefilterd, waardoor
-- het script draaide op de telefoon van iedereen die de competitie opende, ook bij de beheerder
-- (de beheercode staat in de browser opgeslagen). De app is gerepareerd (fmtDate toont alleen een
-- geldige datum); dit script weigert zulke waarden ook in de database.
--
-- Captain-velden worden alleen overgenomen als de waarde klopt:
--   sched[i].date      leeg of jjjj-mm-dd
--   sched[i].dateAt    leeg of een tijdstip (ISO, zoals de app het maakt)
--   sched[i].vorm      leeg, greensome of fourball
--   sessions[i].date   leeg of jjjj-mm-dd
--   sessions[i].start  leeg of een tijdstip (ISO)
--   sessions[i].end    leeg of een tijdstip (ISO)
-- Een ongeldige waarde wordt genegeerd (de oude waarde blijft staan), zonder foutmelding.
--
-- Volgorde: na 9. Idempotent. Wordt script 9 opnieuw uitgevoerd, voer dan daarna ook dit script
-- opnieuw uit (het vervangt tc_private.captain_cfg).
-- ============================================================================

create or replace function tc_private.captain_val(p_key text, p_val jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_val) = 'string' and (
    p_val #>> '{}' = ''
    or case p_key
         when 'date'   then p_val #>> '{}' ~ '^\d{4}-\d{2}-\d{2}$'
         when 'vorm'   then p_val #>> '{}' in ('greensome', 'fourball')
         when 'dateAt' then p_val #>> '{}' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$'
         when 'start'  then p_val #>> '{}' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$'
         when 'end'    then p_val #>> '{}' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$'
         else false
       end);
$$;
revoke all on function tc_private.captain_val(text, jsonb) from public;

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
         and coalesce(o->>'date', '') = '' and n ? 'date' and tc_private.captain_val('date', n->'date') then
        o := jsonb_set(o, '{date}', n->'date');
      end if;
      foreach k in array flds loop
        if not (n ? k) then o := o - k;
        elsif tc_private.captain_val(k, n->k) then o := jsonb_set(o, array[k], n->k);
        end if;  -- ongeldige waarde: oude waarde blijft staan (script 10)
      end loop;
      arr := jsonb_set(arr, array[i::text], o);
    end loop;
    res := jsonb_set(res, array[lst], arr);
  end loop;
  return res;
end $$;
revoke all on function tc_private.captain_cfg(jsonb, jsonb) from public;

notify pgrst, 'reload schema';
