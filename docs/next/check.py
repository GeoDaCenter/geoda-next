"""Offline consistency checks for the GeoDa Next design, not a product test."""
import argparse
from hashlib import sha256
from graphlib import TopologicalSorter
import json
from pathlib import Path, PurePosixPath
import re
from urllib.parse import unquote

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
    require(gates == set(re.findall(r"^## (G[0-9]+) ", read("verification.en.md"), re.M)),
            "English verification criteria")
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


def check_m7_archive():
    """Keep published summaries bound to the reports used to produce them."""
    folder = HERE / "results/m7"

    def report(stem):
        return json.loads((folder / (stem + ".json")).read_bytes())

    def verify(file, expected):
        require(sha256(file.read_bytes()).hexdigest() == expected, f"changed evidence: {file.name}")

    for name in ("lessons", "m6", "m7"):
        data = report(name)
        require(data["passed"] is True, name)
        for key, expected in data["evidence"].items():
            file = {"workbook": "classroom.html", "baseline": "../multi.json",
                    "pixels": "native-surfaces.json"}.get(key, key + ".json")
            verify(folder / file, expected)
    entry = report("m8-start")
    verify(folder / "m7.json", entry["m7SHA256"])
    verify(folder / "dense-plots.json", entry["denseSHA256"])
    require(report("dense-plots") == {k: entry[k] for k in report("dense-plots")}, "M8 plot replay")


def check_m8_archive():
    folder = HERE / "results/m8"

    def report(key):
        return json.loads((folder / (key + ".json")).read_bytes())

    def verify(key, expected):
        data = (folder / (key + ".json")).read_bytes()
        require(sha256(data).hexdigest() == expected, "M8 evidence changed " + key)

    for key in ("lessons", "m6", "m8", "m9-start"):
        data = report(key)
        require(data["passed"] is True and data["evidence"], key)
        for name, sha in data["evidence"].items():
            verify(name, sha)
    require(sha256((folder / "classroom.html").read_bytes()).hexdigest() == report("m8")["workbookSHA256"],
            "M8 workbook")
    verify("m8", report("m9-start")["m8SHA256"])
    verify("multi", report("m6")["multiSHA256"])
    perf = report("performance")
    verify("../m7/m7", perf["m7SHA256"])
    require(perf["passed"] and perf["full"] and len(perf["trials"]) == 6, "full M8 trials")
    require(perf["heterogeneous"] == report("multi")["summary"] == report("m6")["summary"],
            "M8 summaries")
    for side, sha in perf["pixels"].items():
        verify(side + "-hetero", sha)
    require(not report("first-candidate")["passed"] and not report("second-candidate")["passed"], "failed control")
    require(all(t["copiesPerFrame"] == 0 and t["inputs"] == 3600 for t in perf["trials"]),
            "M8 independent content")


def check_m9_archive():
    folder = HERE / "results/m9"

    def report(key):
        return json.loads((folder / (key + ".json")).read_bytes())

    def verify(key, expected):
        require(sha256((folder/key).read_bytes()).hexdigest() == expected, "M9 evidence changed " + key)

    for name in ("m6", "m8", "m9", "lessons", "m9-start", "ui-lessons"):
        data = report(name)
        require(data["passed"] and data["evidence"], name)
        for k, sha in data["evidence"].items():
            verify(k+".json",sha)
    chapter_report = report("m9")
    verify("ui-classroom.html",chapter_report["workbookSHA256"])
    verify("classroom.html",report("m8")["workbookSHA256"])
    verify("../../../../tests/reference/box-legacy.json",chapter_report["referenceSHA256"])
    require(chapter_report["chapters"] == chapter_report["previousUI"]+chapter_report["additionalUI"] == 33, "M9 scope")
    require(report("native-chapters")["results"] == report("web-chapters")["results"]
            and len(report("web-chapters")["results"]) == 21, "M9 desktop/web results")
    advance = report("m10-start")
    require(advance["passed"] and len(advance["scenarios"]) == 6, "M10 entry")
    verify("m9.json",advance["m9SHA256"])
    for h in ("native","web"):
        verify(h+"-sensitivity.json",advance["evidence"][h])


def check_m10_archive():
    folder = HERE / "results/m10"

    def report(name):
        return json.loads((folder / (name + ".json")).read_bytes())

    def verify(file, expected):
        require(sha256(file.read_bytes()).hexdigest() == expected, f"M10 evidence changed {file.name}")

    for name in ("m6", "m8", "m9", "m9-start", "m10", "lessons", "ui-lessons"):
        data = report(name)
        require(data["passed"] and data["evidence"], name)
        for key, digest in data["evidence"].items():
            verify(folder / (key + ".json"), digest)
    for name, html in (("m8", "classroom"), ("m9", "ui-classroom"), ("m10", "m10-classroom")):
        verify(folder / (html + ".html"), report(name)["workbookSHA256"])
    entry, latest, transfer = report("m10-start"), report("m10"), report("m11-start")
    verify(folder / "m9.json", entry["m9SHA256"])
    verify(folder / "m10.json", transfer["m10SHA256"])
    refs = HERE.parents[1] / "tests/reference"
    for key, digest in latest["references"].items():
        require(Path(key).name == key, "reference filename")
        verify(refs / key, digest)
    verify(refs / "box-legacy.json", report("m9")["referenceSHA256"])
    for h in ("native", "web"):
        verify(folder / (h + "-sensitivity.json"), entry["evidence"][h])
        verify(folder / (h + "-transfer.json"), transfer["evidence"][h])
    for stage, cases in (("advanced", 10), ("rates", 8), ("transfer", 1)):
        left, right = (report(h + "-" + stage)["results"] for h in ("native", "web"))
        require(left == right and len(left) == cases, stage + " desktop/web")
    require(latest["chapters"] == 33 and latest["negativeControls"] == 18
            and len(latest["advanced"]) == 10 and len(latest["rates"]) == 8, "M10 scope")
    require([c["comparison"]["comparison"] for c in latest["advanced"][:3]]
            == ["coordinates", "coordinates", "quality"], "M10 t-SNE comparison scope")
    require(transfer["passed"] and transfer["matched"] == 300, "M11 entry")
    require(report("m10-guide")["comparisons"] == 18, "advanced guide")


def check_advanced_archive(stage_number):
    folder = HERE / f"results/m{stage_number}"

    def report(name):
        return json.loads((folder / (name + ".json")).read_bytes())

    def verify(file, expected):
        require(sha256(file.read_bytes()).hexdigest() == expected, f"M{stage_number} evidence changed {file.name}")

    for name in ("m6", "m8", "m9", "m9-start", "m10", "m11", "lessons", "ui-lessons", "supplement"):
        data = report(name)
        require((name == "supplement" or data["passed"]) and data["evidence"], name)
        for key, digest in data["evidence"].items():
            verify(folder / (key + ".json"), digest)
    for name, html in (("m8", "classroom"), ("m9", "ui-classroom"), ("m10", "m10-classroom"), ("m11", "m11-classroom")):
        verify(folder / (html + ".html"), report(name)["workbookSHA256"])
    for name, case in (("m9", "sensitivity"), ("m10", "transfer"), ("m11", "bounds")):
        entry = report(f"m{int(name[1:])+1}-start")
        require(entry["passed"], name + " promotion")
        verify(folder / (name + ".json"), entry[name + "SHA256"])
        for host in ("native", "web"):
            verify(folder / (host + "-" + case + ".json"), entry["evidence"][host])
    for name in ("m10", "m11"):
        for key, digest in report(name)["references"].items():
            require(Path(key).name == key, "reference filename")
            verify(HERE.parents[1] / "tests/reference" / key, digest)
    for stage, count in (("advanced", 10), ("rates", 8), ("fdr", 3), ("medoids", 3),
                         ("counties", 1), ("places", 4), ("panel", 2), ("bounds", 1)):
        a, b = (report(h + "-" + stage)["results"] for h in ("native", "web"))
        require(a == b and len(a) == count, stage + " desktop/web")
    chicago = [c for c in report("m10")["advanced"] if c["method"] == "tsne"]
    require(len(chicago) == 3 and all(c["comparison"]["comparison"] == "coordinates"
            and c["comparison"]["maxPointError"] <= 1e-5 and not c["legacyGroupSymmetricDifference"]
            for c in chicago), "Chicago coordinate and brush parity")
    m = report("m11")
    require(len(m["trials"]) == m["negativeControls"] == 13 and m["referenceEvents"] == 39
            and report("m11-guide")["comparisons"] == 31, "M11 linked cases")
    for name in ("azp-scale", "spectral-scale"):
        s = report(name)
        require(s["passed"] and s["rows"] == 100000 and s["nativeSHA256"] == s["wasmSHA256"], name)
    require(report("m4" if stage_number == 12 else "custom-inference")["inference"] == {"threshold": 0.05/85, "significant": 0,
            "preservedSelection": "75"}, "inference and existing selection")
    require(report("quick")["passed"] and report("performance")["full"]
            and report("supplement")["rejected"]["accepted"] is False, "performance tiers")
    groups = report("m12-start")["groups"]
    require(len(groups) == 4 and sum(g["size"] for g in groups) == 77 and all(
            g["size"] >= 6 and g["sum"] >= 200000 for g in groups), "M12 bounds")


    if stage_number == 12:
        for name in ("m12", "tsne12"):
            data = report(name)
            require(data["passed"] and data["evidence"] and data["references"], name)
            for key, digest in data["evidence"].items():
                verify(folder / (key + ".json"), digest)
            for key, digest in data["references"].items():
                require(Path(key).name == key, "reference filename")
                verify(HERE.parents[1] / "tests/reference" / key, digest)
        entry, m = report("m13-start"), report("m12")
        verify(folder / "m12-classroom.html", m["workbookSHA256"])
        verify(folder / "m12.json", entry["m12SHA256"])
        require(entry["passed"] and sum(entry["sizes"]) == 85 and min(entry["sizes"]) >= 7, "M13 Guerry")
        for host in ("native", "web"):
            verify(folder / (host + "-transfer12.json"), entry["evidence"][host])
        for stage, count in (("regions", 8), ("transfer12", 1)):
            a, b = (report(h + "-" + stage)["results"] for h in ("native", "web"))
            require(a == b and len(a) == count, stage + " desktop/web")
        exact = report("tsne12")
        require(len(exact["trials"]) == 5 and exact["negativeControls"] == 2 and all(
            c["bitwiseMatch"] and c["maxPointError"] == c["legacyGroupSymmetricDifference"] == 0
            for c in exact["trials"]), "M12 exact t-SNE")
        require(m["events"] == 126 and len(m["brushes"]) == 6 and len(m["trials"]) == m["negativeControls"] == 8
                and report("m12-guide")["comparisons"] == 39, "M12 brush and region checks")
        reuse = report("perf-reuse")
        require(reuse["reused"] and reuse["tier"] == "functional", "local tier reuse")
        verify(folder / "performance.json", reuse["fullSHA256"])
        probe = report("arrow-spatial")
        require(probe["passed"] and probe["matches"] == 85 and probe["edges"] == 420
                and probe["sharedBuffers"] == 5 and probe["highlightedJoinRows"] == 6, "Arrow spatial probe")
        verify(HERE.parents[1] / "assets/demo/Guerry.geojson", probe["sha256"])
        canvas = report("native-models")["translations"]
        require(len(canvas) == 9 and canvas == report("web-models")["translations"]
                and all(seq == [77, 0, 77, 0] for seq in canvas.values()), "moving plot brushes")


def check_m13_archive():
    folder = HERE / 'results/m13'

    def report(name):
        return json.loads((folder / (name + '.json')).read_bytes())

    def verify(file, expected):
        require(sha256((folder / file).read_bytes()).hexdigest() == expected, 'M13 stale ' + file)

    m, entry = report('m13'), report('m14-start')
    require(m['passed'] and m['edges'] == 420 and len(m['drivers']) == 5, 'M13 SQL')
    require(entry['passed'] and entry['rows'] == 85 and entry['sample'] == 'Guerry', 'M14 entry')
    verify('m13.json', entry['m13SHA256'])
    for name in ('performance-policy', 'perf-recheck'):
        policy = report(name)
        verify('performance.json', policy['fullSHA256'])
    verify('quick.json', report('perf-recheck')['quickSHA256'])
    for gate in (m, entry):
        for key, sha in gate['evidence'].items():
            verify(key + '.json', sha)
    for name, sha in m['screenshots'].items():
        verify(name, sha)
    require(report('native-sql13')['links'] == report('web-sql13')['links'], 'M13 brush')
    for sample, rows in [('Guerry', 85), ('Points', 100000)]:
        for host in ('native', 'wasm'):
            p = report('arrow13')[sample][host]
            require(p['sharedAxisBytes'] == 16 * rows and p['sharedBuffers'] == p['checkedBuffers'],
                    'M13 Arrow buffers')
    require(report('web-transfer14')['hits'] == 0, 'M14 offline SQL')


def check_m14_archive():
    folder = HERE / 'results/m14'

    def report(name):
        return json.loads((folder / (name + '.json')).read_bytes())

    def verify(file, expected):
        require(sha256((folder / file).read_bytes()).hexdigest() == expected, 'M14 stale ' + file)

    m, entry = report('m14'), report('m15-start')
    require(m['passed'] and m['links'] == 10 and m['negativeControls'] == 5, 'M14 UI')
    require(entry['passed'] and len(entry['regions']) == 5 and sum(entry['counts']) == 85, 'M15 entry')
    verify('m14.json', entry['m14SHA256'])
    verify('performance.json', report('performance-policy')['fullSHA256'])
    for gate in (m, entry):
        for key, sha in gate['evidence'].items():
            verify(key + '.json', sha)
    for name, sha in m['screenshots'].items():
        verify(name, sha)
    failed = report('before14')
    require(not failed['passed'] and failed['means']['desktop'] > failed['limits']['desktop'], 'M14 initial result')
    require(report('web-data14')['byteIdentical'] and
            report('native-data14')['links'] == report('web-data14')['links'], 'M14 project')
    for sample, batches in [('Points', 13), ('Double', 25)]:
        p = m['export'][sample]
        require(p['batches'] == batches and p['streamHeapPeakBytes'] < p['fullHeapPeakBytes'] / 5,
                'M14 Arrow export')


def check_cheatsheet():
    """Track the audited Workbook inventory separately from execution evidence."""
    shared = HERE.parents[1] / "apps" / "shared"
    def catalog(name):
        return json.loads((shared / (name + ".json")).read_text(encoding="utf-8"))
    commands = {key for group in catalog("commands").values() for key in group}
    commands.update(catalog("statistical-map-labels"))
    commands.update(catalog("category-labels"))
    commands.update("conditional-" + key for key in catalog("conditional"))
    commands.update(item["id"] for item in catalog("toolbarMenus")["legacy"]["Map"])
    commands.add("heat30")
    pattern = re.compile(r"^\| \[.*?\]\((https://geodacenter.github.io/workbook/[^)]+)\).*? \| (.*?) \| (\d+) \|$", re.M)
    rows = pattern.findall(read("cheatsheet-plan.md"))
    require(rows == pattern.findall(read("cheatsheet-plan.en.md")),
            "English workbook destinations, commands or counts differ")
    require(len(rows) == 61 and sum(int(n) for _, _, n in rows) == 135, "Workbook link inventory")
    require(len({url.split("#")[0] for url, _, _ in rows}) == 20, "Workbook page count")
    for url, cell, _ in rows:
        ids = re.findall(r"`([\w-]+)`", cell)
        require(ids and set(ids) <= commands, f"Missing command for {url} {cell}")


def english_plan(plan):
    labels = json.loads(read("work.en.json"))
    require(not re.search(r"[一-鿿]", read("work.en.json")), "untranslated board label")
    require(labels["roles"].keys() == plan["roles"].keys(), "English role coverage")
    require(labels["tasks"].keys() == {t["id"] for t in plan["tasks"]}, "English task coverage")
    roles = {k: dict(v, name=labels["roles"][k]) for k, v in plan["roles"].items()}
    stages = [dict(stage, title=title, goal=goal)
              for stage, (title, goal) in zip(plan["stages"], labels["stages"], strict=True)]
    tasks = [dict(t, title=labels["tasks"][t["id"]][0], evidence=labels["tasks"][t["id"]][1])
             for t in plan["tasks"]]
    result = dict(plan, roles=roles, stages=stages, tasks=tasks)
    validate(result)
    return result


def check_docs():
    root = HERE.parents[1]
    index = read("README.en.md")
    scripts = json.loads((root / "package.json").read_text(encoding="utf-8"))["scripts"]
    phases = [h.partition("阶段 ")[2] or "—"
              for h in re.findall(r"^### (.+)$", read("classic-ui-audit.md"), re.M)]
    translated = re.findall(r"^\| [^|]+ \| [^|]+ \| ([0-9a-z–]+|—) \| [^|]+ \|$",
                            read("classic-ui-audit.en.md"), re.M)
    require(translated == phases, "English UI audit is missing or reordering phases")
    projects = set(json.loads(read("results/teaching-preview/projects.json")))
    for guide in ("teaching-preview.md", "teaching-preview.en.md"):
        listed = set(re.findall(r"`(?!NYC-)([A-Za-z0-9-]+)\.gda`", read(guide)))
        require(listed == projects, f"{guide} project mismatch {listed ^ projects}")
    anchors = {}
    links = 0
    for md in [*HERE.glob("*.md"), root / "README.md", root / "bindings/README.md",
               root / "crates/core/README.md", root / "assets/samples/README.md"]:
        source = md.read_text(encoding="utf-8")
        for script in re.findall(r"\bnpm run ([\w:-]+)", source):
            require(script in scripts, f"{md.name} unknown npm script {script}")
        if md.parent == HERE:
            has_chinese = re.search(r"[一-鿿]", source.replace("简体中文", ""))
            if md.name.endswith(".en.md"):
                require(not has_chinese, f"untranslated text in {md.name}")
                original = md.name.removesuffix(".en.md") + ".md"
                require(f"]({original})" in source, f"{md.name} needs a language link")
                require(f"]({md.name})" in read(original), f"{original} needs a language link")
            elif has_chinese:
                require(f"]({md.stem}.en.md)" in source, f"{md.name} needs an English edition")
            if not has_chinese and md.name != "README.en.md":
                require(f"]({md.name})" in index, f"{md.name} missing from English index")
        for url in re.findall(r"\]\(([^)]+)\)", source):
            if url.startswith(("https://", "http://")):
                continue
            path, _, fragment = unquote(url).partition("#")
            target = (md.parent / path).resolve() if path else md
            require(target.exists(), f"{md.name} broken link {url}")
            if fragment and target.suffix == ".md":
                if target not in anchors:
                    text = target.read_text(encoding="utf-8")
                    headings = re.findall(r"^#{1,6} (.+)$", text, re.M)
                    anchors[target] = {re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-") for h in headings}
                    anchors[target].update(re.findall(r'<a id="([^"]+)"', text))
                require(fragment in anchors[target], f"{md.name} missing anchor {url}")
            links += 1
    return links


def main():
    check_cheatsheet()
    check_m14_archive()
    check_m13_archive()
    check_advanced_archive(12)
    check_advanced_archive(11)
    check_m10_archive()
    check_m9_archive()
    check_m7_archive()
    check_m8_archive()
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    plan = json.loads(read("work.json"))
    count, gates = validate(plan)
    frames = validate_evidence()
    for name, data in (("board.html", plan), ("board.en.html", english_plan(plan))):
        body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
        template = re.sub(r"\{\{([^{}|]+)\|([^{}|]+)\}\}",
                          lambda m: m[2 if ".en." in name else 1], read("board.template.html"))
        page = template.replace("/*PLAN*/", body)
        require("{{" not in page and body in page, f"invalid template for {name}")
        for href in re.findall(r'href="([^"]+)"', page):
            require((HERE / href).is_file(), f"{name} missing target {href}")
        if args.write:
            (HERE / name).write_text(page, encoding="utf-8")
        require(read(name) == page, f"outdated {name}, run check.py --write")
    # Preserve the archived M2 report. Reuse only its measured series in the bilingual viewer.
    series = re.search(r"^const cases = (.+);$", read("results/timeline.html"), re.M)[1]
    timeline = read("../../tools/timeline.html").replace("__SERIES__", series)
    if args.write:
        (HERE / "timeline.html").write_text(timeline, encoding="utf-8")
    require(read("timeline.html") == timeline, "outdated timeline, run check.py --write")
    links = check_docs()
    print(f"PASS {count} tasks, {gates} gates, {frames} historical frames, {links} local links")


if __name__ == "__main__":
    main()
