#!/usr/bin/env bash
# Maakt een lokale testdatabase met dezelfde opzet als Supabase (zonder echte gegevens).
# Vereist PostgreSQL 15+ (initdb, pg_ctl, psql). Gebruik: bash tests/setup-db.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
D="${PGTEST_DIR:-/var/tmp/pgt}"; PORT="${PGPORT:-5499}"
BIN="$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb 2>/dev/null | tail -1 || command -v initdb)")"
# Als root draait PostgreSQL als gebruiker postgres; anders (bijv. GitHub Actions) als de huidige gebruiker.
ROOTUSER=0; [ "$(id -u)" = "0" ] && ROOTUSER=1
run(){ if [ "$ROOTUSER" = 1 ]; then su postgres -c "$1"; else bash -c "$1"; fi; }
# Vorige testserver(s) in deze map eerst stoppen; anders draaien er twee op dezelfde poort.
[ -f "$D/data/postmaster.pid" ] && { run "$BIN/pg_ctl -D $D/data -m fast -w stop" >/dev/null 2>&1 || true; }
pkill -f -- "^[^ ]*/postgres -D $D/data " 2>/dev/null || true
for i in 1 2 3 4 5 6 7 8 9 10; do pgrep -f -- "^[^ ]*/postgres -D $D/data " >/dev/null || break; sleep 0.5; done
rm -rf "$D"; mkdir -p "$D"; if [ "$ROOTUSER" = 1 ]; then chown postgres "$D"; fi
run "$BIN/initdb -U postgres -D $D/data -A trust >/dev/null && $BIN/pg_ctl -D $D/data -o '-k $D -p $PORT -c listen_addresses=' -l $D/log -w start >/dev/null"
P="psql -h $D -p $PORT -U postgres -q -v ON_ERROR_STOP=1"
$P -c "create role anon; create role authenticated;"
for f in 1_database.sql 3_meerdere_competities.sql 4_archief.sql 5_ronde_bewaken.sql 6_ronde_uitslagen.sql 7_ronde_beheercode.sql 8_reservekopie.sql 9_instellingen_beheercode.sql 10_invoer_controleren.sql 11_invoer_inhoud.sql 12_wijzigingen.sql; do $P -f "$ROOT/supabase/$f" 2>&1 | grep -v NOTICE || true; done
$P -c "select tc_private.set_admin_code('beheer-geheim');" >/dev/null
# testcompetitie 'test' met 4 teams en fictieve spelers
$P -At -c "insert into tc_private.competitions(id,edit_hash,sort) values ('test',extensions.crypt('invoer-test-1',extensions.gen_salt('bf',4)),1);" 
DOCS='{"config/main":{"name":"Testcompetitie","teams":[{"name":"Team A"},{"name":"Team B"},{"name":"Team C"},{"name":"Team D"}]}'
for t in 1 2 3 4; do DOCS="$DOCS,\"rosters/t$t\":{\"players\":[";for p in 1 2 3 4 5 6; do [ $p -gt 1 ] && DOCS="$DOCS,"; DOCS="$DOCS{\"id\":\"t${t}p$p\",\"name\":\"Speler$t$p T.\",\"hcp\":$((t+p*3))}"; done; DOCS="$DOCS]}"; done; DOCS="$DOCS}"
$P -c "insert into tc_private.cdocs(comp_id,path,data) select 'test',key,value from jsonb_each('$DOCS'::jsonb);"
echo "Testdatabase klaar: host $D, poort $PORT. Beheercode: beheer-geheim, invoercode competitie 'test': invoer-test-1"
