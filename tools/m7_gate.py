"""Gate the textbook, actual GPU and window evidence before starting M8."""
from pathlib import Path
import sys

from benchmark import check
from multi_gate import read, verify_trial
from prepare import ROOT, digest
from sustained import reference, save

HISTORY = ROOT / "docs/next/results/multi.json"
HISTORY_SHA = "8f493caa82f514d1ec69ddfd3a045574f387ad84002bee72896c260db96f2ad4"
KINDS = {"box", "pcp", "matrix", "conditional", "3d", "lowess"}


def compare(old, current):
    for name in ("rows", "sha256", "hz", "seconds", "surfaces", "finalCount"):
        check(old[name] == current[name], name + " changed since M6")
    desk, web = (current["summary"][side] for side in ("desktop", "web"))
    prev = old["summary"]["desktop"]
    check(0 < desk["p95"] < min(prev["p95"], web["p95"]), "desktop P95")
    check(desk["skipped"] < prev["skipped"], "desktop coalescing")
    for group in (desk, web):
        check(group["delivered"] + group["skipped"] == 10800, "input accounting")
    return {
        side: {key: round(now[key] - old["summary"][side][key], 4) for key in now}
        for side, now in current["summary"].items()
    }


def verify_copies(path, n):
    samples = read(path / "trace.json")["samples"]
    check(samples and all(s["copied"] == n for s in samples), "inconsistent GPU copy count")


def verify(out, bench):
    multi = bench / "multi"
    current = read(multi / "multi.json")
    check(digest(HISTORY) == HISTORY_SHA, "M6 history changed")
    old = read(HISTORY)
    delta = compare(old, current)
    previous = read(out / "m6.json")
    check(previous["passed"] and previous["multiSHA256"] == digest(multi / "multi.json")
          and previous["summary"] == current["summary"], "stale performance evidence")
    for trial in current["trials"]:
        folder = multi / f'{trial["host"]}-{trial["trial"]}'
        for key in ("trace", "memory"):
            check(digest(folder / (key + ".json")) == trial[key + "SHA256"], key + " changed")
        if trial["host"] == "desktop":
            verify_copies(folder, 19)

    independent = bench / "independent"
    check(digest(independent / "expected.json") == digest(multi / "expected.json"), "input path")
    only, = read(independent / "sustained.json")
    check(only["host"] == "desktop" and only["trial"] == 1, "control host")
    verify_copies(independent / "desktop-1", 0)
    control = verify_trial(independent, only, *reference(3600), read(multi / "sustained.json")[0])
    pixels = read(bench / "native-surfaces.json")
    check(pixels["passed"] and pixels["rows"] == 100000 and pixels["surfaces"] == 23
          and pixels["copied"] == 19 and pixels["independentCopies"] == 0
          and len(pixels["bgraSHA256"]) == 23 and len(set(pixels["bgraSHA256"])) == 4, "pixels")

    reports = {k: read(out / (k + ".json")) for k in ("lessons", "guide", "plots", "pilot")}
    check(all(r["passed"] is True for r in reports.values()), "missing checks")
    check(reports["pilot"]["m6SHA256"] == digest(out / "m6.json"), "stale candidate")
    check(read(out / "offline.json")["offlineChapter"] == "2.12", "offline exercises")
    installed, = out.glob("mac-*/current/GeoDa Next.app/Contents/Resources/app/dist/classroom.html")
    check(digest(installed) == digest(ROOT / "dist/web/classroom.html"), "bundled lessons")
    lessons, guide, plots = (reports[k] for k in ("lessons", "guide", "plots"))
    ids = [c["id"] for c in lessons["cases"]]
    check(lessons["volumes"] == [21, 12] and len(set(ids)) == lessons["negativeControls"] == 33
          and ids == guide["bundled"] == guide["measured"]
          and lessons["catalogSHA256"] == digest(ROOT / "tests/lessons/catalog.json"), "chapters")
    for key, sha in lessons["evidence"].items():
        check(digest(out / (key + ".json")) == sha, "stale lesson " + key)
    check(set(plots["kinds"]) == KINDS and plots["negativeControls"] == len(KINDS)
          and plots["concurrent"] == read(out / "plot-workspace.json"), "plot coverage")
    evidence = {key: digest(out / (key + ".json")) for key in [*reports, "m6"]}
    evidence.update(multi=digest(multi / "multi.json"), pixels=digest(bench / "native-surfaces.json"),
                    baseline=HISTORY_SHA, workbook=digest(out / "classroom.html"))
    result = dict(stage="M7", passed=True, publicRelease=False, evidence=evidence,
                  chapters=lessons["volumes"], scopes=lessons["scopes"], plots=plots["kinds"],
                  workload=current["scope"], measurement=current["measurement"],
                  m6=old["summary"], m7=current["summary"], delta=delta,
                  controlDesktopNoCopies=control)
    save(out / "m7.json", result)
    print("PASS M7", result["m7"], "no reuse", control["allInputsMs"])


def advance(out):
    check(read(out / "m7.json")["passed"] is True, "M7 required")
    report = read(out / "dense-plots.json")
    plots = report["plots"]
    check(report["passed"] and report["devices"] == 1 and report["rows"] == 100000
          and set(plots) == KINDS, "dense workload")
    check(plots["matrix"]["primitives"]["dots"] == 1200000
          and plots["pcp"]["primitives"]["segments"] == 300000, "dense geometry")
    check([frame["slot"] for frame in report["brushes"]] == [12, 21, 36, 53, 74, 5],
          "dense selection sequence")
    for key, plot in plots.items():
        check(len({frame["hashes"][key] for frame in report["brushes"]}) == 6, key + " stale frames")
        check(plot["orange"] > 0 and plot["uploads"] == 1, key + " selection")
    save(out / "m8-start.json", dict(stage="M8 entry", m7SHA256=digest(out / "m7.json"),
                                     denseSHA256=digest(out / "dense-plots.json"), **report))
    print("PASS M8 entry, six dense linked WebGPU plots")


if __name__ == "__main__":
    folder, raw = (Path(x).resolve() for x in sys.argv[1:3])
    if sys.argv[3:] == ["--advance"]:
        advance(folder)
    else:
        verify(folder, raw)
