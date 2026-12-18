"""Build a portable, aggregate-only report for the verified 60 Hz trial directory."""
import json
from pathlib import Path
from statistics import median
import sys

from benchmark import check
from sustained import INTERVAL, stats


def seconds(out, trial):
    path = out / (trial["host"] + "-" + str(trial["trial"]))
    trace = json.loads((path / "trace.json").read_bytes())
    memory = json.loads((path / "memory.json").read_bytes())
    bins = [[] for _ in range(60)]
    for t, phase, tree in memory["samples"]:
        if phase == "measure":
            i = min(59, max(0, int(t-memory["phases"]["measure"])))
            bins[i].append(sum(v[0] for v in tree.values()) / 2**20)
    delays = []
    for s in trace["samples"]:
        if s["dom"] is not None:
            t = max(s["dom"], s["gpu"])
            delays.extend(t + (s["i"]-i)*INTERVAL for i in range(len(delays), s["i"]+1))
    check(len(delays) == 3600 and stats(delays) == trial["allInputsMs"], "report timings changed")
    result = []
    for i in range(60):
        part = delays[i*60:(i+1)*60]
        result.append([stats(part)["p95"], round(median(bins[i]), 2), round(max(part), 2)])
    return result


def report(out):
    data = json.loads((out / "m2.json").read_bytes())
    check(data["passed"], "unverified run")
    cases = [{key: r[key] for key in ["host", "trial", "allInputsMs", "delivered", "brushMiB", "peakMiB"]}
             | {"series": seconds(out, r)} for r in data["trials"]]
    template = Path(__file__).with_name("timeline.html").read_text()
    (out / "timeline.html").write_text(template.replace("__SERIES__", json.dumps(cases, allow_nan=False)))
    print("Saved 3 paired timelines (360 one-second summaries)")


if __name__ == "__main__":
    report(Path(sys.argv[1]))
