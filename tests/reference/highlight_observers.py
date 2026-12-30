"""Replay group, first table row and third result row in three real HighlightState observers."""
from pathlib import Path
import json
import sys
import highlight

sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools'))
import m11_gate as gate


def generate():
    traces=[]
    commands=highlight.original('rc/menus.xrc')
    assert b'<label>K Medoids</label>' in commands
    for case in gate.reference():
        keys=gate.prior.keys(case['sample'])
        if case['method']=='tsne':
            group=[i for i,p in enumerate(case['points']) if p[0]>=0]
        else:
            label=min(case['values'])
            group=[i for i,g in enumerate(case['values']) if g==label]
        traces.append((keys,[group,[0],[2]]))
    files,events=highlight.replay(traces)
    return dict(revision=highlight.REV,files=files,observers=3,events=events)


if __name__=='__main__':
    print(json.dumps(generate(),separators=(',',':')))
