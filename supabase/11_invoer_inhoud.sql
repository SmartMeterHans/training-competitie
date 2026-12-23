-- ============================================================================
-- 11. Inhoud van elk document controleren (regel Hans 23-12-2026: alleen toelaten wat mag, nooit scripts)
--
-- Script 10 controleert de velden die een captain in de instellingen mag wijzigen. Dit script controleert
-- de inhoud van élk document dat via tc_put of tc_import binnenkomt, van wie dan ook (ook de beheercode):
--   * elke tekst: geen HTML of scripts (<b, </, <!, javascript:), geen formule aan het begin (= @, of + of -
--     met een letter), geen onzichtbare stuurtekens, hooguit 4000 tekens;
--   * elke naam (sleutel): begint met een letter of cijfer, alleen letters, cijfers, _ en -, hooguit 40 tekens;
--   * hooguit 8 lagen diep en 500 items per lijst;
--   * results/m{n}d{k}: alleen l en r, elk leeg of een heel getal van 0 tot en met 9 (gewonnen holes);
--   * results/m{n}sd: alleen w, leeg, l of r (sudden death);
--   * lineups/t{t}r{s}: alleen assign, met per speler A, B, C of X;
--   * config/main: naam tekst van hooguit 80 tekens, teamnamen tekst van hooguit 40;
--   * rosters/t{t}: per speler een id (letters, cijfers, _ en -), naam tekst van hooguit 40, handicap leeg of -10 tot en met 54.
-- Een document dat niet klopt, wordt geweigerd met de bestaande fout ongeldige_gegevens (via valid_doc).
-- Wat het mag, staat ook in invoer.json (QA-invoertest, tests/invoer-adapter.js).
--
-- Volgorde: na 10. Idempotent. Wordt script 3 of 4 opnieuw uitgevoerd (die zetten valid_doc terug), voer dan
-- daarna ook dit script opnieuw uit.
-- ============================================================================

create or replace function tc_private.tekst_ok(p text)
returns boolean language sql immutable set search_path = '' as $$
  select length(p) <= 4000
     and p !~* '<[a-z!/?]'
     and p !~* '(java|vb)script[[:space:]]*:|data[[:space:]]*:[[:space:]]*text/html'
     -- ook met spaties, tabs of regeleinden ervoor is = @ + - een formule
     and regexp_replace(p, '^[[:space:][:cntrl:]]+', '') !~ '^[=@]'
     and regexp_replace(p, '^[[:space:][:cntrl:]]+', '') !~ '^[+-][A-Za-z(]'
     -- browsers negeren tabs en regeleinden in een adres: java<tab>script: is ook een script
     and regexp_replace(p, '[[:space:][:cntrl:]]+', '', 'g') !~* '(java|vb)script:|data:text/html'
     -- + of - met een cijfer mag, maar niet met rekentekens erachter (-1+1+cmd|...)
     and not (regexp_replace(p, '^[[:space:][:cntrl:]]+', '') ~ '^[+-]'
              and substr(regexp_replace(p, '^[[:space:][:cntrl:]]+', ''), 2) ~ '[+*/^&|!=]')
     and p !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]';
$$;
revoke all on function tc_private.tekst_ok(text) from public;

create or replace function tc_private.json_ok(p jsonb, p_diepte int default 0)
returns boolean language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  if p_diepte > 8 then return false; end if;
  case jsonb_typeof(p)
    when 'string' then return tc_private.tekst_ok(p #>> '{}');
    when 'array' then
      if jsonb_array_length(p) > 500 then return false; end if;
      for v in select value from jsonb_array_elements(p) loop
        if not tc_private.json_ok(v, p_diepte + 1) then return false; end if;
      end loop;
    when 'object' then
      for k, v in select key, value from jsonb_each(p) loop
        if k !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$' or not tc_private.json_ok(v, p_diepte + 1) then return false; end if;
      end loop;
    else null;  -- getal, true/false, null
  end case;
  return true;
end $$;
revoke all on function tc_private.json_ok(jsonb, int) from public;

-- Uitslag van één duo: alleen l en r, leeg of 0..9
create or replace function tc_private.holes_ok(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p) = 'null'
      or (jsonb_typeof(p) = 'number' and (p #>> '{}')::numeric between 0 and 9 and (p #>> '{}')::numeric = trunc((p #>> '{}')::numeric));
$$;
revoke all on function tc_private.holes_ok(jsonb) from public;

create or replace function tc_private.inhoud_ok(p_path text, p_data jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select tc_private.json_ok(p_data)
     and case
       when p_path ~ '^results/m[0-9]+d[1-3]$' then
         not exists (select 1 from jsonb_object_keys(p_data) k where k not in ('l', 'r'))
         and (not p_data ? 'l' or tc_private.holes_ok(p_data->'l'))
         and (not p_data ? 'r' or tc_private.holes_ok(p_data->'r'))
       when p_path ~ '^results/m[0-9]+sd$' then
         not exists (select 1 from jsonb_object_keys(p_data) k where k <> 'w')
         and (not p_data ? 'w' or (jsonb_typeof(p_data->'w') = 'string' and p_data->>'w' in ('', 'L', 'R')))
       when p_path ~ '^lineups/' then
         not exists (select 1 from jsonb_object_keys(p_data) k where k <> 'assign')
         and (not p_data ? 'assign' or (jsonb_typeof(p_data->'assign') = 'object'
           and not exists (select 1 from jsonb_each(p_data->'assign') e
                           where jsonb_typeof(e.value) <> 'string' or e.value #>> '{}' not in ('A', 'B', 'C', 'X'))))
       when p_path = 'config/main' then
         (not p_data ? 'name' or (jsonb_typeof(p_data->'name') = 'string' and length(p_data->>'name') <= 80))
         and (jsonb_typeof(p_data->'teams') is distinct from 'array' or not exists (
           select 1 from jsonb_array_elements(p_data->'teams') t
           where t ? 'name' and (jsonb_typeof(t->'name') <> 'string' or length(t->>'name') > 40)))
       when p_path ~ '^rosters/' then
         jsonb_typeof(p_data->'players') is distinct from 'array' or not exists (
           select 1 from jsonb_array_elements(p_data->'players') s
           where (s ? 'name' and (jsonb_typeof(s->'name') <> 'string' or length(s->>'name') > 40))
              or coalesce(s->>'id', '') !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$'
              or not (jsonb_typeof(s->'hcp') in ('null') or s->'hcp' is null or s->'hcp' = '""'::jsonb
                      or (jsonb_typeof(s->'hcp') = 'number' and (s->>'hcp')::numeric between -10 and 54)))
       else true
     end;
$$;
revoke all on function tc_private.inhoud_ok(text, jsonb) from public;

-- valid_doc (scripts 3 en 4) plus de inhoud
create or replace function tc_private.valid_doc(p_path text, p_data jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select p_path ~ '^(config/main|rosters/t([1-9]|10)|lineups/t([1-9]|10)r([1-9]|1[0-2])|results/m([1-9]|[1-5][0-9]|60)(d[1-3]|sd)|archive/r([1-9]|[1-9][0-9]))$'
     and jsonb_typeof(p_data) = 'object'
     and octet_length(p_data::text) <= 65536
     and tc_private.inhoud_ok(p_path, p_data);
$$;
revoke all on function tc_private.valid_doc(text, jsonb) from public;

notify pgrst, 'reload schema';

-- Controle na het uitvoeren: bestaande documenten die niet aan de nieuwe regels voldoen.
-- Die blijven staan, maar een captain kan de config dan niet meer opslaan en een nieuwe ronde lukt niet: eerst aanpassen.
do $chk$
declare n int; lijst text;
begin
  select count(*), string_agg(comp_id || ':' || path, ', ') into n, lijst
    from (select comp_id, path from tc_private.cdocs where not tc_private.valid_doc(path, data) limit 20) x;
  if n > 0 then raise warning 'Script 11: % bestaande document(en) voldoen niet aan de nieuwe regels: %', n, lijst;
  else raise notice 'Script 11: alle bestaande documenten voldoen aan de nieuwe regels.'; end if;
end $chk$;
