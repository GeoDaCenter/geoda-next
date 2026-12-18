"""Recompute 24-window acceptance from raw input / memory traces."""
from pathlib import Path
import json
import sys
from statistics import median
from benchmark import check
from prepare import digest
from sustained import POINTS, analyze, reference, save, memory_summary


def read(file):
    return json.loads(file.read_bytes())


def verify_windows(host, trace, row, memory):
    surfaces = [[["Map", "Scatter", "Histogram"][i % 3],
                 *([1168, 656] if i == 1 else [570, 398])] for i in range(23)]
    check(trace["surfaces"] == row["surfaces"] == surfaces, "wrong GPU surfaces")
    ids = memory["windows"]
    check(ids["ready"] == ids["measure"] == ids["pause"], "window churn")
    all_ids = sorted(i for group in ids["measure"].values() for i in group)
    check(row["osWindows"] == all_ids and min(all_ids) > 0 and
          len(all_ids) == len(set(all_ids)) == (25 if host == "desktop" else 24),
          "missing or duplicated window")
    if host == "desktop":
        native, = [ids["measure"][pid] for pid in ids["measure"] if memory["roles"][pid] == "native"]
        check(len(native) == 23 and sorted(trace["windowIds"]) == native, "missing native window")
    else:
        worker = trace["worker"]
        check(row["worker"] == worker and worker["dedicated"] and worker["wasm"] and
              not worker["restarts"] and worker["maxDepth"] <= 2, "unsafe Worker state")
        check(row["adapter"] == trace["adapter"] == "apple" and row["architecture"].startswith("metal"),
              "unexpected GPU backend")


def verify_trial(folder, row, masks, final, first):
    check(row["visible"] is True and row["dpr"] == 2 and row["plot"] == [512,256], "hidden trial")
    frames = len(masks)
    host = row["host"]
    case = folder / f'{host}-{row["trial"]}'
    trace, memory = read(case/"trace.json"), read(case/"memory.json")
    verify_windows(host, trace, row, memory)
    for key, value in analyze(trace, masks, final, True).items():
        check(row[key] == value, "incorrect mask or timing: " + key)
    names = {int(k): v for k, v in memory["roles"].items()}
    samples = [(t, label, {int(k): v for k,v in usage.items()}) for t,label,usage in memory["samples"]]
    for key, value in memory_summary(host, frames, samples, memory["phases"], names).items():
        check(row[key] == value, "incorrect memory sampling: " + key)
    for field in ("bins", "statistics"):
        check(row[field] == trace[field] == first[field], "mismatched " + field)
    check(sum(trace["bins"]) == len(final), "histogram mismatch")
    check(row["memorySamples"] >= frames/4 and 0 < row["brushMiB"] <= row["peakMiB"], "memory trace")
    check(0 < row["allInputsMs"]["p95"] <= 50 and 0 < row["gpuMs"]["p95"] <= 50 and
          row["finalMs"] <= 100, f"{case.name}: latency budget")
    return {**{k:v for k,v in row.items() if k not in ("surfaces","osWindows","bins","statistics")},
            "osWindowCount":len(row["osWindows"]),
            "traceSHA256":digest(case/"trace.json"), "memorySHA256":digest(case/"memory.json")}


def summarize(trials):
    summary = {}
    for host in ("desktop", "web"):
        side = [t for t in trials if t["host"] == host]
        summary[host] = {key:median(t["allInputsMs"][key] for t in side) for key in ("p50","p95","p99")}
        summary[host].update({key:median(t[key] for t in side) for key in ("brushMiB","pausedMiB","finalMs")})
        summary[host].update(peakMiB=max(t["peakMiB"] for t in side),
                             delivered=sum(t["delivered"] for t in side),
                             skipped=sum(t["skipped"] for t in side))
    return summary


def check_trials(folder):
    rows = read(folder/"sustained.json")
    check([(r["host"], r["trial"]) for r in rows] ==
          [("desktop",1), ("web",1), ("web",2), ("desktop",2), ("desktop",3), ("web",3)],
          "need three complete alternating pairs")
    masks, final = reference(3600)
    sha = digest(POINTS)
    check(read(folder/"expected.json")["pointsSha256"] == sha, "input changed")
    trials = []
    for row in rows:
        trials.append(verify_trial(folder, row, masks, final, rows[0]))
    summary = summarize(trials)
    result = dict(passed=True, rows=100000, sha256=sha, hz=60, seconds=60, trials=trials,
                  scope="Apple M2 Max, Metal, DPR 2. 8 maps, 8 scatters, 7 histograms and one table. Desktop toolbar excluded from window count, included in footprint.",
                  measurement="Deadline to GPU queue and DOM acknowledgment including coalesced inputs. Not display scanout. Median of three runs, maximum peak memory, summed input counts.",
                  summary=summary, surfaces=rows[0]["surfaces"], finalCount=len(final))
    save(folder/"multi.json", result)
    print("PASS 24-window tests", summary)


if __name__ == "__main__":
    check_trials(Path(sys.argv[1]))
