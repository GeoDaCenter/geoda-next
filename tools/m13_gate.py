"""Recompute linked SQL results from GeoDa data, without either SQL engine."""
from copy import deepcopy
import json
from pathlib import Path
import sys

from benchmark import check
from prepare import ROOT, digest
from multi_gate import read
from sustained import save
import m12_gate as previous

FILES = ['m12', 'm13-start', 'native-transfer12', 'web-transfer12', 'performance',
         'arrow13', 'native-sql13', 'web-sql13', 'sql-pair']
DRIVERS = ['ESRI Shapefile', 'FlatGeobuf', 'GPKG', 'GeoJSON', 'KML']
VERSIONS = {'native': 'v1.4.4', 'web': 'v1.4.3'}


def reference():
    props = [f['properties'] for f in read(ROOT/'assets/demo/Guerry.geojson')['features']]
    graph = read(previous.REF/'guerry-legacy.json')['cases']['queen']['neighbors']
    check(len(props) == len(graph) == 85, 'Guerry reference')
    return {r['CODE_DE']: r for r in props}, {r['CODE_DE']: n for r, n in zip(props, graph)}


def table(report, links):
    rows, graph = reference()
    ids = sorted(rows)
    regions = sorted(set(r['Region'] for r in rows.values()))
    ranked = sorted(ids, key=lambda k: (-rows[k]['Litercy'], k))
    ranks = [[k, str(rows[k]['Litercy']), str(i+1)] for i, k in enumerate(ranked)]
    check(report['ranked']['rows'] == ranks and report['sorted']['rows'] == sorted(ranks)
          and report['sorted']['highlighted'] == ['55'], 'window function and stable sort')
    paris = [[k, rows[k]['Dprtmnt'], str(k == '75').lower()] for k in ['75'] + [k for k in ids if k != '75']]
    check(report['paris']['rows'] == paris, 'point within Paris')
    groups = [[r, [k for k in ids if rows[k]['Region'] == r]] for r in regions]
    check([[r, json.loads(m), int(n)] for r, m, n in report['groups']['rows']] ==
          [[r, g, len(g)] for r, g in groups], 'grouped keys')
    edges = sorted([k, v] for k, neighbors in graph.items() for v in neighbors)
    check(len(edges) == 420 and report['edges'] == edges, 'GeoDa Queen adjacency vs ST_Intersects')
    check(report['oneToMany'] == [k for k, v in edges[400:] if k == edges[400][0]], 'join highlights')
    check(all(report[n]['linked'] for n in ('ranked', 'sorted', 'groups', 'paris', 'retry'))
          and not report['badId']['linked'] and not report['unlinked']['linked']
          and report['unlinked']['rows'] == [['85']], 'only verified keys may link')
    check(report['invalid'] and report['external'] and report['canceled']
          and report['retry']['rows'] == [['01']], 'SQL errors, permissions and cancellation')
    pairs = [[k, k] for k in ids]
    check(report['layers'] == pairs and report['formats'] == {
        'regions.'+ext: pairs for ext in ('fgb', 'gpkg')}, 'project and file spatial joins')
    bins = {k: min(7, (r['Litercy']-12)*8//62) for k, r in rows.items()}
    expected = dict(ranked=['55'], map=['75'], paris=['75'], group=groups[0][1], multi=[edges[400][0]],
                    histogram=[k for k in ids if bins[k] == 2],
                    scatter='01 15 16 17 31 32 33 38 42 45 47 59 61 64 69 71 76 79 89'.split())
    check(report['reverse'] == expected['histogram'], 'reverse selection')
    for view, keys in expected.items():
        counts = [sum(bins[k] == i for k in keys) for i in range(8)]
        check(links[view] == dict(keys=keys, bins=counts), 'linked selection and histogram '+view)
    return {k: len(v) for k, v in expected.items()}


def arrow(profiles):
    for sample, count, columns, buffers in [('Guerry', 85, 28, 33), ('Points', 100000, 4, 6)]:
        item = profiles[sample]
        check(item['source'] == digest(ROOT/'assets/demo'/(sample+'.geojson')) and item['columnsIdentical']
              and item['byteIdentical'] == (item['nativeIPC'] == item['wasmIPC']), sample+' Arrow stream')
        for host in ('native', 'wasm'):
            p = item[host]
            check(p['rows'] == count and p['sharedAxes'] == 2 and p['sharedAxisBytes'] == 16*count
                  and p['columns'] == p['sharedSlices'] == columns and p['ipcEncodeUs'] > 0
                  and p['sharedBuffers'] == p['checkedBuffers'] == buffers, sample+' shared buffers '+host)
    p = profiles['Points']['native']
    check(p['iterations'] == 256 and 0 < p['sharedAxesMedianNs'] < p['copiedAxesMedianNs'], 'axis costs')


def verify(out):
    pair = read(out/'sql-pair.json')
    check(pair['passed'], 'engine pair')
    profiles = read(out/'arrow13.json')
    arrow(profiles)
    comparisons = []
    for host, version in VERSIONS.items():
        case = read(out/(host+'-sql13.json'))
        worker = case.get('worker', {})
        check(case['passed'] and (host == 'native' or (worker['dedicated'] and worker['wasm'])), host)
        report, engine = case['report'], pair[host]
        check(engine.pop('version') == [[version]] and report.pop('version') == version
              and engine.pop('transferred') == (host == 'web'), host+' engine and IPC')
        check(report['drivers'] == DRIVERS and engine['drivers'] == [[d] for d in DRIVERS], 'GDAL drivers')
        for ext in ('shp', 'geojson', 'fgb', 'gpkg', 'kml', 'projected'):
            crs = 'EPSG:3857' if ext == 'projected' else 'EPSG:4326'
            check(engine[ext] == [crs, 85, 85, -5.139026, 51.089388], 'GDAL '+ext)
        check(engine['limit'] == [True, 100000, 99999] and engine['rejected'] == 6
              and engine['kept'] == [[85]], 'engine guards and preserved table')
        counts = table(report, case['links'])
        costs = engine.pop('costs')
        for sample, rows, selected in [('Guerry', 85, 85), ('Points', 100000, 49990)]:
            p = costs[sample]
            check(engine['summary'][sample] == [rows, rows, rows, selected] and
                  p['bytes'] == profiles[sample]['native']['ipcBytes'] and p['repeats'] == 10 and
                  min(p['registerMs'], p['medianMs'], p['firstMs']) >= 0, host+' '+sample+' SQL')
        comparisons.append((engine, report, case['links']))
    check(comparisons[0] == comparisons[1], 'complete cross-host SQL results')
    for target in ['edge', 'key', 'selection', 'buffer']:
        r, links, a = deepcopy((report, case['links'], profiles))
        if target == 'edge':
            r['edges'][0][1] = '75'
        elif target == 'key':
            r['badId']['linked'] = True
        elif target == 'selection':
            links['multi']['keys'] = []
        else:
            a['Points']['wasm']['sharedBuffers'] -= 1
        try:
            table(r, links)
            arrow(a)
        except ValueError:
            continue
        raise ValueError('silent regression '+target)
    print('PASS Arrow buffers, SQL, GDAL, 420 edges, selections', counts)
    return counts


def summary(out):
    previous.require(out)
    entry = read(out/'m13-start.json')
    check(entry['passed'] and entry['m12SHA256'] == digest(out/'m12.json') and
          entry['evidence'] == {h: digest(out/(h+'-transfer12.json')) for h in VERSIONS}, 'M13 entry')
    return dict(stage='M13', passed=True, versions=VERSIONS, drivers=DRIVERS, linked=verify(out),
                edges=420, negativeControls=4, evidence={k: digest(out/(k+'.json')) for k in FILES},
                screenshots={f: digest(out/f) for f in ('sql-join.png', 'sql-paris.png')})


def finish(out):
    save(out/'m13.json', summary(out))


def require(out):
    check(summary(out) == read(out/'m13.json'), 'M13 evidence')
    print('PASS M13')


def advance(out):
    require(out)
    rows, graph = reference()
    expected = {k: sum(rows[n]['Litercy'] for n in neighbors)/len(neighbors)
                for k, neighbors in graph.items()}
    native = read(out/'native-transfer14.json')
    web = read(out/'web-transfer14.json')
    check(native['passed'] and web['passed'] and web['hits'] == 0 and len(web['results']) == 2
          and web['sql'] == native['sql'], 'packaged and offline SQL')
    for result in [native['rows'], *web['results']]:
        check(len(result) == 85 and [k for k, _ in result] == sorted(expected) and
              all(abs(float(v)-expected[k]) < 1e-10 for k, v in result), 'spatial lag at all 85 keys')
    for h in VERSIONS:
        r, = [x for x in read(out/(h+'-chapters.json'))['results'] if x['method'] == 'lagmean']
        check(r['fields'] == ['Litercy'] and [float(x) for x in r['metrics']['邻居均值']] ==
              [expected[k] for k in r['params']['keys'].split(', ')], 'classroom 1.12')
    save(out/'m14-start.json', dict(stage='M14 entry', passed=True, sample='Guerry', rows=85,
        sql=native['sql'], m13SHA256=digest(out/'m13.json'),
        evidence={n: digest(out/(n+'.json')) for n in
                  ('native-transfer14', 'web-transfer14', 'native-chapters', 'web-chapters')}))
    print('PASS M14 entry, classroom 1.12 via packaged DuckDB and offline DuckDB-Wasm')


if __name__ == '__main__':
    {'verify': verify, 'finish': finish, 'require': require, 'advance': advance}[sys.argv[2]](Path(sys.argv[1]))
