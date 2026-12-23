-- ============================================================================
-- 12. Wijzigingen bijhouden (wens Hans 23-12-2026)
--
-- Elke wijziging in een echte competitie (uitslag, opstelling, speeldatum, instelling, speler, archief)
-- komt met tijdstip, oude en nieuwe waarde in tc_private.changes: een los log dat na afloop weg kan.
--   * niet voor oefencompetities (config/main met oefen = true);
--   * elke opslag is een eigen regel, die daarna niet meer verandert; samenvatten gebeurt pas bij het lezen.
--     Alleen binnen één opdracht (terugzetten: eerst wissen, dan opnieuw invoegen) telt het verschil van begin naar eind;
--   * regels ouder dan 365 dagen worden opgeruimd; met de competitie verdwijnen ook haar regels;
--   * gaat het bijhouden mis, dan gaat de invoer zelf gewoon door.
-- WIE iets wijzigde is niet bekend: alle captains delen één invoercode.
--
-- Niet zichtbaar in de app en niet bereikbaar via de API. Lezen in de SQL Editor (of door Claude voor de dagmelding):
--   select at, path, old, new from tc_private.changes where comp_id = '<id>' order by id;
-- Weggooien na afloop van de competitie:
--   delete from tc_private.changes where comp_id = '<id>';
-- Helemaal uitzetten:
--   drop trigger cdocs_log on tc_private.cdocs;
-- Volgorde: na 3 (los van de andere scripts). Idempotent. De app hoeft er niet voor te veranderen.
-- ============================================================================

create table if not exists tc_private.changes (
  id       bigserial primary key,
  comp_id  text not null references tc_private.competitions(id) on delete cascade,
  at       timestamptz not null default now(),
  path     text not null,
  old      jsonb,            -- null = bestond nog niet
  new      jsonb             -- null = gewist
);
create index if not exists changes_comp_idx on tc_private.changes (comp_id, id desc);
alter table tc_private.changes enable row level security;
revoke all on tc_private.changes from public;

create or replace function tc_private.log_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c text; p text; o jsonb; n jsonb; r record;
begin
  if tg_op = 'DELETE' then c := old.comp_id; p := old.path; o := old.data;
  elsif tg_op = 'INSERT' then c := new.comp_id; p := new.path; n := new.data;
  else c := new.comp_id; p := new.path; o := old.data; n := new.data; end if;
  if o is not distinct from n then return null; end if;
  begin
    -- competitie wordt zelf verwijderd: niets bewaren
    if not exists (select 1 from tc_private.competitions where id = c) then return null; end if;
    if exists (select 1 from tc_private.cdocs where comp_id = c and path = 'config/main' and data->>'oefen' = 'true') then
      -- alleen wat deze opdracht zelf schreef; oudere regels blijven, ook als per ongeluk een oefenexport is teruggezet
      delete from tc_private.changes where comp_id = c and at = now();
      return null;
    end if;
    -- at = now(): in dezelfde transactie al geschreven (terugzetten wist eerst en voegt dan opnieuw in)
    select * into r from tc_private.changes where comp_id = c and path = p and at = now() order by id desc limit 1;
    if found then
      if r.old is not distinct from n then delete from tc_private.changes where id = r.id;
      else update tc_private.changes set new = n where id = r.id; end if;
    else
      insert into tc_private.changes (comp_id, path, old, new) values (c, p, o, n);
      delete from tc_private.changes where comp_id = c and at < now() - interval '365 days';
    end if;
  exception when others then
    raise warning 'wijziging niet bijgehouden: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function tc_private.log_change() from public;

drop trigger if exists cdocs_log on tc_private.cdocs;
create trigger cdocs_log after insert or update or delete on tc_private.cdocs
  for each row execute function tc_private.log_change();
