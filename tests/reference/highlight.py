"""Freeze menu paths and actual GeoDa selection notifications for the Chicago trials."""
from hashlib import sha256
import json
from pathlib import Path
import shlex
import subprocess
import tempfile
from xml.etree import ElementTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
REV = '4052f761b8c694d9a40d3902f6bed6c926881c95'
DRIVER = """
#include <iostream>
#include <algorithm>
#include "HighlightState.h"
#include "HighlightStateObserver.h"
struct View : HighlightStateObserver {
    int notified = 0;
    std::vector<bool> seen;
    void update(HLStateInt* s) override {
        seen = s->GetHighlight();
        ++notified;
    }
};
int main(){
    int n;
    std::cin >> n;
    HighlightState state;
    state.SetSize(n);
    View table, map, plot;
    for(View* v : {&table,&map,&plot})state.registerObserver(v);
    int count, step = 0;
    while(std::cin >> count){
        auto& flags = state.GetHighlight();
        std::fill(flags.begin(), flags.end(), false);
        for(int j=0; j<count; ++j){
            int slot;
            if(!(std::cin >> slot) || slot < 0 || slot >= n)return 1;
            flags[slot] = true;
        }
        state.SetEventType(HLStateInt::delta);
        state.notifyObservers();
        ++step;
        if(state.GetTotalHighlighted()!=count)return 2;
        for(View* v : {&table,&map,&plot}){
            if(v->notified!=step || v->seen!=flags)return 3;
        }
        for(int i=0;i<n;i++)if(table.seen[i])std::cout<<i<<" ";
        std::cout<<std::endl;
    }
    for(View* v : {&table,&map,&plot})state.removeObserver(v);
}
"""


def original(name):
    return subprocess.check_output(['git','-C',ROOT.parent/'geoda','show',REV+':'+name])


def paths(parent, prefix):
    for el in parent.findall('object'):
        name = el.findtext('label','').replace('&','').strip()
        if el.get('class') == 'wxMenu':
            yield from paths(el, prefix+[name])
        for kind in ('tsne','spectral','azp'):
            if el.get('name') == 'ID_TOOLS_DATA_'+kind.upper():
                yield kind, prefix+[name]


def generate():
    menu = original('rc/menus.xrc')
    commands = dict(paths(ElementTree.fromstring(menu).find('.//object[@class="wxMenuBar"]'),[]))
    fixture = (ROOT/'assets/demo/Chicago.geojson').read_bytes()
    keys = [f['id'] for f in json.loads(fixture)['features']]
    events = []
    for kind in ('tsne','spectral','azp'):
        ref = json.loads((HERE/(kind+'-legacy.json')).read_bytes())
        for c in ref['cases']:
            group = ([i for i,p in enumerate(c['points']) if p[0]>=0] if kind=='tsne'
                     else [i for i,v in enumerate(c['values']) if v==1])
            # Both origins replace the active set. The third action is a common row probe.
            events.extend([group,[0],[2]])
    files, streams = replay([(keys,events)])
    seen, = streams
    return dict(revision=REV,fixture=sha256(fixture).hexdigest(),files=files,
                menuSHA256=sha256(menu).hexdigest(),menu=commands,observers=3,events=seen)


def replay(traces):
    streams=[]
    files = {}
    with tempfile.TemporaryDirectory() as folder:
        for name in ['HighlightState.cpp','HighlightState.h','HighlightStateObserver.h',
                     'HLStateInt.h','logger.h','logger.cpp','nullstream.h']:
            source = original(name)
            files[name] = sha256(source).hexdigest()
            Path(folder,name).write_bytes(source)
        Path(folder,'run.cpp').write_text(DRIVER)
        def flags(*args):
            return shlex.split(subprocess.check_output(['wx-config',*args],text=True))
        subprocess.run(['clang++','-std=c++17',*flags('--cxxflags'),'run.cpp','logger.cpp',
                        'HighlightState.cpp',*flags('--libs','base'),'-o','verify'],cwd=folder,check=True)
        for keys,events in traces:
            values = [len(keys)] + [i for row in events for i in [len(row),*row]]
            result = subprocess.check_output(['./verify'],cwd=folder,input=' '.join(map(str,values)),text=True)
            seen = [[keys[int(v)] for v in line.split()] for line in result.splitlines()]
            if seen != [[keys[i] for i in event] for event in events]:
                raise ValueError('GeoDa highlight observer mismatch')
            streams.append(seen)
    return files,streams


if __name__ == '__main__':
    print(json.dumps(generate(), indent=2))
