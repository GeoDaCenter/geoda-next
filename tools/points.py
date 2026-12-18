"""Generate deterministic, synthetic French-region points for a linked-view load test."""
import random
import sys

rng = random.Random(243)
with open(sys.argv[1], 'w') as out:
    out.write('{"type":"FeatureCollection","name":"Points","features":[')
    for i in range(100000):
        x, y = rng.random(), rng.random()
        lon, lat = x * 10 - 3, y * 6 + 43
        a = 0.6 * x + 0.4 * rng.random()
        b = 0.45 * a + 0.55 * rng.random()
        if i:
            out.write(',\n')
        out.write('{"type":"Feature","properties":{"Litercy":%.6f,"Crm_prs":%.6f},'
                  '"geometry":{"type":"Point","coordinates":[%.6f,%.6f]}}' % (a,b,lon,lat))
    out.write(']}\n')
