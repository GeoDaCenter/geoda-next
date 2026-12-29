"""Run each lesson's arithmetic and negative controls without opening windows.

Only UI inputs come from the recorded run. Fail on a missing numeric output,
a renamed or missing chapter gate, or an altered archived screenshot/host file.
Never write a synthetic bookNN.json or replace a recorded UI run.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import importlib
import json
import sys
import re
from benchmark import check
from book_replay import RECORDED_UI
from prepare import ROOT,digest

RESULTS=ROOT/'docs/next/results'

def ui(name):
    return name.startswith(('native-','web-')) or name=='association18'

def batches():
    ids=sorted(int(p.name[4:]) for p in RESULTS.iterdir() if re.fullmatch('book[0-9]+',p.name))
    scripts=sorted(int(p.stem[4:-5]) for p in (ROOT/'tools').glob('book[0-9]*_gate.py') if re.fullmatch(r'book[0-9]+_gate',p.stem))
    registered=json.loads((ROOT/'tests/lessons/batches.json').read_bytes())
    check(ids and ids==registered==[n for n in scripts if n>=17],
          'Expected an archive and gate for every registered lesson')
    return ids

def check_batch(fresh,n):
    stem=f'book{n}'
    old=RESULTS/stem
    gate=importlib.import_module(stem+'_gate')
    reference=json.loads((old/(stem+'.json')).read_bytes())
    extra=set(getattr(gate,'FILES',[]))
    check(reference['passed'] and set(gate.NAMES)|extra==set(reference['evidence']) and
          set(gate.IMAGES)==set(reference['screenshots']),stem+' evidence mismatch')
    numeric=set()
    with TemporaryDirectory(prefix=stem+'-') as workspace:
        stage=Path(workspace)
        for key in gate.NAMES:
            host=ui(key)
            path=(old if host else fresh)/(key+'.json')
            check(path.is_file(),f'Missing {"recorded UI" if host else "fresh calculation"} {path}')
            if host:
                check(digest(path)==reference['evidence'][key],'changed UI input '+str(path))
            else:
                numeric.add(key)
            (stage/path.name).symlink_to(path.resolve())
        for key in extra:
            path=fresh/key
            check(path.is_file(),'Missing fresh '+str(path))
            (stage/key).symlink_to(path.resolve())
            numeric.add(key)
        for key in gate.IMAGES:
            path=old/(key+'.png')
            check(digest(path)==reference['screenshots'][key],'changed screenshot '+str(path))
            (stage/path.name).symlink_to(path.resolve())
        report=gate.verify(stage, replay=True) if n in RECORDED_UI else gate.verify(stage)
        check(report['passed'] and report['negativeControls']==reference['negativeControls'],stem+' negative controls')
        check({k:v['sections'] for k,v in report['checks'].items()}==
              {k:v['sections'] for k,v in reference['checks'].items()},stem+' section IDs')
    return dict(fresh=sorted(numeric),recordedUI=sorted(k for k in gate.NAMES if ui(k)),negativeControls=report['negativeControls'])

def verify(fresh):
    # More chapters may be added during a long run. Check exactly the set
    # captured at launch, rejecting renumbering and any lost gate.
    planned=fresh/'planned-lessons.json'
    ids=batches()
    if planned.is_file():
        start=json.loads(planned.read_bytes())
        check(start and start==[n for n in ids if n in start],'Changed lesson plan')
        ids=start
    runs={n:check_batch(fresh,n) for n in ids}
    names=set().union(*(v['fresh'] for v in runs.values()))
    summary=dict(freshFiles=len(names),negativeControls=sum(v['negativeControls'] for v in runs.values()),batches=len(runs))
    print('PASS fresh computations with recorded UI only',summary)
    return dict(passed=True,scope='fresh computations with archived UI inputs',summary=summary,runs=runs)

if __name__=='__main__':
    path=Path(sys.argv[1]).resolve(strict=True)
    if sys.argv[2:]==['--plan']:
        with (path/'planned-lessons.json').open('x') as f:
            json.dump(batches(),f)
        sys.exit(0)
    output=verify(path)
    (path/'computed-lessons.json').write_text(json.dumps(output,indent=2)+'\n')
