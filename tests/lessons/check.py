"""Validate one executable exercise per numbered chapter. No network required."""

import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
from collections import Counter
from lab import HERE, read, exploratory_lessons, clustering_lessons


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def compare(a, b, where):
    if isinstance(b, dict):
        require(isinstance(a, dict) and a.keys() == b.keys(), where + " keys")
        for key in b:
            compare(a[key], b[key], where + " " + key)
    elif isinstance(b, list):
        require(isinstance(a, list) and len(a) == len(b), where + " length")
        for i, (x, y) in enumerate(zip(a, b)):
            compare(x, y, f"{where}[{i}]")
    elif isinstance(b, float):
        require(
            type(a) in (int, float) and math.isclose(a, b, abs_tol=6e-9, rel_tol=1e-12),
            f"{where}: {a} vs {b}",
        )
    else:
        require(type(a) is type(b) and a == b, f"{where}: {a} vs {b}")


def damage(value):
    if isinstance(value, list):
        return [damage(value[0]), *value[1:]]
    if isinstance(value, bool):
        return not value
    if isinstance(value, str):
        return value + "!"
    return value + 1


def check(folder):
    catalog = read(HERE / "catalog.json")
    ids = [f"{v}.{n:02d}" for v, k in [(1, 21), (2, 12)] for n in range(1, k + 1)]
    require([c["id"] for c in catalog] == ids, "Numbered chapters missing or duplicated")
    evidence = {
        name: folder / (name + ".json")
        for name in ["verified", "m3", "m4", "m5", "teaching", "native-models", "web-models"]
    }
    reports = {key: read(file) for key, file in evidence.items()}
    for key in ("verified", "m3", "m4", "m5", "teaching"):
        require(reports[key]["passed"] is True, key + " failed")
    require(reports["teaching"]["m5SHA256"] == digest(evidence["m5"]), "Stale teaching evidence")
    for key in ["native-models", "web-models"]:
        require(reports[key]["links"] == reports["m5"]["selectedKeys"], key + " selections")
    require(reports["native-models"]["box"] == reports["web-models"]["box"], "Host quartiles")
    source = {
        file: digest(Path(file))
        for file in [
            "assets/demo/Guerry.geojson",
            "assets/demo/Chicago.geojson",
            "tests/lessons/data/sids.geojson",
            "tests/lessons/data/spirals.csv",
        ]
    }
    require(source == read(HERE / "inputs.json"), "Sample changed")
    core = json.loads(
        subprocess.check_output(
            [
                "bash",
                "tools/cargo.sh",
                "run",
                "--release",
                "--locked",
                "-p",
                "geoda-plot-core",
                "--example",
                "lessons",
            ]
        )
    )
    observed = exploratory_lessons(core, reports) + clustering_lessons(core, reports)
    require(len(observed) == len(ids), "Incomplete exercises")
    rejected = []
    for case, actual in zip(catalog, observed):
        code = case["id"]
        require(
            code == f"{case['volume']}.{case['chapter']:02d}"
            and case["source"].startswith(f"https://lanselin.github.io/introbook_vol{case['volume']}/")
            and len(case["steps"]) >= 2
            and case["limit"]
            and case["goal"],
            code + " metadata",
        )
        compare(actual, case["expected"], code)
        key = next(iter(actual))
        try:
            compare({**actual, key: damage(actual[key])}, case["expected"], code)
        except ValueError:
            rejected.append(code)
        case["observed"] = actual
    require(rejected == ids, "Broken results accepted")
    scopes = dict(Counter(case["scope"] for case in catalog))
    result = dict(
        passed=True,
        chapters=33,
        volumes=[21, 12],
        negativeControls=len(rejected),
        scopes=scopes,
        inputs=source,
        catalogSHA256=digest(HERE / "catalog.json"),
        evidence={name: digest(path) for name, path in evidence.items()},
        cases=catalog,
    )
    (folder / "lessons.json").write_text(
        json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    )
    print("PASS 33 chapters / 33 negative controls", scopes)


if __name__ == "__main__":
    check(Path(sys.argv[1]))
