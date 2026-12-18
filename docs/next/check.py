"""Offline consistency checks for the GeoDa Next design, not a product test."""
import argparse
from graphlib import TopologicalSorter
import json
from pathlib import Path, PurePosixPath
import re

HERE = Path(__file__).resolve().parent


def require(test, detail):
    if not test:
        raise ValueError(detail)


def read(name):
    return (HERE / name).read_text(encoding="utf-8")


def validate(plan):
    roles, stages, tasks = (plan[key] for key in ("roles", "stages", "tasks"))
    require(set(roles) == set("LABC"), "missing or extra owner")
    owned = {}
    for name, role in roles.items():
        for raw in role["paths"]:
            p = PurePosixPath(raw)
            require(not p.is_absolute() and ".." not in p.parts and p.parts, raw)
            for q in owned:
                require(not p.is_relative_to(q) and not q.is_relative_to(p), f"overlap {p} {q}")
            owned[p] = name
    ids = {t["id"]: t for t in tasks}
    require(len(ids) == len(tasks), "duplicate task")
    expected = {"L00": []}
    for i, stage in enumerate(stages):
        require(stage["gates"] and stage["goal"], stage["title"])
        lanes = [f"{role}{i}" for role in "ABC"]
        for key in lanes:
            expected[key] = [f"L{i-1}" if i else "L00"]
        expected[f"L{i}"] = lanes
    require(ids.keys() == expected.keys(), "incomplete stages")
    for key, task in ids.items():
        owner = task["owner"]
        require(task["needs"] == expected[key], f"wrong predecessors {key}")
        require(task["stage"] == int(key[1:]) and owner == key[0], key)
        require(owned.get(PurePosixPath(task["area"])) == owner, f"wrong area {key}")
        require(task["title"].strip() and task["evidence"].strip(), key)
    graph = {k: v["needs"] for k, v in ids.items()}
    list(TopologicalSorter(graph).static_order())
    gates = set(re.findall(r"^## (G[0-9]+)　", read("verification.md"), re.M))
    require(gates == {gate for stage in stages for gate in stage["gates"]}, "gate coverage")
    require(len(stages) == 7 and len(gates) == 9 and len(ids) == 29, "update published scope")
    return len(ids), len(gates)


def validate_evidence():
    ref = json.loads(read("benchmarks.json"))
    require(re.fullmatch("[0-9a-f]{64}", ref["data_sha256"]), "fixture hash")
    cases = ref["metrics"]
    for impl in ("native", "hybrid", "deck", "winit"):
        for case in ("short-scatter", "long-scatter", "short-map"):
            if case == "short-map" and impl == "deck":
                continue
            length, kind = case.split("-")
            stats = cases[f"{length}-{impl}-{kind}"]
            require(stats["samples"] == (360 if length == "long" else 120), (impl, case))
            require(0 < stats["queue50"] <= stats["queue95"], (impl, case))
            require(0 < stats["brush"] <= stats["peak"], (impl, case))
    n = sum(s["samples"] for s in cases.values())
    require(len(cases) == 11 and n == 2280, "baseline counts")
    return n


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    plan = json.loads(read("work.json"))
    count, gates = validate(plan)
    frames = validate_evidence()
    body = json.dumps(plan, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    page = read("board.template.html").replace("/*PLAN*/", body)
    if args.write:
        (HERE / "board.html").write_text(page, encoding="utf-8")
    require(read("board.html") == page, "outdated board, run check.py --write")
    links = 0
    for md in HERE.glob("*.md"):
        for url in re.findall(r"\]\(([^)]+)\)", read(md.name)):
            if url.startswith("https://"):
                continue
            require((HERE / url.split("#")[0]).exists(), f"{md.name} broken link {url}")
            links += 1
    print(f"PASS {count} tasks, {gates} gates, {frames} historical frames, {links} local links")


if __name__ == "__main__":
    main()
