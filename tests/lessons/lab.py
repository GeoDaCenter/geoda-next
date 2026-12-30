"""Classroom exercises over actual Core results. Python standard library only."""

import csv
import json
import math
from itertools import combinations
from pathlib import Path
from statistics import mean, stdev, pstdev, quantiles

HERE = Path(__file__).resolve().parent


def read(path):
    return json.loads(Path(path).read_bytes())


def components(ids, graph):
    left = set(ids)
    groups = []
    while left:
        frontier = [min(left)]
        members = set()
        while frontier:
            i = frontier.pop()
            if i in left:
                left.remove(i)
                members.add(i)
                frontier.extend(graph[i])
        groups.append(members)
    return groups


def center(feature):
    lon, lat = [], []

    def visit(a):
        if isinstance(a[0], list):
            for b in a:
                visit(b)
        else:
            lon.append(a[0])
            lat.append(a[1])

    visit(feature["geometry"]["coordinates"])
    return [math.radians((max(v) + min(v)) / 2) for v in (lon, lat)]


def correlogram(points, values):
    bins = [[], [], []]
    m, sd = mean(values), pstdev(values)
    for i, j in combinations(range(len(points)), 2):
        a, b = points[i]
        c, d = points[j]
        hav = math.sin((b - d) / 2) ** 2 + math.cos(b) * math.cos(d) * math.sin((a - c) / 2) ** 2
        km = 12742.0176 * math.asin(math.sqrt(hav))
        bins[min(2, int(km / 200))].append((values[i] - m) * (values[j] - m) / sd**2)
    return {"对数": list(map(len, bins)), "相关": list(map(mean, bins))}


def density():
    with (HERE / "data/spirals.csv").open() as f:
        points = [(float(p["x"]), float(p["y"])) for p in csv.DictReader(f)]
    graph = [[j for j, b in enumerate(points) if math.dist(a, b) <= 0.16] for a in points]
    core = [i for i, g in enumerate(graph) if len(g) >= 4]
    sizes = sorted(map(len, components(core, graph)))
    return {"核心点": len(core), "分组人数": sizes, "未分组": len(graph) - len(core)}


def exploratory_lessons(core, reports):
    g = read("assets/demo/Guerry.geojson")["features"]

    def column(name):
        return [f["properties"][name] for f in g]

    keys = column("CODE_DE")
    idx = list(map(keys.index, ["01", "02", "75"]))
    queen = core["queen"]
    if queen["keys"] != keys:
        raise ValueError("Guerry key order")
    graph = [[keys.index(k) for k in row] for row in core["guerry"]["neighbors"]]
    q = queen["stats"]
    x, y = column("Litercy"), column("Crm_prs")
    u = q["z"]
    v = [(value - mean(y)) / stdev(y) for value in y]
    lag = [(value - mean(y)) / stdev(y) for value in core["crimeLag"]]
    biv = [a * b for a, b in zip(u, lag)]
    reverse = sum(a * b for a, b in zip(v, q["lag"]))
    joins = [sum(x[j] >= 54 for j in row) if x[i] >= 54 else 0 for i, row in enumerate(graph)]
    knn = core["knn"]["weights"]
    gal = knn["gal"].splitlines()
    near = {row.split()[0]: adj.split() for row, adj in zip(gal[1::2], gal[2::2])}
    donations = column("Donatns")
    lo, _, hi = quantiles(donations, method="inclusive")
    fence = hi + 1.5 * (hi - lo)
    counties = [f["properties"] for f in read(HERE / "data/sids.geojson")["features"]]
    rates = core["rates"]
    if rates["keys"] != [r["fips"] for r in counties]:
        raise ValueError("County key order")
    pooled = 1000 * sum(r["sid74"] for r in counties) / sum(r["bir74"] for r in counties)
    delta = [b - a for a, b in zip(rates["a"], rates["b"])]
    cp = {v["label"]: v for v in reports["verified"]["checkpoints"]}
    proj, reference_report, model_report = (reports[k] for k in ("m3", "m4", "m5"))
    cases = reference_report["cases"]
    links = model_report["selectedKeys"]
    return [
        {"CODE_DE": cp["map Paris"]["keys"], "直方图计数": sum(cp["map Paris"]["bins"])},
        {"范围": sorted(cp["table Shift range"]["keys"]), "撤销后": cp["undo"]["keys"]},
        {
            "行数": proj["rows"],
            "图层往返": proj["roundTripBytesExact"],
            "投影误差低于 1e-10 度": 0 <= proj["maxProjectionErrorDegrees"] < 1e-10,
            "叠加像素检查": len(set(proj["pixelChecks"])),
        },
        {"断点": cp["theme equal"]["breaks"]},
        {"上界": fence, "CODE_DE": [k for k, t in zip(keys, donations) if t > fence]},
        {"总体率": pooled, "县均值": mean(rates["a"]), "断点": rates["theme"]["breaks"]},
        {"五数": reports["native-models"]["box"], "选区": links["box"]},
        {"平行坐标": links["pcp"], "矩阵": links["matrix"], "反向联动": model_report["reverseLinks"]},
        {
            "上升": sum(v > 0 for v in delta),
            "持平": delta.count(0),
            "下降": sum(v < 0 for v in delta),
            "平均变化": mean(delta),
        },
        {
            "Queen": cases["queen"]["links"],
            "Rook": cases["rook"]["links"],
            "01": core["guerry"]["neighbors"][0],
        },
        {"有向边": knn["links"], "01": near["01"], "02": near["02"]},
        {"邻居均值": [core["guerry"]["lag"][i] for i in idx]},
        {"I": cases["queen"]["moran"], "伪 p": cases["queen"]["globalP"]},
        {"正向": sum(biv) / (len(u) - 1), "反向": reverse / (len(u) - 1)},
        correlogram(list(map(center, g)), x),
        {
            "不显著、高高、低低": cases["queen"]["clusters"][:3],
            "选区": reference_report["selectionCounts"]["significance"],
        },
        {"局部 Geary": [mean((u[i] - u[j]) ** 2 for j in graph[i]) for i in idx]},
        {"局部乘积": [biv[i] for i in idx]},
        {
            "无向边": sum(joins) // 2,
            "最大值": max(joins),
            "CODE_DE": [k for k, j in zip(keys, joins) if j == max(joins)],
        },
        density(),
        {
            "原始": sum(p <= 0.05 for p in q["p"]),
            "校正后": sum(p <= 0.05 / len(keys) for p in q["p"]),
            "最小可达 p": 1 / (queen["config"]["permutations"] + 1),
        },
    ]


def connected_cut(graph, income):
    # Exact single linkage on adjacent regions, ties by original endpoint slots.
    groups = [{i} for i in range(len(graph))]
    edges = sorted(
        (abs(income[i] - income[j]), i, j) for i, row in enumerate(graph) for j in row if j > i
    )
    for _, i, j in edges:
        a, b = (next(g for g in groups if u in g) for u in [i, j])
        if a is b:
            continue
        groups.remove(b)
        a.update(b)
        if len(groups) == 3:
            return sorted(groups, key=min)
    raise ValueError("Cannot form three connected regions")


def move(groups, graph, z):
    # The change in WSS for moving a point follows from the two centers.
    def distance(i, g):
        mu = [mean(v[j] for j in g) for v in zip(*z)]
        return math.dist(mu, z[i]) ** 2

    choices = []
    for src in groups:
        for i in src:
            if len(components(src - {i}, graph)) != 1:
                continue
            for dst in groups:
                if dst != src and dst.intersection(graph[i]):
                    gain = distance(i, src) * len(src) / (len(src) - 1) - distance(i, dst) * len(
                        dst
                    ) / (len(dst) + 1)
                    choices.append((gain, i))
    gain, i = max(choices)
    return {"可行移动": len(choices), "最佳行": str(i + 1), "平方和降幅": gain}


def clustering_lessons(core, reports):
    c = read("assets/demo/Chicago.geojson")["features"]
    keys = core["keys"]
    if keys != [str(f["id"]) for f in c]:
        raise ValueError("Chicago key order")
    graph = [[keys.index(k) for k in row] for row in core["chicago"]["neighbors"]]

    def col(name):
        return [f["properties"][name] for f in c]

    values = [col("unemprt"), col("lt_high")]
    z = list(zip(*[[(t - mean(v)) / stdev(v) for t in v] for v in values]))
    n = len(z)
    r = abs(sum(a * b for a, b in z) / (n - 1))
    distances = [[math.dist(a, b) for b in z] for a in z]
    mu = [mean(d * d for d in row) for row in distances]
    grand = mean(mu)

    def gram(i, j):
        return (mu[i] + mu[j] - grand - distances[i][j] ** 2) / 2

    error = max(
        abs(gram(i, i) + gram(j, j) - 2 * gram(i, j) - distances[i][j] ** 2)
        for i, j in combinations(range(n), 2)
    )

    def perplexity(sigma):
        raw = [math.exp(-0.5 * (d / sigma) ** 2) for d in distances[0][1:]]
        p = [v / sum(raw) for v in raw]
        return 2 ** (-sum(t * math.log2(t) for t in p))

    def result(name):
        values = reports["m5"]["cases"][name]
        return {
            "各组人数": values["sizes"],
            "组内平方和": values["withinSS"],
            "首组人数": len(reports["m5"]["selectedKeys"][name]),
        }

    k, w = core["means"]["labels"], core["ward"]["labels"]
    groups = [{i for i, t in enumerate(k) if t == g} for g in dict.fromkeys(k)]

    def cuts(region):
        return sum(j not in region for i in region for j in graph[i])

    sizes = [list(map(len, components(g, graph))) for g in groups]
    regions = connected_cut(graph, col("medinc"))
    comparisons = [(k[i] == k[j], w[i] == w[j]) for i, j in combinations(range(n), 2)]
    diff = sum(a != b for a, b in comparisons)
    observed = 1 - diff / len(comparisons)
    p, q = map(mean, zip(*comparisons))
    chance = p * q + (1 - p) * (1 - q)
    return [
        {
            "均值": list(map(mean, values)),
            "标准差": list(map(stdev, values)),
            "总平方和": core["ward"]["total"],
        },
        {"特征值": [1 + r, 1 - r], "第一主成分占比": (1 + r) / 2},
        {
            "迹": sum(gram(i, i) for i in range(n)),
            "前两行距离": distances[0][1],
            "重构误差低于 1e-10": error < 1.0e-10,
        },
        {"困惑度": list(map(perplexity, [0.5, 1]))},
        result("ward"),
        result("kmeans"),
        {"代表行": [keys[min(g, key=lambda i: sum(distances[i][j] for j in g))] for g in groups]},
        {
            "切边": sum(map(cuts, groups)) // 2,
            "Ncut": sum(cuts(g) / sum(len(graph[i]) for i in g) for g in groups),
        },
        {"连通块": list(map(len, sizes)), "最大块": list(map(max, sizes))},
        {"组人数": list(map(len, regions)), "切边": sum(map(cuts, regions)) // 2},
        move(regions, graph, z),
        {"分歧对": diff, "Rand": observed, "ARI": (observed - chance) / (1 - chance)},
    ]
