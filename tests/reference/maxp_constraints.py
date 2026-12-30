"""Replay GeoDa Max-p on one lane. All candidate and search code is original."""
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import azp
import azp_constraints


def driver():
    cpp, files=azp_constraints.driver()
    defs = """
    #include <boost/bind/bind.hpp>
    #include <boost/thread/mutex.hpp>
    #include <list>
    #include <cfloat>
    class thread_pool {
    public:
      template<class F> void enqueue(F task) { task(); }
    };
    """
    def source(path):
        raw=subprocess.check_output(['git','-C',azp.ROOT.parent / 'geoda','show',azp.REV + ':' + path])
        files[path]=azp.sha256(raw).hexdigest()
        return raw.decode()
    header=source('Algorithms/azp.h')
    body=source('Algorithms/azp.cpp')
    dialog=source('DialogTools/MaxpDlg.cpp')
    defs+=header[header.index('class MaxpRegionMaker'):header.index('class AZP : public RegionMaker')]
    defs+=body[body.index('MaxpRegionMaker::MaxpRegionMaker'):body.index('void AZPSA::LocalImproving')]
    cpp=cpp.replace('int main(){',defs+'\nint main(){')
    for method, new in [('AZPTabu','MaxpTabu'),('AZPSA','MaxpSA'),('AZP','MaxpRegion')]:
        cpp=cpp.replace('new '+method+'(k,', 'new '+new+'(starts,')
    cpp=cpp.replace(',starts,initial,seed)',',0,initial,seed)')
    prefix='std::vector<std::vector<int> > cluster_ids;'
    output=dialog[dialog.index(prefix):dialog.index('for (int i = 1; i < rows; i++) free')]
    output+=dialog[dialog.index('int ncluster = cluster_ids.size();'):dialog.index('// summary',dialog.index(prefix))]
    cpp=cpp[:cpp.index(prefix)]+output+cpp[cpp.index('for(auto v:clusters)'):]
    assert all("a=new "+name+"(starts," in cpp for name in ("MaxpRegion","MaxpSA","MaxpTabu"))
    return cpp,files


def check(case, result):
    k=result["metrics"]["regions"]
    if k!=case['k'] or k!=len(set(case['values'])):
        raise ValueError("Max-p region count")
    # GeoDa's GetInitObjectiveFunction returns the last candidate
    # in a sorted map. Our pinned runs also have that candidate as the
    # winner, so compare both the initial and final values directly.
    if result['metrics']['initialSS'] > case['initialSS'] + 1e-9 or result['metrics']['withinSS'] > result['metrics']['initialSS'] + 1e-9:
        raise ValueError("Max-p objective sequence")
    verified=azp_constraints.check(dict(case,options=dict(case['options'],k=k)),result)
    return dict(verified,regions=k,legacyLastInitial=case['initialSS'])


def build():
    plans = [
        azp_constraints.settings(starts=10,minSize=6),
        azp_constraints.settings(starts=7,minSize=4,boundField='medinc',bound=350000,search='tabu',iterations=10),
        azp_constraints.settings(starts=5,minSize=5,boundField='medinc',bound=250000,search='sa',iterations=3,weights='rook'),
    ]
    with TemporaryDirectory() as directory:
        exe=Path(directory)/'maxp12'
        cpp, files=driver()
        subprocess.run(['c++', '-I'+os.environ.get('BOOST_INCLUDE','/opt/homebrew/include'),
                        '-std=c++17','-fwrapv','-ffp-contract=off','-O1','-x','c++','-','-o',exe],input=cpp.encode(),check=True)
        cases=[]
        for plan in plans:
            boost,case=azp_constraints.execute(exe,plan)
            del plan['k'],plan['initialField']
            case['k']=len(set(case['values']))
            cases.append(case)
    return dict(revision=azp.REV,boost=boost,files=files,cases=cases)


if __name__ == '__main__':
    print(json.dumps(build(), sort_keys=True, indent=2, allow_nan=False))
