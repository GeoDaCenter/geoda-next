"""M8. Require fresh raw data and independent content, not just a window count."""
import argparse
from functools import lru_cache
from pathlib import Path

from benchmark import check
from m7_gate import HISTORY, HISTORY_SHA
from m8_views import MANIFEST, VIEWS, expected_histograms
from multi_gate import read, summarize, verify_trial
from prepare import ROOT, digest
from sustained import POINTS, INTERVAL, reference, save, stats

CLASSROOM_REPORT = ROOT / "docs/next/results/m7/m7.json"
M7_SHA = "fc94be8487403b46f742c61ad1b9b28cce4766c8c558b31c5329dd8b44ffdff8"
VIEW_SHA = "be21bcd630a94c722ba5f02590d60963f525f8072e9545d660ed16eb1f608e07"
PAIR = [("desktop", 1), ("web", 1)]
ALTERNATING = PAIR + [("web", 2), ("desktop", 2), ("desktop", 3), ("web", 3)]


def distinct(before, after):
    for hashes in (before, after):
        check(len(hashes) == len(set(hashes)) == 23, "missing or duplicate plot pixels")
    check(all(x != y for x, y in zip(before, after)), "unchanged plot after brushing")


def scene(trace, host, histograms, *, legacy=False, capture=False):
    if histograms is not None:
        check(trace["views"] == VIEWS, "altered or repeated view")
        check(trace["histograms"] == histograms, "incorrect secondary histogram")
    else:
        check("views" not in trace and "histograms" not in trace, "expected M6/M7 layout")
    check("gpuTiming" not in trace, "timestamp probe in normal run")
    copies = 0 if histograms is not None else 19
    samples = trace["samples"]
    check(all(s["copied"] == copies for s in samples), "unexpected texture copy")
    if host == "web":
        expected_layers = 3 if copies else 16
        check(all(s["layers"] == expected_layers for s in samples), "wrong point layer count")
        if capture:
            check(len(trace["pixels"]["wide"]) == 23, "missing full redraw comparison")
    if host == "desktop":
        # One initial publication, six warmups, then one per dispatched stroke.
        # Coalescing can skip deadlines (i) but never a table publication (seq).
        check(all(s["seq"] == j for j, s in enumerate(samples, start=8)),
              "unexpected native table publication during replay")
        check(trace["legacyDraw"] is legacy, "wrong desktop drawing path")
        check(trace["gpuCompletion"] == ("wait" if legacy else "queue-callback"), "GPU fence")
        check(all(s["start"] <= s["submitted"] <= s["gpu"] for s in samples), "early GPU ack")
        def overlap(a, b):
            return a["gpu"] - b["start"] > (b["i"] - a["i"]) * INTERVAL + 0.000002
        check(not any(overlap(a, b) for a, b in zip(samples, samples[2:])), "GPU backlog")
        check(trace["maxGpuInFlight"] in (1, 2), "unbounded GPU submissions")
    if capture:
        if not copies:
            distinct(trace["pixels"]["before"], trace["pixels"]["after"])
        else:
            check(trace["pixels"]["identicalCopies"] == 38, "copies differ from sources")
            for key in ("before", "after"):
                pixels = trace["pixels"][key]
                check(len(pixels) == 23 and len(set(pixels)) == 4, "unexpected duplicate groups")
    else:
        check("pixels" not in trace, "readback contaminates a timing trial")


def periods(trace, frames):
    # Include the full wait to the next delivery for every superseded input.
    times = []
    for s in trace["samples"]:
        if s["dom"] is not None:
            times.extend(max(s["dom"], s["gpu"]) + (s["i"] - i) * INTERVAL
                         for i in range(len(times), s["i"] + 1))
    check(len(times) == frames, "missing release")
    return dict(first20s=stats(times[:1200]), last30s=stats(times[1800:]),
                overOneInterval=sum(t > INTERVAL for t in times),
                overTwoIntervals=sum(t > 2 * INTERVAL for t in times))


@lru_cache(maxsize=3)
def baseline(frames):
    # Reference data are immutable for the duration of one gate invocation.
    masks, final = reference(frames)
    return masks, final, expected_histograms(final)


def trials(folder, order, frames=3600, *, heterogeneous=True, legacy=False, capture=False, before=False):
    rows = read(folder / "sustained.json")
    check([(r["host"], r["trial"]) for r in rows] == order, "incomplete or out-of-order trials")
    check(read(folder / "expected.json")["pointsSha256"] == digest(POINTS), "fixture mismatch")
    masks, final, bins = baseline(frames)
    histograms = bins if heterogeneous else None
    accepted = []
    for r in rows:
        trace = read(folder / f'{r["host"]}-{r["trial"]}' / "trace.json")
        if not before:
            scene(trace, r["host"], histograms, legacy=legacy, capture=capture)
        sample = verify_trial(folder, r, masks, final, rows[0])
        if capture:
            return trace["pixels"]
        if frames == 3600:
            sample.update(periods(trace, frames))
        if not before:
            sample["copiesPerFrame"] = trace["samples"][0]["copied"]
        if r["host"] == "web":
            sample["peakGpuPending"] = trace["peakGpuPending"]
            if not before:
                sample["backgroundLayers"] = trace["samples"][0]["layers"]
        else:
            sample["peakGpuPending"] = trace["maxGpuInFlight"]
            sample["gpuCompletion"] = trace["gpuCompletion"]
            sample["legacyDraw"] = legacy
        accepted.append(sample)
    return accepted


def verify_pixels(root):
    native = read(root / "native-hetero.json")
    check(native["passed"] and native["legacyByteIdentical"] == 46 and native["copied"] == 0
          and native["views"] == VIEWS and native["rows"] == 100000, "native texture probe")
    distinct(*[[r[stage]["bodySHA256"] for r in native["pixels"]] for stage in ("before", "after")])
    web = trials(root / "pixels", [("web", 1)], 120, capture=True)
    duplicate = trials(root / "duplicates", [("web", 1)], 120, heterogeneous=False, capture=True)
    save(root / "web-hetero.json", dict(passed=True, views=VIEWS, pixels=web,
                                       repeated=duplicate, rows=100000))


def limits(side):
    for name, row in side.items():
        check(0 < row["p95"] <= 22, name + " heterogeneous P95 above 22 ms")
        check(row["skipped"] * 100 <= row["delivered"] + row["skipped"], name + " >1% merged")
        check(row["finalMs"] <= 100, name + " slow release")


def check_results(mixed, repeated, original, old):
    limits(mixed)
    check(mixed["desktop"]["p95"] < min(original["allInputsMs"]["p95"],
                                        old["controlDesktopNoCopies"]["allInputsMs"]["p95"]),
          "no independent redraw improvement")
    check(repeated["web"]["p95"] <= old["m6"]["web"]["p95"], "Web regression against M6")
    for name, base in old["m7"].items():
        same = repeated[name]
        check(same["p95"] <= 1.15 * base["p95"], name + " historical P95 regression")
        check(same["brushMiB"] <= 1.15 * base["brushMiB"], name + " historical memory regression")
        check(mixed[name]["brushMiB"] <= 1.15 * (base if name == "web" else
              old["controlDesktopNoCopies"])["brushMiB"], name + " independent memory regression")


def stability(trials):
    """Report sustained drift separately from the historical median acceptance."""
    result = {}
    for host in ("desktop", "web"):
        side = [r for r in trials if r["host"] == host]
        check(len(side) == 3, "stability needs three full trials")
        p95 = [r["allInputsMs"]["p95"] for r in side]
        drift = max(r["last30s"]["p95"] / r["first20s"]["p95"] for r in side)
        spread = max(p95) / min(p95)
        result[host] = dict(
            minP95=min(p95), maxP95=max(p95), worstLateRatio=round(drift, 4),
            spreadRatio=round(spread, 4),
            stable=max(p95) <= 22 and spread <= 1.15 and drift <= 1.2 and
            all(r["skipped"] * 100 <= r["inputs"] and r["finalMs"] <= 100 for r in side))
    return result


def verify(root, quick):
    check(digest(MANIFEST) == VIEW_SHA and digest(CLASSROOM_REPORT) == M7_SHA and digest(HISTORY) == HISTORY_SHA,
          "workload or historical evidence changed")
    old = read(CLASSROOM_REPORT)
    history = read(HISTORY)
    check(history["summary"] == old["m6"] and history["sha256"] == digest(POINTS), "old workload")
    if quick:
        short = trials(root / "quick", PAIR, 240)
        summary = summarize(short)
        limits(summary)
        save(root / "quick.json", dict(passed=True, full=False, trials=short, summary=summary))
        print("PASS short paired smoke only", summary)
        return
    verify_pixels(root)
    actual = trials(root / "heterogeneous", ALTERNATING)
    controls = trials(root / "repeated", PAIR, heterogeneous=False)
    legacy, = trials(root / "legacy", [("desktop", 1)], legacy=True)
    for case in ("repeated", "legacy"):
        check(digest(root / case / "expected.json") == digest(root / "heterogeneous/expected.json"),
              "different input schedule")
        for key in ("bins", "statistics"):
            check(read(root / case / "sustained.json")[0][key] ==
                  read(root / "heterogeneous/sustained.json")[0][key], "different final " + key)
    summary = summarize(actual)
    same = summarize(controls)
    check_results(summary, same, legacy, old)
    result = dict(
        passed=True, full=True, stage="M8 performance", hz=60, seconds=60, rows=100000,
        workload="23 independent GPU surfaces and 1 table. Additional desktop toolbar included in memory.",
        measurement=history["measurement"], pointsSHA256=history["sha256"],
        viewsSHA256=VIEW_SHA, m7SHA256=M7_SHA, finalCount=actual[0]["finalCount"],
        views=VIEWS, histograms=read(root / "heterogeneous/desktop-1/trace.json")["histograms"],
        pixels={side: digest(root / (side + "-hetero.json")) for side in ("native", "web")},
        trials=actual, heterogeneous=summary, stability=stability(actual), repeatedSinglePair=same, controls=controls,
        legacyDrawSingleTrial=legacy, m6=old["m6"], m7=old["m7"],
        m7DesktopNoCopies=old["controlDesktopNoCopies"]["allInputsMs"],
    )
    if (root / "web-before").exists():
        result["webBefore"], = trials(root / "web-before", [("web", 1)], heterogeneous=False, before=True)
    save(root / "performance.json", result)
    print("PASS M8 heterogeneous", summary)
    print("PASS M8 repeated", same)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--quick", action="store_true")
    args = parser.parse_args()
    verify(args.directory, args.quick)
