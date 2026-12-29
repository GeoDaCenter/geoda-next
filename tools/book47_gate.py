"""Vol I §4.4, §4.5, §4.6. Validate ranks against all 184 Ceará rows,
including ties spanning a nominal quintile cut and the Table page boundary."""
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book17_gate import close
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from sustained import save

NAMES = ['native-visit47', 'web-visit47']
IMAGES = [key + '47' for key in ['tied-class', 'tied-table', 'custom-labels', 'custom-legend']]


def categories(r):
    u = r['native-visit47']
    rows = [(str(f['id']), f['properties']) for f in features('Ceara')]
    values = sorted([(p['housing'], key) for key, p in rows], key=lambda row: row[0])
    check(len(rows) == len(dict(rows)) == 184 and rows[57][1]['housing'] == values[36][0] == .79699999
          and values[37][0] == .79799998 and values[72][0] == .82200003, 'Figure 4.4 rank neighbors')
    # The book identifies the four observations by original record number.
    first_tie = {rows[i-1][0] for i in [18,19,59,140]}
    check({key for value, key in values if value == .82300001} == first_tie
          and {values[i][1] for i in range(73,77)} == first_tie, 'Ceará first tied group')
    # GeoDa interpolates between successive mid-rank probabilities.
    cuts = []
    for i in range(1,5):
        a,b = divmod(184*i/5 - .5,1)
        cuts.append((1-b)*values[int(a)][0] + b*values[int(a)+1][0])
    h = u['housing']
    check(h['field']=='housing' and h['method']=='geoquantile' and len(h['breaks'])==4 and
          all(close(a,b) for a,b in zip(h['breaks'],cuts)) and h['counts']==[37,36,38,37,36] and
          h['ties']==[0,0,7,4,0] and h['labels'][2]=='[0.823, 0.84]', 'Figure 4.4 quantiles')
    check(u['descriptions']==['View ranks 74–111 in Table · 0.823 to 0.84',
                              '0.823 · 4 tied · ranks 74–77','0.84 · 3 tied · ranks 109–111'],
          'Legend rank inspection')
    for page, start, target, ranks in [
            ('first',0,74,[37,38,73,74,75,76,77,100]),
            ('second',100,109,[101,108,109,110,111,112,184])]:
        shown = u[page]
        sample = [[i,values[i-1][1],values[i-1][0]] for i in ranks]
        check(shown['start']==start and shown['focus']==target and shown['sample']==sample and
              shown['chosen']==[key for v,key in values[start:start+100] if cuts[1]<=v<=cuts[2]],
              'Table rank order and selected rows '+page)
    keys = sorted(key for v,key in values[73:111])
    check(u['keys']==keys and u['options']==dict(hide='true',show='false',status='38 / 184',outline='true',
          boundary='false',flags=[False,True,True],keys=keys), 'Map context menu preserves selection')
    # Manual titles are exercise inputs. The book provides the numerical
    # breakpoints and variables, not a mandatory set of prose labels.
    manual = ['Very low','Low','Medium','High','Very high']
    check(u['profile']=='Custom1' and u['labels']==dict(
        automatic=(['< 0.4','[0.4, 0.6)','[0.6, 0.8]','(0.8, 0.9]','> 0.9'] if r.recorded(47,'native-visit47')
                   else ['< 0.400','[0.400, 0.600)','[0.600, 0.800]','(0.800, 0.900]','> 0.900']),manual=manual),
        'Automatic and edited labels')
    results = {}
    for name,index,expected in [('sanitation',4,[0,75,95,12,2]), ('infra',0,[16,139,28,1,0])]:
        groups = [[] for _ in range(5)]
        for key,p in rows:
            v = p[name]
            groups[(v>=.4)+(v>=.6)+(v>.8)+(v>.9)].append(key)
        check([len(g) for g in groups]==expected and u[name]==dict(field=name,method='custom:Custom1',
              breaks=[.4,.6,.8,.9],counts=expected,labels=manual,ties=[0]*5,keys=sorted(groups[index])),
              'Reusing Custom1 on '+name)
        results[name] = expected
    return dict(quantiles=h['counts'],linkedRanks=[74,111],ties=sorted(first_tie),custom=results)


CASES = [('1/4','4.3.4 4.4.1.1 4.5.6 4.6.1.1 4.6.1.3',categories)]
CHANGES = [('native-visit47',path,bad,categories) for path,bad in [
    (['housing','ties',2],4),
    (['descriptions',1],'0.823 · 4 tied · ranks 73–76'),
    (['first','sample',3,1],'2304350'),
    (['first','chosen',3],'2304350'),
    (['second','focus'],74),
    (['second','sample',3,2],.84),
    (['keys',0],'0000000'),
    (['options','flags',1],False),
    (['options','keys',1],'0000000'),
    (['labels','automatic',2],'[0.6, 0.8)'),
    (['sanitation','breaks',2],.801),
    (['infra','labels',0],'Low'),
    (['infra','keys',0],'0000000'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit47',same)


if __name__=='__main__':
    folder = Path(sys.argv[1])
    result = verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book47.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book47.json'),'changed book47 evidence')
