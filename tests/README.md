# Tests

De app (`index.html`) heeft geen build-stap. Deze tests draaien lokaal; er gaan geen gegevens naar Supabase.

| Bestand | Wat | Vereist |
|---|---|---|
| `unit.js` | Speelschema (rondsysteem 2–10 teams, 4-teams-schema ongewijzigd), namen verkorten, teams plakken | Node |
| `setup-db.sh` | Lokale PostgreSQL met de scripts uit `supabase/`, beheercode `beheer-geheim`, testcompetitie `test` (invoercode `invoer-test-1`, fictieve spelers) | PostgreSQL 15+ |
| `srv.js` | Nagebootste Supabase-API: voert `public.tc_*` uit als rol `anon` via `psql` | psql |
| `e2e-speeldag.js` | Chromium-test: inloggen, uitslag invoeren, speeldag starten/afronden/heropenen | Playwright + `setup-db.sh` |

```bash
node tests/unit.js
bash tests/setup-db.sh && node tests/e2e-speeldag.js
```

Omgevingsvariabelen (optioneel): `PGTEST_DIR` (standaard `/var/tmp/pgt`), `PGPORT` (5499).
Gebruik nooit echte spelersnamen of codes in tests of fixtures: de repository is openbaar.
