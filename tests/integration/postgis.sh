#!/bin/bash
# Use a new disposable cluster. Never use a developer's default server.
set -euo pipefail
tmp=$(mktemp -d "/tmp/geoda-test.XXXXXXXX")
port=49632
export PGHOST="$tmp" PGPORT="$port" PGUSER=fixture PGDATABASE=postgres
initdb --no-locale -E UTF8 -U fixture -D "$tmp/db" --auth-local=trust --auth-host=scram-sha-256 >/dev/null
pg_ctl -D "$tmp/db" -o "-k $tmp -p $port -h 127.0.0.1" -l "$tmp/log" -w start || { cat "$tmp/log"; exit 1; }
trap 'pg_ctl -D "$tmp/db" -m fast -w stop; python3 -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$tmp"' EXIT
psql -X --set=ON_ERROR_STOP=on <<'SQL'
CREATE EXTENSION postgis;
CREATE USER reader332 PASSWORD 'fixture-only-332';
CREATE TABLE public.hidden(id int, shape geometry(Point,4326));
CREATE TABLE public.zones(id int primary key, shape geometry(Polygon,4326));
CREATE TABLE public."Cities 332"(id int primary key, name text, people int, shape geometry(Point,3857));
INSERT INTO public."Cities 332" SELECT i, '城市 '||i, i*100, ST_Transform(ST_SetSRID(ST_MakePoint(-94+i,32+i),4326),3857) FROM generate_series(1,5) i;
CREATE USER writer333 PASSWORD 'fixture-only-333';
GRANT CREATE ON SCHEMA public TO writer333;
GRANT SELECT ON public."Cities 332",public.zones TO reader332;
SQL
"$@"
