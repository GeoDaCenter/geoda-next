"""Vol I §§7.5, 9.3. Linked map previews, published group statistics
and time series with the same municipal keys across changing breaks."""
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book17_gate import close
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES = ['native-visit43', 'web-visit43']
IMAGES = [key + '43' for key in ['spatial-means', 'spatial-regimes', 'car-map-breaks', 'car-map-player']]


def sixths(values):
    # All three series and elevation have exactly 570 values. GeoDa
    # interpolates between adjacent midpoint ranks at these five boundaries.
    v = sorted(values)
    check(len(v) == 570, 'incomplete series')
    return [(v[i-1]+v[i])/2 for i in range(95, 570, 95)]


def counts(values, cuts, mixed=False):
    bins = [0] * 6
    for v in values:
        bins[sum(v >= cut if i < 3 or not mixed else v > cut for i, cut in enumerate(cuts))] += 1
    return bins


def spatial(r):
    u = r['native-visit43']['spatial']
    alt = [f['properties']['ALTID'] for f in features('Oaxaca')]
    source = read(ROOT/'tests/reference/averages-chart.json')
    check(source['scipy'] and source['sha256'] == digest(ROOT/'assets/demo/Oaxaca.geojson') and
          u['elevation'] == counts(alt, sixths(alt), mixed=True) and
          len(u['figures']) == len(source['panels']) == 6, 'elevation and reference')
    # Reference keys were independently reconstructed from the published
    # map rectangles and original polygon coordinates in averages_chart.py.
    numbers = []
    for i, (got, expected) in enumerate(zip(u['figures'], source['panels'])):
        s = got['stats']
        key = expected['figure']
        check(got['figure'] == key == '7.' + str(21+i) and
              got['moving'] == (i in [1, 2, 4]) and
              got['keys'] == sorted(expected['ids']) and
              s['n'] == got['preview'] == len(got['keys']), key + ' retained brush')
        test = expected if i < 3 else expected['chow']
        check(s['df'] == (568 if i < 3 else 566) and close(s['f'], test['f']) and
              close(s['p'], test['p']), key + ' group test')
        if i < 3:
            check(len(s['means']) == 2 and all(close(x,y) for x,y in zip(s['means'], expected['means'])),
                  key + ' selected and remaining means')
            numbers.append([s['n'], *[round(v,2) for v in s['means']], round(s['p'],3)])
        else:
            check(close(s['slope'],expected['full']['slope']) and close(s['r2'],expected['full']['r2']) and
                  len(s['slopes']) == 2 and all(close(s['slopes'][j],expected[group]['slope'])
                                               for j,group in enumerate(['selected','other'])),
                  key + ' full and regimes regressions')
            numbers.append([s['n'], *[round(v,3) for v in s['slopes']], round(s['p'],4)])
    check(numbers == [[213,75.42,78.46,.052], [215,73.69,79.53,0], [87,79.01,77.02,.348],
                      [93,-.217,-.303,.0012], [77,-.390,-.266,.3871], [33,.056,-.307,.0071]],
          'Figures 7.21–7.26')
    return dict(previews=6, retainedMoves=3, panels=numbers)


def cars(r):
    u = r['native-visit43']['cars']
    rows = {str(f['id']):f['properties'] for f in features('Oaxaca')}
    fields = ['p_CAR00','p_CAR10','p_CAR20']
    labels = ['2000','2010','2020']
    upper = sorted(k for k, row in rows.items() if row[fields[0]] >= 33)
    check(len(rows) == 570 and len(upper) == 5 and u['keys'] == upper and
          u['groups'] == dict(groups=['p_CAR'],labels=labels) and u['reverse'] == [2,1,0],
          'car ownership group and reverse playback')
    extent = u['range']
    check(close(extent['first'], max(row[fields[0]] for row in rows.values())) and
          close(extent['pooled'], max(row[f] for row in rows.values() for f in fields)) and
          extent['limits'] == [0,66] and 'minimum below the maximum' in extent['invalid'],
          'equal interval bounds')
    fixed = [11,22,33,44,55]
    check(len(u['quantile']) == len(u['fixed']) == 3, 'missing time periods')
    totals = []
    for f, quantile, custom in zip(fields, u['quantile'], u['fixed']):
        y = [row[f] for row in rows.values()]
        cuts = sixths(y)
        check(quantile['field'] == f and len(quantile['breaks']) == 5 and
              all(close(a,b) for a,b in zip(quantile['breaks'],cuts)) and
              quantile['counts'] == counts(y,cuts,mixed=True) and quantile['selected'] == [0]*6,
              f + ' relative scale')
        chosen = counts([rows[key][f] for key in upper],fixed)
        check(custom == dict(field=f,breaks=fixed,counts=counts(y,fixed),selected=chosen),
              f + ' absolute scale and selected IDs')
        totals.append(sum(custom['counts'][3:]))
    check(totals == [5,48,84], 'Figures 9.10–9.12')
    return dict(periods=labels, cuts=fixed, atLeast33=totals, linked=upper)


CASES = [('1/7','7.5 7.5.1 7.5.1.2 7.5.2 7.5.2.2',spatial),
         ('1/9','9.3 9.3.3',cars)]
CHANGES = [
    ('native-visit43',['spatial','figures',0,'preview'],214,spatial),
    ('native-visit43',['spatial','figures',1,'moving'],False,spatial),
    ('native-visit43',['spatial','figures',2,'stats','means',1],79.01,spatial),
    ('native-visit43',['spatial','figures',3,'keys',0],'00000',spatial),
    ('native-visit43',['spatial','figures',4,'stats','slopes',0],-.266,spatial),
    ('native-visit43',['spatial','figures',5,'stats','p'],.07,spatial),
    ('native-visit43',['cars','range','pooled'],46.75467547,cars),
    ('native-visit43',['cars','reverse',1],0,cars),
    ('native-visit43',['cars','quantile',0,'breaks',2],33,cars),
    ('native-visit43',['cars','fixed',1,'selected',5],0,cars),
    ('native-visit43',['cars','fixed',2,'counts',4],0,cars),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit43',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book43.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book43.json'),'changed book43 evidence')
