"""Matched macOS desktop and Chrome open-loop brush trials. Run one host at a time."""
import argparse
from array import array
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile
import time
from statistics import median
from benchmark import memory, check
from display_policy import require_display
from prepare import ROOT, digest, prepare

POINTS = ROOT / "assets/demo/Points.geojson"
INTERVAL = 1000 / 60


def save(path, data):
    path.write_text(json.dumps(data, allow_nan=False, indent=2) + "\n")


def reference(frames):
    """Reconstruct hits directly from source attributes, including f32 normalization."""
    props = [f["properties"] for f in json.loads(POINTS.read_bytes())["features"]]
    check(len(props) == 100000, "expected 100k")
    x, y = ([row[key] for row in props] for key in ("Litercy", "Crm_prs"))
    left, right, low, high = min(x), max(x), min(y), max(y)
    u = array("f", ((a-left)/(right-left)*512 for a in x))
    v = array("f", ((high-b)/(high-low)*256 for b in y))
    candidates = [(i, a) for i, (a, b) in enumerate(zip(u, v)) if a >= 64 and 48 <= b <= 192]
    expected = {}
    end = abs((frames-1) % 200 - 100)
    for k in range(101):
        slots = [i for i, a in candidates if a <= 160 + 3*k]
        h = 2166136261
        for i in slots:
            h = ((h ^ i)*16777619) & 0xffffffff
        expected[k] = (len(slots), h)
        if k == end:
            final = slots
    return [expected[abs(i % 200-100)] for i in range(frames)], final


def stats(values):
    xs = sorted(values)
    check(xs and all(math.isfinite(x) and x >= 0 for x in xs), "bad timings")
    return {key: round(xs[math.ceil(p*len(xs))-1], 3) for key, p in
            (("p50", .5), ("p95", .95), ("p99", .99), ("max", 1))}


def analyze(report, expected, final, strict):
    n = len(expected)
    check(report["frames"] == n and report["rows"] == 100000, "wrong workload")
    check(report["plot"] == [512, 256] and report["dpr"] == 2, "plot or DPR mismatch")
    check(not strict or report["visible"] is True, "not visible")
    check(report["final"] == final, "wrong final mask")
    samples = report["samples"]
    gpu, both, latest, lag = [], [], [], []
    prev, joined = -1, -1
    for s in samples:
        i = s["i"]
        check(type(i) is int and prev < i < n, f"duplicate, stale or invalid index {i}")
        check((s["count"], s["hash"]) == expected[i], f"selection mismatch at {i}")
        check(s["gpu"] >= s["start"] >= 0, f"bad GPU latency {i}")
        lag.append(s["start"])
        gpu.append(s["gpu"])
        prev = i
        if s["dom"] is None:
            continue
        check(s["dom"] >= s["start"], f"bad DOM latency {i}")
        t = max(s["gpu"], s["dom"])
        both.append(t)
        # A skipped input is covered only by the next jointly observed update.
        # Charge the entire wait to the superseded inputs as well.
        latest.extend(t + (i-j)*INTERVAL for j in range(joined+1, i+1))
        joined = i
    check(joined == n-1 and len(latest) == n, "no final GPU + DOM acknowledgement")
    return dict(delivered=len(both), gpuSamples=len(gpu), inputs=n, skipped=n-len(both),
                mergedPct=round((n-len(both))*100/n, 3), maxPending=report["maxPending"],
                startMs=stats(lag), gpuMs=stats(gpu), linkedMs=stats(both),
                allInputsMs=stats(latest), finalMs=round(both[-1], 3), finalCount=len(final))


def roles(pids, root):
    output = subprocess.check_output(["ps", "-p", ",".join(map(str, pids)), "-o", "pid=,command="], text=True)
    roles = {}
    for line in output.splitlines():
        pid, command = line.split(None, 1)
        kind = "browser" if int(pid) == root else "other"
        if "geoda-winit" in command:
            kind = "native"
        elif "--type=" in command:
            kind = command.split("--type=")[1].split()[0]
        roles[int(pid)] = kind
    return roles


def profile(folder, host, frames, diagnostic):
    if os.environ.get("GEODA_MULTI") == "1":
        require_display()
    output = folder / "trace.json"
    cmd = ([ROOT / "GeoDa Next.command", "--sustained"] if host == "desktop" else
           ["node", "tests/integration/chrome.mts", output, "--sustained"])
    env = dict(os.environ, GEODA_OUTPUT=str(output), GEODA_TRIAL=str(folder),
               GEODA_FRAMES=str(frames), GEODA_OCCLUDED=str(int(diagnostic)))
    samples, phases, names = [], {}, {}
    phase, pid = "startup", None
    checkpoints = {}
    if os.environ.get("GEODA_MULTI") == "1":
        from window_ids import on_screen
    start = time.monotonic()
    log = folder / "log"
    with log.open("wb") as out, log.open("rb") as track:
        p = subprocess.Popen(cmd, env=env, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
        try:
            while p.poll() is None:
                elapsed = time.monotonic()-start
                if elapsed > frames/60 + 60:
                    raise TimeoutError(log)
                for line in track:
                    if line.startswith(b"ROOTPID "):
                        pid = int(line.split()[1])
                    if line.startswith(b"PHASE "):
                        phase = line.split()[1].decode()
                        phases[phase] = elapsed
                usage = memory(pid) if pid else {}
                if usage and os.environ.get("GEODA_MULTI") == "1" and phase in ("ready", "measure", "pause") and phase not in checkpoints:
                    checkpoints[phase] = on_screen(usage)
                if usage:
                    samples.append((elapsed, phase, usage))
                    if phase in ("ready", "measure") and not usage.keys() <= names.keys():
                        names.update(roles(usage, pid))
                time.sleep(.05)
        finally:
            if p.poll() is None:
                p.terminate()
                p.wait(timeout=5)
            save(folder / "memory.json", dict(samples=samples, roles=names, phases=phases, windows=checkpoints))
    check(p.returncode == 0 and output.exists(), str(log))
    result = memory_summary(host, frames, samples, phases, names)
    if os.environ.get("GEODA_MULTI") == "1":
        check(len(checkpoints)==3 and checkpoints["ready"] == checkpoints["measure"] == checkpoints["pause"], f"windows changed: {checkpoints}")
        windows = checkpoints["measure"]
        ids = [i for group in windows.values() for i in group]
        check(len(set(ids)) == len(ids) == (24 if host=="web" else 25) and min(ids)>0, f"missing windows: {windows}")
        if host == "desktop":
            native = next(p for p in windows if names[p] == "native")
            check(windows[native] == sorted(json.loads(output.read_bytes())["windowIds"]), "winit window mismatch")
        result.update(osWindows=sorted(ids))
    return result


def memory_summary(host, frames, samples, phases, names):
    # Whole phases are identified by the label captured at sample time.
    # A relative time window applies only to the pause measurement.
    check({"ready", "measure", "pause"} <= phases.keys(), f"missing phases {phases}")
    duration = phases["pause"] - phases["measure"]
    check(abs(duration-frames/60) < .35, f"expected 60 Hz, measured {duration:.2f} s")
    def footprint(stage, after=-math.inf, until=math.inf):
        return [sum(v[0] for v in usage.values()) / 2**20 for t, label, usage in samples
                if label == stage and after <= t-phases[stage] <= until]
    initial = footprint("ready")[-8:]
    active = footprint("measure")
    idle = footprint("pause", 2.5, 3)
    check(len(initial) == 8 and len(active) >= frames/4 and len(idle) >= 5, "partial sampling")
    required = {"renderer", "browser", "gpu-process"}
    if host == "desktop":
        required.add("native")
    for _, label, usage in samples:
        if label == "measure":
            check(required <= {names[k] for k in usage if k in names}, "missing process in tree")
    active_tree = [s for _, phase, s in samples if phase == "measure"]
    result = dict(duration=round(duration, 3), roles=sorted(set(names.values())),
                  maxProcesses=max(map(len, active_tree)), memorySamples=len(active),
                  initialMiB=round(median(initial), 2), brushMiB=round(median(active), 2),
                  peakMiB=round(max(active), 2), pausedMiB=round(median(idle), 2))
    if host == "web":
        blank = footprint("blank")[-8:]
        check(len(blank) == 8, "missing blank page")
        result.update(blankMiB=round(median(blank), 2), incrementalMiB=round(median(active)-median(blank), 2))
    return result


def preserve_startup(folder):
    # A valid measurement is never replaced on resume. Missing logs or
    # evidence of even a partial timed interval must abort this recovery.
    phases = json.loads((folder / "memory.json").read_bytes())["phases"]
    log = (folder / "log").read_bytes()
    check("load" in phases and "measure" not in phases and b"PHASE measure" not in log
          and not (folder / "trace.json").exists(), "cannot replace a measured trial")
    folder.rename(folder.with_name(folder.name + "-startup-" + str(time.time_ns())))


def run(out, hosts, frames, pairs, diagnostic, resume=False):
    prepare()
    out.mkdir(parents=True, exist_ok=True)
    expected, final = reference(frames)
    plan = dict(pointsSha256=digest(POINTS), masks=expected, final=final)
    results = []
    if resume:
        from m8_gate import ALTERNATING, trials
        check(not diagnostic and hosts == ["desktop", "web"] and frames == 3600 and pairs == 3
              and os.environ.get("GEODA_HETERO") == os.environ.get("GEODA_MULTI") == "1",
              "resume requires full heterogeneous comparison")
        check(json.loads((out/"expected.json").read_bytes()) == json.loads(json.dumps(plan)), "changed inputs")
        results = json.loads((out/"sustained.json").read_bytes())
        check(0 < len(results) < len(ALTERNATING), "no interrupted trial")
        trials(out, ALTERNATING[:len(results)])
    else:
        check(not (out/"sustained.json").exists(), "choose a new trial directory")
        save(out/"expected.json", plan)
    completed = iter(results[:])
    for trial in range(pairs):
        comparison = None
        for host in (hosts if trial % 2 == 0 else hosts[::-1]):
            folder = out / f"{host}-{trial+1}"
            previous = next(completed, None)
            if previous is not None:
                check((previous["host"], previous["trial"]) == (host, trial+1), "wrong trial order")
                comparison = (previous["bins"], previous["statistics"])
                continue
            if resume and folder.exists():
                preserve_startup(folder)
            folder.mkdir()
            print(folder, flush=True)
            m = profile(folder, host, frames, diagnostic)
            trace = json.loads((folder/"trace.json").read_bytes())
            r = analyze(trace, expected, final, not diagnostic)
            if host == "web":
                check(trace["worker"]["dedicated"] and trace["worker"]["wasm"]
                      and trace["worker"]["restarts"] == 0, "Worker missing or restarted")
                check(trace["panelSizes"] == [[584, 328]] * 4, "unexpected panel dimensions")
            if os.environ.get("GEODA_MULTI") == "1":
                expected_surfaces = [[["Map","Scatter","Histogram"][i%3], *([1168,656] if i==1 else [570,398])] for i in range(23)]
                check(trace["surfaces"] == expected_surfaces, "missing or mismatched drawing surfaces")
                r.update(surfaces=trace["surfaces"])
            check(sum(trace["bins"]) == len(final), "bad histogram")
            state = (trace["bins"], trace["statistics"])
            check(comparison is None or comparison == state, "different final histogram or regression")
            comparison = state
            r.update(bins=trace["bins"], statistics=trace["statistics"])
            r.update(host=host, trial=trial+1, **m)
            for key in ("browser", "adapter", "architecture", "canvas", "worker", "plot", "visible", "dpr"):
                if key in trace:
                    r[key] = trace[key]
            print(json.dumps(r), flush=True)
            results.append(r)
            save(out / "sustained.json", results)
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", choices=["web", "desktop"])
    parser.add_argument("--frames", type=int, default=3600)
    parser.add_argument("--pairs", type=int, default=1)
    parser.add_argument("--occluded", action="store_true")
    parser.add_argument("--resume", action="store_true",
                        help="validate the existing heterogeneous prefix and resume before measurement")
    args = parser.parse_args()
    if os.environ.get("GEODA_MULTI") == "1":
        require_display()
    check(60 <= args.frames <= 3600 and 1 <= args.pairs <= 10, "invalid workload")
    (ROOT/"runs").mkdir(exist_ok=True)
    target = os.environ.get("GEODA_RESULTS") or tempfile.mkdtemp(prefix="continuous-", dir=ROOT/"runs")
    run(Path(target).resolve(), [args.host] if args.host else ["desktop", "web"],
        args.frames, args.pairs, args.occluded, args.resume)
