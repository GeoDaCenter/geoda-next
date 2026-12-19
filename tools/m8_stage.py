"""Tie the new workload to the regression suite and the first M9 exercise."""
from pathlib import Path
import shutil
import sys
from benchmark import check
from multi_gate import read
from m7_gate import KINDS
from prepare import ROOT, digest
from sustained import save


EVIDENCE = ("performance", "m6", "plots", "dense-plots", "guide", "lessons",
            "native-hetero", "web-hetero", "mac", "offline", "pilot")


def accept(out, perf):
    result = read(perf / "performance.json")
    check(result["passed"] and result["full"] and len(result["trials"]) == 6, "full pairs required")
    base = read(out / "m6.json")
    check(base["passed"] and base["summary"] == result["heterogeneous"] and
          base["multiSHA256"] == digest(perf / "heterogeneous/multi.json"), "stale comparison")
    plots = read(out / "plots.json")
    dense = read(out / "dense-plots.json")
    check(plots["passed"] and set(plots["kinds"]) == KINDS and dense["passed"]
          and set(dense["plots"]) == KINDS and dense["rows"] == 100000
          and dense["devices"] == 1 and len(dense["brushes"]) == 6, "shared WebGPU layer")
    check(plots["negativeControls"] == len(KINDS)
          and plots["concurrent"] == read(out / "plot-workspace.json"), "missing plot coverage")
    check(read(out / "pilot.json")["m6SHA256"] == digest(out / "m6.json"), "stale candidate")
    check(read(out / "offline.json")["offlineChapter"] == "2.12", "offline exercises")
    installed, = out.glob("mac-*/current/GeoDa Next.app/Contents/Resources/app/dist/classroom.html")
    check(digest(installed) == digest(ROOT / "dist/web/classroom.html"), "bundled lessons")
    chapters = read(out / "lessons.json")
    guide = read(out / "guide.json")
    ids = [c["id"] for c in chapters["cases"]]
    check(ids == guide["bundled"] == guide["measured"] and len(set(ids)) == 33
          and chapters["catalogSHA256"] == digest(ROOT / "tests/lessons/catalog.json"), "lesson order")
    check(chapters["passed"] and chapters["volumes"] == [21,12] and
          chapters["negativeControls"] == 33 and read(out / "guide.json")["passed"], "textbooks")
    for name, sha in chapters["evidence"].items():
        check(digest(out / (name + ".json")) == sha, name + " evidence changed")
    for key in ("performance", "native-hetero", "web-hetero"):
        shutil.copyfile(perf / (key + ".json"), out / (key + ".json"))
    if (perf / "policy.json").exists():
        policy = read(perf / "policy.json")
        check(policy["fullSHA256"] == digest(out / "performance.json"), "wrong full trial")
        if policy["tier"] == "quick":
            check(policy["quickSHA256"] == digest(perf / "quick.json"), "wrong quick trial")
            shutil.copyfile(perf / "quick.json", out / "performance-quick.json")
        shutil.copyfile(perf / "policy.json", out / "performance-policy.json")
    evidence = {key: digest(out / (key + ".json")) for key in EVIDENCE}
    save(out / "m8.json", dict(stage="M8", passed=True, publicRelease=False, evidence=evidence,
                               workbookSHA256=digest(out / "classroom.html"),
                               performancePolicy=read(perf / "policy.json") if (perf / "policy.json").exists() else None))
    print("PASS M8. Starting the Guerry box plot lesson.")


def require(out):
    result = read(out / "m8.json")
    check(result["stage"] == "M8" and result["passed"] is True, "M8 not passed")
    check(set(result["evidence"]) == set(EVIDENCE), "incomplete M8 evidence")
    check(result["workbookSHA256"] == digest(out / "classroom.html"), "changed workbook")
    policy = result.get("performancePolicy")
    if policy is not None:
        tier = policy["tier"]
        check(tier in ("functional", "quick", "full") and policy["reused"] == (tier != "full")
              and policy["fullSHA256"] == result["evidence"]["performance"]
              and read(out / "performance-policy.json") == policy, "inconsistent performance provenance")
        if tier == "quick":
            short = out / "performance-quick.json"
            check(policy["quickSHA256"] == digest(short) and read(short)["passed"], "missing short test")
    for key, sha in result["evidence"].items():
        check(digest(out / (key + ".json")) == sha, "changed evidence " + key)


def advance(out):
    lesson, = [c for c in read(out / "lessons.json")["cases"] if c["id"] == "1.05"]
    expected = lesson["expected"]
    # Independently compute the quartiles on the 85 ordered source values.
    data = read(ROOT / "assets/demo/Guerry.geojson")
    x = sorted((f["properties"]["Donatns"], f["properties"]["CODE_DE"]) for f in data["features"])
    check(len(x) == 85, "Guerry changed")
    five = [x[j][0] for j in (0,21,42,63,84)]
    def fence(h):
        return five[3] + h * (five[3]-five[1])
    def above(h):
        return sorted(key for value, key in x if value > fence(h))
    check(fence(1.5) == expected["上界"] and above(1.5) == expected["CODE_DE"], "lesson mismatch")
    answers = [("hinge 1.5", above(1.5), fence(1.5)), ("table 79", ["79"], None),
               ("hinge 3", above(3), fence(3))]
    reports = {}
    for host in ("native","web"):
        report = read(out / (host + "-box.json"))
        check(report["passed"] and report["field"] == "Donatns" and report["five"] == five, host)
        check(len(report["steps"]) == 3 and len({s["hash"] for s in report["steps"]}) == 3, host)
        for (name, keys, upper), step in zip(answers, report["steps"]):
            row = report["records"][name]
            check(step["name"] == name and step.get("upper") == upper and step["orange"] > 0, name)
            check(row["keys"] == keys and sum(row["bins"]) == len(keys), host + " " + name)
        reports[host] = report
    for name, _, _ in answers:
        for key in ("keys","bins","statistics"):
            check(reports["native"]["records"][name][key] == reports["web"]["records"][name][key],
                  "desktop and Web disagree: " + name + " " + key)
    save(out / "m9-start.json", dict(
        stage="M9 entry", passed=True, m8SHA256=digest(out / "m8.json"), chapter=lesson["id"],
        scope="Guerry Donatns outliers via linked Box Plot, map and table. No dedicated Box Map yet.",
        five=five, steps={h:r["steps"] for h,r in reports.items()},
        evidence={h+"-box":digest(out / (h+"-box.json")) for h in reports}))
    print("PASS M9 entry. Linked upper outliers", answers)


if __name__ == "__main__":
    out, arg = Path(sys.argv[1]), sys.argv[2]
    if arg in ("--advance", "--require-pass"):
        require(out)
        if arg == "--advance":
            advance(out)
    else:
        accept(out, Path(arg))
