"""M2 macOS/Chrome acceptance. Short/hidden/partial or failed runs cannot enter M3."""
import json
from pathlib import Path
import sys
from statistics import median
from benchmark import check, MASK_HASHES
from prepare import ROOT, digest
from sustained import POINTS, analyze, reference, save


def read(path):
    return json.loads(path.read_bytes())


def trial_gate(row):
    host = row["host"]
    limit = {"desktop": 50, "web": 33}[host]
    check(row["inputs"] == 3600 and row["visible"] is True and abs(row["duration"]-60) <= .35,
          "incomplete or hidden 60 Hz run")
    check(row["delivered"] + row["skipped"] == 3600 and row["delivered"] > 0, "missing input accounting")
    check(row["memorySamples"] >= 900 and 0 < row["brushMiB"] <= row["peakMiB"], "missing memory")
    check(0 < row["allInputsMs"]["p95"] <= limit and 0 < row["gpuMs"]["p95"] <= limit, host + " latency budget")
    check(row["finalMs"] <= 100, "slow release")
    if host == "web":
        w = row["worker"]
        check(w["wasm"] and w["dedicated"] and w["restarts"] == 0 and w["maxDepth"] <= 2,
              "Worker missing, restarted or queue not bounded")
        check(row["blankMiB"] > 0 and row["incrementalMiB"] > 0, "missing Chrome baseline")


def gate(out):
    verified, desk, web = (read(out / (s + ".json")) for s in ("verified", "desktop", "web"))
    check("device recovery" in desk and desk["device recovery"]["keys"] == ["75"], "missing recovery probe")
    check(verified["passed"] and len(verified["checkpoints"]) == 24, "Guerry parity")
    check(desk["device recovery"] == desk["map Paris"], "native recovery")
    check(web["recovered"] and web["worker"]["restarts"] == len(web["workerRecovery"]) == 3,
          "WebGPU or Worker recovery")
    capacity = read(out / "capacity.json")
    check(capacity["rows"] == 100000 and capacity["matchedMasks"] == 60
          and capacity["worker"]["restarts"] == 0, "Web capacity")
    check([c["views"] for c in capacity["capacity"]] == [4, 12, 24], "missing view count")
    for group in capacity["capacity"]:
        t = group["renderQueueMs"]
        check(t["n"] == 60 and 0 < t["p95"] <= (33 if group["views"] == 4 else 50), "Web render budget")
    baseline = read(ROOT / "docs/next/results/desktop-24.json")
    windows = read(out / "windows.json")
    for case, signature in MASK_HASHES.items():
        r, prior = windows[case], baseline[case]
        check(r["maskSHA256"] == signature and r["frames"] == prior["frames"], "24-window selection")
        check(0 < r["queueP50_ms"] <= 17 and 0 < r["queueP95_ms"] <= min(22, prior["queueP95_ms"]*1.15)
              and r["peak_MiB"] <= 520 and 0 < r["brush_MiB"] <= min(460, prior["brush_MiB"]*1.15),
              "24-window regression: " + case)
    fallback = read(out / "fallback.json")
    check(fallback == dict(blurRollback=True, tableMode=True, retry=True, resized=True, key="01"), "no GPU fallback")
    life = read(out / "lifecycle.json")
    check(life["visible"] == [1, 6, 12, 24, 1] and len(life["footprintMiB"]) == life["cycles"] == 100
          and 0 < life["last10"] <= life["first10"]*1.1, "window lifecycle")
    rows = read(out / "sustained.json")
    check([(r["trial"], r["host"]) for r in rows] ==
          [(1,"desktop"), (1,"web"), (2,"web"), (2,"desktop"), (3,"desktop"), (3,"web")],
          "required three complete alternating pairs")
    expected, final = reference(3600)
    for row in rows:
        trial_gate(row)
        folder = out / (row["host"] + "-" + str(row["trial"]))
        trace = read(folder / "trace.json")
        check(trace["visible"] == row["visible"] and trace["plot"] == row["plot"]
              and trace["dpr"] == row["dpr"], "mismatched viewport")
        if row["host"] == "web":
            check(trace["worker"] == row["worker"] and trace["panelSizes"] == [[584, 328]]*4,
                  "Worker or panel mismatch")
        else:
            check(len(set(trace["windowIds"])) == 3 and min(trace["windowIds"]) > 0, "missing native view")
        for k, v in analyze(trace, expected, final, True).items():
            check(row[k] == v, "trace mismatch: " + k)
        for k in ("bins", "statistics"):
            check(trace[k] == row[k] == rows[0][k], "final calculation mismatch")
        samples = read(folder / "memory.json")["samples"]
        active = [sum(v[0] for v in usage.values()) / 2**20 for _, phase, usage in samples if phase == "measure"]
        check(len(active) == row["memorySamples"] and round(median(active), 2) == row["brushMiB"]
              and round(max(active), 2) == row["peakMiB"], "memory trace mismatch")
    result = dict(passed=True, scope="macOS Metal / Chrome WebGPU", pointsSHA256=digest(POINTS),
                  checkpoints=24, trials=rows, windows=windows, capacity=capacity,
                  lifecycle={k:v for k,v in life.items() if k != "footprintMiB"},
                  workerRecovery=web["workerRecovery"], fallback=fallback)
    save(out / "m2.json", result)
    print("PASS M2 · matched 60 Hz, recovery, 100 cycles, desktop and browser capacity")


if __name__ == "__main__":
    gate(Path(sys.argv[1]))
