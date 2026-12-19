"""Send independently computed region selections to the original C++ observers."""
import json
from hashlib import sha256
import highlight


def generate():
    data=highlight.ROOT/'assets/demo/Chicago.geojson'
    keys=[r['id'] for r in json.loads(data.read_bytes())['features']]
    streams=[]
    refs={}
    menu=highlight.original('rc/menus.xrc')
    for name in ['azp','maxp']:
        path=highlight.HERE/(name+'12-legacy.json')
        refs[path.name]=sha256(path.read_bytes()).hexdigest()
        for c in json.loads(path.read_bytes())['cases']:
            labels=c['values']
            streams.append((keys,[[i for i,a in enumerate(labels) if a==1],[0],[2],
                                  [i for i,a in enumerate(labels) if a==max(labels)]]))
    files,events=highlight.replay(streams)
    return dict(revision=highlight.REV,observers=3,events=events,files=files,references=refs,
                menuSHA256=sha256(menu).hexdigest(),fixture=sha256(data.read_bytes()).hexdigest())


if __name__=='__main__':
    print(json.dumps(generate(),separators=(',',':')))
