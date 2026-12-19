"""Re-evaluate saved UI results against book facts, source records and closed-form scores."""
from collections import Counter
from copy import deepcopy
from datetime import datetime
from math import sqrt
from pathlib import Path
from statistics import mean, stdev
import sys
from benchmark import check
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

SOURCES = ROOT / "assets/demo"
LEGACY = ROOT / "tests/reference/selection16-legacy.json"
FILES = ["selection16", "native-selection16", "web-selection16", "native-chapters", "web-chapters"]
IMAGES = ["data16-" + s + ".png" for s in ("indicator", "selection", "subset", "november")]


def features(name):
    return read(SOURCES / (name + ".geojson"))["features"]


def selections(record):
    # Vol. 1 §2.5, Fig. 2.25. Independently parse raw strings, without the SQL calculator.
    raw = features("Carjackings")
    keys = sorted(str(f["properties"]["ID"]) for f in raw
                  if datetime.strptime(f["properties"]["Date"], "%m/%d/%Y %I:%M:%S %p").month == 11)
    actual = record["november"]
    check(record["passed"] and len(raw) == 1412 and len(set(keys)) == len(keys) == 207
          and actual["keys"] == keys and sum(actual["bins"]) == 207, "November IDs or histogram")

    rows = {f["properties"]["CODE_DE"]: f["properties"] for f in features("Guerry")}
    low = {k for k, p in rows.items() if 12 <= p["Litercy"] <= 30}
    sub = {k for k in low if 5883 <= rows[k]["Crm_prs"] <= 18000}
    append = sub | {"75"}
    expected = dict(new=low, sub=sub, append=append, invert=rows.keys()-append, clear=set(),
                    fromEmpty=low, indicator=low, missing=rows.keys()-low, restore=low)
    for name, chosen in expected.items():
        bins = Counter(min(7, (rows[k]["Litercy"]-12)*8//62) for k in chosen)
        check(record["links"][name] == dict(keys=sorted(chosen), bins=[bins[i] for i in range(8)]),
              "Guerry link " + name)
    for name, members in [("indicator", rows), ("subset", low)]:
        check(sorted(record["report"][name]["records"]) ==
              [[k, k in low, 1 if k in low else None] for k in sorted(members)], name)
    return {k:len(v) for k,v in expected.items()}


def scores(record):
    # Vol. 2 §2.4. For two standardized positively correlated columns PC1/2
    # are the normalized sum and difference. Axis signs follow our UI convention.
    data = features("Chicago")
    fields = ["unemprt", "lt_high"]
    def standardize(field):
        values = [row["properties"][field] for row in data]
        m, s = mean(values), stdev(values)
        return [(v-m)/s for v in values]
    x, y = map(standardize, fields)
    check(sum(a*b for a,b in zip(x,y)) > 0 and len(data) == 77 and record["passed"], "Chicago fixture")
    expected = [((a+b)/sqrt(2), (a-b)/sqrt(2)) for a,b in zip(x,y)]
    errors = {}
    for method in ("pca", "mds"):
        entry, = [r for r in record["results"] if r["method"] == method]
        sm = entry["scoreMaps"]
        check(entry["fields"] == fields and entry["sample"] == "Chicago" and len(sm["pairs"]) == 77
              and all(len(p) == 2 for p in sm["pairs"]), "score map dimensions")
        error = max(abs(a-b) for p,q in zip(sm["pairs"],expected) for a,b in zip(p,q))
        check(error < 1e-10, method + " score error")
        check(sm["slot"] == (entry["clicked"]+1)%77, "second pick")
        for label, index in [("fromPlot", entry["clicked"]), ("fromScoreMap", sm["slot"])]:
            pick = entry[label]
            check(0 <= index < 77 and pick["keys"] == [str(data[index]["id"])]
                  and sum(pick["bins"]) == 1, method + " linked pick")
        errors[method] = error
    return errors


def verify(out):
    sql = read(out/"selection16.json")
    check(sql["passed"] and sql["rows"] == 100007 and sql["negative"] == 8
          and sql["reference"] == read(LEGACY) and sql["cases"] == sql["reference"]["cases"],
          "selection reference")
    desktop, web = [read(out/(host+"-selection16.json")) for host in ("native","web")]
    if "ui17" in web:
        check(web.pop("ui17") == read(out/"native-ui17.json"), "sample picker, calculator or table order")
    check(web == dict(desktop, byteIdentical=True), "selection hosts")
    links = selections(desktop)
    a,b = [read(out/(host+"-chapters.json")) for host in ("native","web")]
    errors = scores(a)
    check(errors == scores(b), "score error differs")
    for method in ("pca", "mds"):
        def result(obj):
            row, = [r for r in obj["results"] if r["method"] == method]
            return [row[k] for k in ("scoreMaps","fromPlot","fromScoreMap")]
        check(result(a) == result(b), "score map hosts")
    def reject(fn, record):
        try:
            fn(record)
        except ValueError:
            return
        raise ValueError("changed textbook result passed")
    bad = deepcopy(desktop)
    bad["november"]["keys"][0] = "wrong"
    reject(selections, bad)
    for key in ("scoreMaps", "fromScoreMap"):
        bad = deepcopy(a)
        pca = next(r for r in bad["results"] if r["method"]=="pca")
        if key == "scoreMaps":
            pca[key]["pairs"][4][1] += 0.01
        else:
            pca[key]["keys"] = ["wrong"]
        reject(scores, bad)
    print("PASS 207 November IDs, nine Guerry states, Chicago PCA/MDS, three negative controls", errors)
    return dict(passed=True, november=207, links=links, maxError=errors, negativeControls=3,
                reference=digest(LEGACY), evidence={k:digest(out/(k+".json")) for k in FILES},
                screenshots={k:digest(out/k) for k in IMAGES})


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    report = verify(folder)
    if sys.argv[2] == "save":
        save(folder/"book16.json", report)
    else:
        check(sys.argv[2] == "require" and report == read(folder/"book16.json"), "stale textbook evidence")
