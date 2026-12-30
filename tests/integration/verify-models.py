"""M5 numerical gate. Compare actual host output with the original Chicago runs."""
from copy import deepcopy
import hashlib
from itertools import combinations
import json
import math
from pathlib import Path
import statistics
import sys

REF = Path(__file__).resolve().parents[1] / "reference"
SAMPLE = (REF.parents[1] / "assets/demo/Chicago.geojson").read_bytes()
ROWS = [item["properties"] for item in json.loads(SAMPLE)["features"]]
OLD = json.loads((REF / "chicago-legacy.json").read_bytes())
ML = json.loads((REF / "chicago-ml.json").read_bytes())
N = 77
K = 3
PREDICTORS = ["unemprt", "lt_high"]
SPATIAL = {"lag": "W_medinc", "error": "lambda"}


def require(ok, context):
    if not ok:
        raise ValueError(context)


def number(value, key):
    require(type(value) in (int, float) and math.isfinite(value), f"{key}: invalid number {value!r}")
    return value


def close(key, actual, expected, rel=1e-10, absolute=1e-10):
    a, b = number(actual, key), number(expected, key)
    require(math.isclose(a, b, rel_tol=rel, abs_tol=absolute), f"{key}: {a} vs {b}")
    return abs(a-b)


def vector(values, n, key):
    require(isinstance(values, list) and len(values) == n, f"{key}: expected {n} numbers")
    for value in values:
        number(value, key)
    return values


def regression(result, model, values):
    """Canonicalize by name. A reverse click order in the dialog is equivalent."""
    prefix = model + "."
    spatial = model in SPATIAL
    names = ["CONSTANT", *PREDICTORS] + ([SPATIAL[model]] if spatial else [])
    require(result["model"] == model and result["y"] == "medinc", model + " response")
    require(sorted(result["x"]) == sorted(PREDICTORS), model + " predictors")
    require(result["names"] == ["CONSTANT", *result["x"], *names[3:]], model + " names")
    require(result["n"] == N and result["links"] == OLD["edges"][0], model + " sample")
    df = N - 3 - int(model == "lag")
    require(result["df"] == df, model + " degrees of freedom")
    maxima = {}

    # The original spatial optimizer stops earlier than the independent ML fit.
    # Probability tails use approximate C++ CDFs. Near zero use absolute error.
    def compare(field, value, target, group, rel=None, absolute=None):
        key = prefix + field
        values[key] = value
        err = close(key, value, target, (1e-6 if spatial else 1e-10) if rel is None else rel,
                    (1e-7 if field.endswith(".p") else 1e-9) if absolute is None else absolute)
        maxima[group] = max(maxima.get(group, 0), err)

    ml_fields = {}
    for field in ("beta", "se", "stat", "p"):
        vector(result[field], len(names), prefix + field)
    for j, name in enumerate(names):
        slot = result["names"].index(name)
        target = OLD[prefix + f"coef{j}"]
        for idx, field in enumerate(("beta", "se", "stat", "p")):
            value = result[field][slot]
            compare(name + "." + field, value, target[idx], "probability" if field == "p" else field)
            if j == 3 and field == "beta":
                maxima["spatialParameter"] = abs(value - target[idx])
            if spatial and field in ("beta", "se"):
                alias = {"CONSTANT": "constant", "W_medinc": "rho"}.get(name, name)
                ml_fields[("se_" if field == "se" else "") + alias] = value
        require(result["se"][slot] > 0 and 0 <= result["p"][slot] <= 1, name + " uncertainty")
        close(prefix + name + ".ratio", result["stat"][slot], result["beta"][slot] / result["se"][slot])

    summary = vector(OLD[prefix + "summary"], 5, model + " reference")
    for field, expected in zip(("r2", "loglik", "sigma2", "aic", "bic"), summary):
        compare(field, result[field], expected, field)
    if spatial:
        ml_fields.update(log_likelihood=result["loglik"], sigma2=result["sigma2"], r_squared=result["r2"])
        require(ml_fields.keys() == ML[model].keys(), model + " ML fields")
        for key, val in ml_fields.items():
            close(prefix + "independent." + key, val, ML[model][key])

    for field in ("fitted", "residuals", "pred_error"):
        vector(result[field], N, prefix + field)
        if field != "pred_error":
            vector(OLD[prefix + field], N, prefix + field + " reference")
    for i, row in enumerate(ROWS):
        for field in ("fitted", "residuals"):
            # These sample columns are incomes in dollars. Compare absolute error
            # even when the estimated residual is close to zero.
            compare(f"{field}[{i}]", result[field][i], OLD[prefix + field][i], field,
                    rel=0, absolute=0.01 if spatial else 1e-8)
        pred = result["pred_error"][i]
        close(prefix + f"prediction[{i}]", result["fitted"][i] + pred, row["medinc"])
        values[prefix + f"pred_error[{i}]"] = pred
    sse = math.fsum(v*v for v in result["residuals"])
    close(prefix + "sse", result["sse"], sse)
    close(prefix + "ml_sigma2", result["ml_sigma2"], sse/N)
    close(prefix + "sigma2", result["sigma2"], sse/(N if spatial else df))
    close(prefix + "adjusted_r2", result["adjusted_r2"], 1-(1-result["r2"])*(N-1)/df)
    values.update({prefix + key: result[key] for key in ("sse", "ml_sigma2", "adjusted_r2", "condition")})

    tests = {t["id"]: t for t in result["diagnostics"]}
    expected = {"bp", "lr"} if spatial else {
        "f", "jb", "bp", "kb", "white", "moran", "lmlag", "rlmlag", "lmerr", "rlmerr", "sarma"
    }
    require(len(tests) == len(result["diagnostics"]) and tests.keys() == expected, model + " diagnostic set")
    if not spatial:
        cond, f, prob, adj, rss = OLD["ols.other"]
        compare("condition", result["condition"], cond, "condition")
        compare("adjusted_r2", result["adjusted_r2"], adj, "adjusted_r2")
        compare("sse", result["sse"], rss, "sse")
    for key, test in tests.items():
        if key == "f":
            require(test["df"] == f"2, {df}", "F degrees of freedom")
            stat, p = f, prob
        else:
            count, stat, p = OLD[prefix + key]
            if key == "moran":
                compare("moran.I", test["value"], count, "moran")
            else:
                require(test["df"] == count, prefix + key + " df")
        compare(key + ".stat", test["stat"], stat, "diagnostics")
        compare(key + ".p", test["p"], p, "probability", rel=0, absolute=1e-7)
        require(0 <= test["p"] <= 1, prefix + key + " probability")
    return dict(r2=result["r2"], loglik=result["loglik"], diagnostics=len(tests),
                coefficients=dict(zip(result["names"], result["beta"])), maxAbsError=maxima)


def partition(labels):
    """Return source slot groups, independent of label numbering."""
    groups = {}
    for i, label in enumerate(labels):
        groups.setdefault(label, []).append(i)
    return list(groups.values())


def ward(merges, groups, z, values):
    """Check the hierarchical tree and the cost of each reported merge."""
    require(len(merges) == N - 1, "Ward tree length")
    nodes = {i: [i] for i in range(N)}
    last = 0
    for step, (a, b, cost) in enumerate(merges):
        require(type(a) is int and type(b) is int and a != b and a in nodes and b in nodes,
                f"Ward merge {step}")
        left, right = nodes.pop(a), nodes.pop(b)
        members = left + right
        nodes[N + step] = members
        d2 = sum((statistics.fmean(col[i] for i in left) -
                  statistics.fmean(col[i] for i in right))**2 for col in z)
        close(f"Ward cost {step}", cost, 2 * len(left)*len(right)/len(members) * d2)
        require(cost >= last - 1e-10, f"Ward inversion {step}")
        last = cost
        values[f"ward.merge[{step}]"] = cost
        if len(nodes) == K:
            require(sorted(sorted(v) for v in nodes.values()) == groups, "Ward cut differs from labels")


def clustering(result, method, values):
    require(result["model"] == method and result["n"] == N and result["k"] == K, method + " dimensions")
    require(sorted(result["x"]) == sorted(PREDICTORS), method + " predictors")
    if method == "kmeans":
        require((result["seed"], result["starts"], result["max_iterations"]) == (12345, 150, 1000),
                "K-Means seed and starts")
    labels = vector(result["labels"], N, method + " labels")
    require(all(type(i) is int for i in labels) and set(labels) == {1, 2, 3}, method + " label domain")
    legacy = vector(OLD[method], N, method + " original")
    for i, j in combinations(range(N), 2):
        require((labels[i] == labels[j]) == (legacy[i] == legacy[j]), f"{method} co-membership {i}, {j}")
    groups = partition(labels)
    # Independently standardize both original fields using the sample SD.
    raw = [[row[name] for row in ROWS] for name in PREDICTORS]
    z = []
    for col in raw:
        mean, sd = statistics.fmean(col), statistics.stdev(col)
        z.append([(v-mean)/sd for v in col])
    if method == "ward":
        ward(result["merges"], groups, z, values)
    else:
        require(result["merges"] == [], "K-Means cannot have a tree")
    for key in ("groups", "sizes", "centers"):
        require(len(result[key]) == K, method + " " + key)
    within = 0
    errors = []
    for j, members in enumerate(groups):
        slot = labels[members[0]] - 1
        require(result["sizes"][slot] == len(members), method + " sizes")
        centers = vector(result["centers"][slot], len(raw), method + " center")
        wss = 0
        for name, col, scaled in zip(PREDICTORS, raw, z):
            key = f"{method}.center[{j}].{name}"
            values[key] = centers[result["x"].index(name)]
            close(key, values[key], statistics.fmean(col[i] for i in members))
            mu = statistics.fmean(scaled[i] for i in members)
            wss += math.fsum((scaled[i]-mu)**2 for i in members)
        key = f"{method}.within[{j}]"
        values[key] = result["groups"][slot]
        errors.append(close(key, values[key], wss))
        within += wss
    total = len(raw)*(N-1)
    for key, target in dict(total=total, within=within, between=total-within, ratio=1-within/total).items():
        close(method + "." + key, result[key], target)
        values[method + "." + key] = result[key]
    return dict(sizes=list(map(len, groups)), withinSS=within, maxClusterSSError=max(errors),
                matchingPairs=math.comb(N, 2))


def verify_extensions(host, values):
    references = json.loads((REF / "spreg-spatial-estimators.json").read_bytes())["samples"]["Chicago"]
    extended = json.loads((REF / "spreg-gmm.json").read_bytes())["samples"]["Chicago"]
    require(extended["sha256"] == OLD["sha256"], "GMM sample")
    tolerances = json.loads((REF / "regression-tolerances.json").read_bytes())
    require(references["sha256"] == OLD["sha256"], "Phase 2 sample")
    cases = {k: references["cases"][k] for k in ("slx", "tsls", "gm_lag")}
    cases.update({k.lower(): v for k, v in extended["cases"].items()})
    require(len(cases) == 16, "Incomplete IV and GMM coverage")
    for model, expected in cases.items():
        gmm = "e_filtered" in expected["numbers"]
        limits = tolerances["gmm" if gmm else "phase2"]
        out = host[model]
        rendered = host["phase2"][model]
        require(out["names"] == expected["names"] and out.get("instruments") == expected["instruments"],
                model + " coefficient and instrument names")
        require([row[0] for row in rendered["coefficients"]] == out["names"], model + " rendered names")
        for (_, displayed), beta in zip(rendered["coefficients"], out["beta"]):
            close(model + " rendered beta", displayed, beta, rel=1e-5, absolute=1e-10)

        def check(key, actual, target):
            if isinstance(target, list):
                require(isinstance(actual, list) and len(actual) == len(target), key + " shape")
                for i, (a, b) in enumerate(zip(actual, target)):
                    check(f"{key}[{i}]", a, b)
            else:
                error = abs(number(actual, key) - number(target, key))
                require(error <= absolute + limits["rtol"] * abs(target), key)
                values[key] = actual

        for key, target in expected["numbers"].items():
            rows = ("fitted", "residuals", "predy", "pred_error", "e_filtered")
            absolute = limits["row_atol" if gmm and key in rows else "atol"]
            if key == "ak":
                ak, = [d for d in out["diagnostics"] if d["id"] == "ak"]
                actual = [ak["stat"], ak["p"]]
            elif key == "first_stage":
                actual = [[d["stat"], d["p"]] for d in out["diagnostics"] if d["id"].startswith("first_stage_")]
            else:
                actual = out[key]
            check(f"{model}.{key}", actual, target)


def evaluate(host):
    values = {}
    verify_extensions(host, values)
    cases = {model: regression(host[model], model, values) for model in ("ols", "lag", "error")}
    for method in ("kmeans", "ward"):
        cases[method] = clustering(host[method], method, values)
    for key, n in (("box", 5), ("lowess", N)):
        actual, expected = vector(host[key], n, key), vector(OLD[key], n, key + " reference")
        errors = []
        for i, val in enumerate(actual):
            name = f"{key}[{i}]"
            errors.append(close(name, val, expected[i], rel=0, absolute=0 if key == "box" else 1e-8))
            values[name] = val
        cases[key] = dict(count=n, maxAbsError=max(errors))
    return cases, values


def compare(native, web):
    cases, a = evaluate(native)
    other, b = evaluate(web)
    require(a.keys() == b.keys(), "Desktop/Web fields")
    for name in ("ols", "lag", "error"):
        cases[name]["maxAbsError"] = {
            k: max(v, other[name]["maxAbsError"][k]) for k, v in cases[name]["maxAbsError"].items()
        }
    for key in ("box", "lowess"):
        cases[key]["maxAbsError"] = max(cases[key]["maxAbsError"], other[key]["maxAbsError"])
    for key in ("kmeans", "ward"):
        cases[key]["maxClusterSSError"] = max(cases[key]["maxClusterSSError"], other[key]["maxClusterSSError"])
    for key, value in a.items():
        close("Desktop/Web " + key, value, b[key], rel=1e-10, absolute=1e-8)
    return dict(cases=cases, numericFields=len(a), hostMaxAbsError=max(abs(a[k]-b[k]) for k in a),
                hostMaxScaledError=max(abs(a[k]-b[k])/max(1, abs(a[k])) for k in a))


def controls(native, web):
    # Mutate BOTH hosts, so agreement alone cannot pass these controls.
    changes = {
        "missing diagnostic": ("ols", "diagnostics", None, None),
        "ML coefficient": ("lag", "beta", 3, 0.4),
        "uncertainty": ("error", "se", 0, 4834),
        "incomplete residuals": ("ols", "residuals", None, None),
        "predicted row": ("error", "fitted", 0, 0),
        "partition": ("kmeans", "labels", 0, None),
        "wrong WSS": ("ward", "groups", 0, 0),
        "broken dendrogram": ("ward", "merges", None, None),
        "hinge": ("box", None, 1, 0),
        "null smooth": ("lowess", None, 2, None),
    }
    for label, (method, field, index, new) in changes.items():
        a, b = deepcopy(native), deepcopy(web)
        for h in (a, b):
            target = h[method] if field is None else h[method][field]
            if index is None:
                target.pop()
            elif field == "labels":
                target[index] = target[index] % K + 1
            else:
                target[index] = new
        try:
            compare(a, b)
        except ValueError:
            continue
        raise ValueError("Failed to reject " + label)
    return list(changes)


def main(folder):
    require(hashlib.sha256(SAMPLE).hexdigest() == OLD["sha256"], "Wrong Chicago sample")
    require(len(ROWS) == N and OLD["edges"] == [394], "Unexpected reference dimensions")
    native, web = [json.loads((folder / f"{host}-models.json").read_bytes()) for host in ("native", "web")]
    result = compare(native, web)
    # A cosmetic relabeling must pass with summaries reordered consistently.
    relabeled = deepcopy(web)
    for method in ("kmeans", "ward"):
        r = relabeled[method]
        r["labels"] = [K + 1 - label for label in r["labels"]]
        for key in ("groups", "centers", "sizes"):
            r[key].reverse()
    compare(native, relabeled)
    result.update(negativeControls=controls(native, web), rows=N, links=394, revision=OLD["revision"],
                  sha256=OLD["sha256"], numericPass=True)
    (folder / "models.json").write_text(json.dumps(result, indent=2, allow_nan=False) + "\n")
    print(f"PASS M5 numerical gate · {result['numericFields']} fields, 77 rows, "
          f"{len(result['negativeControls'])} negative controls")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
