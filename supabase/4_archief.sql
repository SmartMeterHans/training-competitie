-- Training Competitie: archief van competitierondes toestaan (na 3_meerdere_competities.sql)
create or replace function tc_private.valid_doc(p_path text, p_data jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select p_path ~ '^(config/main|rosters/t([1-9]|10)|lineups/t([1-9]|10)r([1-9]|1[0-2])|results/m([1-9]|[1-5][0-9]|60)(d[1-3]|sd)|archive/r([1-9]|[1-9][0-9]))$'
     and jsonb_typeof(p_data) = 'object'
     and octet_length(p_data::text) <= 65536;
$$;
revoke all on function tc_private.valid_doc(text, jsonb) from public;
