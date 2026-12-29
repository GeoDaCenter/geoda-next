"""Open tested exercises by chapter from Connect to Data Source."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit74', 'web-visit74']
IMAGES=[k+'74' for k in ['exercise', 'volumes']]

def tour(r):
    u=r['native-visit74']
    courses=read(ROOT/'apps/shared/textbook.json')
    if not r.recorded(74,'native-visit74'):
        lessons=read(ROOT/'apps/shared/textbook.en.json')['lessons']
        for row in courses:
            row[2],_,row[5]=lessons[row[2]][:3]
            row[3]=row[3].replace(' 与 ',' and ')
    for name,chapter,sample in [('db','1/2','ChicagoCCA'),('project','1/13','ChicagoCCA'),('lesson','2/3','ItalyBanks')]:
        step=u[name]
        matches=[s for s in courses if s[0]==chapter and s[1]==sample and s[2]==step['title']]
        check(len(matches)==1 and step['visible'] and step['count'] and step['chapters']==step['unique']==33,'volume navigation')
        check(matches[0][3]==step['action'] and matches[0][5]==step['answer'],'teaching path and expected values')
    check(u['layers']==dict(names=['features','Other areas'],crs='EPSG:4326',rows=44),'verified two-table package')
    check('Chicago72.gdan' in u['project']['action'] and
          u['chicago']==dict(first='35',keys=['35']) and u['banks']==dict(first='1',keys=['1']),'opening projects and data')
    check(len(features('ItalyBanks'))==261 and len(features('ChicagoCCA'))==77,'original data')
    return dict(exercises=[u[n]['title'] for n in ['db','project','lesson']],selected=[35,1])

CASES=[('1/1','1 1.1 1.2.1 1.3',tour),('2/1','1 1.1',tour)]
CHANGES=[('native-visit74',path,value,tour) for path,value in [
    (['chicago','keys'],[]),(['banks','first'],'8'),(['layers','crs'],'EPSG:32616'),
    (['db','chapters'],32),(['project','visible'],False),(['lesson','answer'],'')]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit74',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book74.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book74.json'),'changed book74 evidence')
