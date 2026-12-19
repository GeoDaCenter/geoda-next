"""Real macOS windows. Verify against the fourth prototype's original row masks."""
from pathlib import Path
from statistics import median
import ctypes as c
import hashlib
import json
import math
import os
import subprocess
import sys
import tempfile
import time
from prepare import ROOT, prepare
from display_policy import require_display

# Low to high frame indices, one u8 per row from abcd-ketp4omk.
MASK_HASHES = {
    'scatter': '5824414d2fc7ccea0aef2c782ada507ddb30603c08b06f97a4f4bc39f461902c',
    'map': '8c45e4671624aac8516872065a962cf3b51db6caa1d1084bfbad703c3bdf6e12',
    'long': 'b3ce11fe9ff0943055f9609d0d23434a9b81f130a48e6e34a6e2508cb15989dd'
}
lib = c.CDLL('/usr/lib/libproc.dylib', use_errno=True) if sys.platform == 'darwin' else None


def memory(pid):
    """rusage_info_v0, phys_footprint and resident bytes for each live descendant."""
    if lib is None:
        raise RuntimeError("Window memory measurements require macOS")
    result = {}
    stack = [pid]
    while stack:
        p = stack.pop()
        if p in result:
            continue
        info = (c.c_uint64 * 12)()
        if lib.proc_pid_rusage(p, 0, c.byref(info)):
            continue
        result[p] = [info[9], info[8]]
        children = (c.c_int * 256)()
        n = lib.proc_listchildpids(p, children, c.sizeof(children))
        if n >= 256:
            raise RuntimeError('Unexpected child count')
        stack.extend(children[:max(0, n)])
    return result


def check(ok, what):
    if not ok:
        raise ValueError(what)


def run(out, case):
    require_display()
    target = out / case
    target.mkdir()
    cmd = [ROOT / 'GeoDa Next.command', '--benchmark']
    env = dict(os.environ, GEODA_TRIAL=str(target), GEODA_LONG_BRUSH=str(int(case=='long')),
               GEODA_SCATTER_ONLY=str(int(case!='map')))
    print(target.name,flush=True)
    start = time.monotonic()
    samples = []
    with (target/'log').open('wb') as log, (target/'log').open('rb') as track:
        p = subprocess.Popen(cmd,env=env,stdout=log,stderr=subprocess.STDOUT,stdin=subprocess.DEVNULL)
        phase = 'startup'
        while p.poll() is None:
            elapsed = time.monotonic()-start
            if elapsed > 120 or (samples and sum(v[0] for v in samples[-1][2].values()) > 12*1024**3):
                p.terminate()
                raise TimeoutError(case)
            for line in track:
                if line.startswith(b'PHASE '):
                    phase = line.split()[1].decode()
            usage = memory(p.pid)
            if usage:
                samples.append([round(elapsed,4),phase,usage])
            time.sleep(.05)
    (target/'memory.json').write_text(json.dumps(samples))
    text = (target/'log').read_text(errors='replace')
    check(p.returncode == 0 and 'FAIL' not in text and 'panicked' not in text, target/'log')
    return verify(target, case, text, samples)


def verify(target, case, text, samples):
    def records(tag):
        return [s[len(tag)+1:] for s in text.splitlines() if s.startswith(tag+' ')]
    n = 360 if case=='long' else 60
    check(records('PASS') == [f'windows=24 frames={n}'], 'incomplete run')
    check(records('WINIT_OK') == [f'{n} {n+7}'], 'missing toolbar commits')
    [header] = records('WINDOWS')
    meta = dict(s.split('=',1) for s in header.split())
    ids = [int(x) for x in meta['ids'].split(',')]
    check(len(set(ids)) == len(ids) == 24 and min(ids)>0 and meta['rows']=='100000'
          and meta['client']=='285x199' and meta['scale']=='2.0', 'window mismatch')
    frames = list(map(json.loads,records('FRAME')))
    check(len(frames)==n, 'missing frames')
    bits = (target/'masks.bin').read_bytes()
    check(hashlib.sha256(bits).hexdigest()==MASK_HASHES[case], 'selection drift')
    toolbar = json.loads((target/'toolbar.json').read_text())
    states = toolbar['states']
    check(len(states)==n+7 and all(s['rev']==i+1 and s['calls']==i for i,s in enumerate(states)),
          'Rust brush sequence mismatch')
    check(toolbar['commits']==[[s['rev'],s['selected']] for s in states], 'React mismatch')
    for i,f in enumerate(frames):
        count = bits.count(b'\x01', 100000*i, 100000*(i+1))
        source = 'map' if case=='map' and i%2==0 else 'scatter'
        check(f['t']==i and f['drawn']==24 and f['source']==source and
              count==f['selected']==states[i+7]['selected'] and math.isfinite(states[i+7]['slope'])
              and math.isfinite(f['queue']) and f['queue'] >= f['submit'] > 0, f'frame {i}')
    [roles] = records('ROLES')
    pids = dict(json.loads(roles))
    check({'Tab','GPU','Rust','Browser'} <= set(pids.values()), 'unexpected process roles')
    active = [m for _,phase,m in samples if phase=='measure']
    check(len(active)>=15 and all(pids.keys()<=m.keys() for m in active), 'incomplete memory samples')
    memory = [sum(v[0] for v in m.values()) / 2**20 for m in active]
    queue = sorted(f['queue'] for f in frames)
    result = dict(frames=n, queueP50_ms=median(queue), queueP95_ms=queue[math.ceil(.95*n)-1],
                  brush_MiB=median(memory), peak_MiB=max(memory), maskSHA256=MASK_HASHES[case])
    print(case, result, flush=True)
    return result


if __name__ == '__main__':
    require_display()
    cases = sys.argv[1:] or ['scatter','map']
    check(set(cases) <= MASK_HASHES.keys() and len(set(cases))==len(cases), 'use scatter, map or long')
    prepare()
    (ROOT/'runs').mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix='windows-',dir=ROOT/'runs'))
    print(out, flush=True)
    results = {case: run(out,case) for case in cases}
    (out/'summary.json').write_text(json.dumps(results,indent=2))
    if 'GEODA_RESULTS' in os.environ:
        (Path(os.environ['GEODA_RESULTS'])/'windows.json').write_text(json.dumps(results, indent=2))
