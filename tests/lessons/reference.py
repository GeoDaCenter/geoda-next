"""Optional offline regeneration. Never read GeoDa Next outputs here."""

import csv
import json
from pathlib import Path
import re
import sys

import numpy as np
from scipy.spatial.distance import cdist
from scipy.sparse.csgraph import connected_components, minimum_spanning_tree
from scipy.stats import entropy
import shapely

here = Path(__file__).resolve().parent


def read(p):
    return json.loads(Path(p).read_bytes())


legacy = read(here.parent / "reference/guerry-legacy.json")["cases"]
chi = read(here.parent / "reference/chicago-legacy.json")
g, c, s = (
    read(path)["features"]
    for path in [
        "assets/demo/Guerry.geojson",
        "assets/demo/Chicago.geojson",
        here / "data/sids.geojson",
    ]
)


def column(src, name):
    return np.array([r["properties"][name] for r in src])


keys = column(g, "CODE_DE")
x, y = column(g, "Litercy"), column(g, "Crm_prs")
q = legacy["queen"]
assert keys.tolist() == q["keys"]
adj = np.array([[key in row for key in keys] for row in q["neighbors"]])
w = adj / adj.sum(1)[:, None]


def z(a):
    return (a - a.mean(0)) / a.std(0, ddof=1)


u, v = z(x), z(y)
chosen = np.where(np.isin(keys, ["01", "02", "75"]))[0]
bounds = np.array([shapely.geometry.shape(f["geometry"]).bounds for f in g])
lon, lat = np.deg2rad((bounds[:, :2] + bounds[:, 2:]) / 2).T
unit = np.c_[np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)]
dist = np.arccos(np.clip(unit @ unit.T, -1, 1)) * 6371.0088
nearest = [sorted(keys[row]) for row in np.argsort(dist, axis=1)[:2, 1:5]]
a, b = np.triu_indices(len(x), 1)
corr = np.outer((x - x.mean()) / x.std(), (x - x.mean()) / x.std())[a, b]
bins = np.digitize(dist[a, b], [200, 400])
t = column(g, "Donatns")
lo, hi = np.quantile(t, [0.25, 0.75])
fence = hi + 1.5 * (hi - lo)
a, b = (column(s, "sid" + j) * 1000 / column(s, "bir" + j) for j in ["74", "79"])
binary = (x >= 54).astype(int)
joins = binary * (adj @ binary)
spiral = np.loadtxt(here / "data/spirals.csv", delimiter=",", skiprows=1)[:, 1:3]
dense = cdist(spiral, spiral) <= 0.16
core = dense.sum(1) >= 4


def components(m):
    return connected_components(m, directed=False)[1]


dbscan = np.bincount(components(dense[core, :][:, core]))
p = np.array(q["stats"]["p"])
first_three_keys = sorted(keys[np.argsort(x, kind="stable")[:3]])
expect = [
    {"CODE_DE": ["75"], "直方图计数": 1},
    {"范围": first_three_keys, "撤销后": [keys[np.argmin(x)]]},
    {"行数": len(g), "图层往返": True, "投影误差低于 1e-10 度": True, "叠加像素检查": 12},
    {"断点": np.linspace(y.min(), y.max(), 5)[1:-1]},
    {"上界": fence, "CODE_DE": keys[t > fence]},
    {
        "总体率": np.average(a, weights=column(s, "bir74")),
        "县均值": a.mean(),
        "断点": np.quantile(a, [0.25, 0.5, 0.75], method="inverted_cdf"),
    },
    {"五数": chi["box"], "选区": ["1"]},
    {"平行坐标": ["1"], "矩阵": ["1"], "反向联动": True},
    {"上升": sum(b > a), "持平": sum(b == a), "下降": sum(b < a), "平均变化": (b - a).mean()},
    {"Queen": adj.sum(), "Rook": sum(map(len, legacy["rook"]["neighbors"])), "01": q["neighbors"][0]},
    {"有向边": 4 * len(x), "01": nearest[0], "02": nearest[1]},
    {"邻居均值": (w @ x)[chosen]},
    {"I": q["stats"]["moran"], "伪 p": q["stats"]["global_p"]},
    {"正向": u @ w @ v / (len(x) - 1), "反向": v @ w @ u / (len(x) - 1)},
    {"对数": np.bincount(bins), "相关": [corr[bins == i].mean() for i in range(3)]},
    {"不显著、高高、低低": np.bincount(q["stats"]["cluster"])[:3], "选区": 1},
    {"局部 Geary": (w * (u[:, None] - u) ** 2).sum(1)[chosen]},
    {"局部乘积": (u * (w @ v))[chosen]},
    {"无向边": joins.sum() // 2, "最大值": joins.max(), "CODE_DE": keys[joins == joins.max()]},
    {"核心点": core.sum(), "分组人数": sorted(dbscan), "未分组": sum(~core)},
    {"原始": sum(p <= 0.05), "校正后": sum(p <= 0.05 / len(p)), "最小可达 p": 0.001},
]
features = np.c_[column(c, "unemprt"), column(c, "lt_high")]
n = len(c)
data = z(features)
d = cdist(data, data)
ev = np.linalg.svd(data, compute_uv=False) ** 2 / (n - 1)


def parts(labels):
    return sorted([np.flatnonzero(labels == i) for i in np.unique(labels)], key=min)


means, ward = (np.array(chi[key]) for key in ["kmeans", "ward"])
groups = parts(means)


def ss(gs):
    return sum((data[group].var(0) * len(group)).sum() for group in gs)


def summary(labels):
    gs = parts(labels)
    return {"各组人数": list(map(len, gs)), "组内平方和": ss(gs), "首组人数": len(gs[0])}


geom = np.array([shapely.geometry.shape(f["geometry"]) for f in c])
# Queen adjacency via coincident vertices, independent of Rust index construction.
vertices = [set(map(tuple, shapely.get_coordinates(p))) for p in geom]
W = np.array(
    [[i != j and not x.isdisjoint(y) for i, x in enumerate(vertices)] for j, y in enumerate(vertices)]
)
assert W.sum() == 394
same = means[:, None] == means
degree = W.sum(axis=1)
cut = W & ~same
parts_per_group = [np.bincount(components(W[g, :][:, g])) for g in groups]
income = column(c, "medinc")
costs = np.abs(income[:, None] - income) * W
assert np.all(costs[W] > 0)
# Remove the two most costly tree edges. A tie at the cut needs a declared convention.
tree = minimum_spanning_tree(costs).toarray()
assert np.sum(tree > 0) == n - 1 and sorted(tree.flat)[-3] < sorted(tree.flat)[-2]
tree[tree >= sorted(tree.flat)[-2]] = 0
regions = components(tree)
regional = parts(regions)
moves = []
for i in range(n):
    for to in np.unique(regions[W[i]]):
        if to == regions[i]:
            continue
        trial = regions.copy()
        trial[i] = to
        new = parts(trial)
        if len(new) == 3 and all(components(W[g, :][:, g]).max() == 0 for g in new):
            moves.append((ss(regional) - ss(new), i))
best, index = max(moves)


def pairs(m):
    return m * (m - 1) / 2


N = pairs(n)
agree = sum(pairs(sum((ward == a) & (means == b))) for a in set(ward) for b in set(means))
A, B = (sum(pairs(len(g)) for g in parts(v)) for v in [ward, means])
diff = A + B - 2 * agree
expect += [
    {"均值": features.mean(0), "标准差": features.std(0, ddof=1), "总平方和": (data**2).sum()},
    {"特征值": ev, "第一主成分占比": ev[0] / ev.sum()},
    {"迹": (data**2).sum(), "前两行距离": d[0, 1], "重构误差低于 1e-10": True},
    {"困惑度": [np.exp(entropy(np.exp(-(d[0, 1:] ** 2) / (2 * sigma**2)))) for sigma in [0.5, 1.0]]},
    summary(ward),
    summary(means),
    {"代表行": [str(1 + g[d[g, :][:, g].sum(1).argmin()]) for g in groups]},
    {"切边": cut.sum() // 2, "Ncut": sum(cut[g].sum() / degree[g].sum() for g in groups)},
    {"连通块": list(map(len, parts_per_group)), "最大块": list(map(max, parts_per_group))},
    {"组人数": list(map(len, regional)), "切边": np.sum(W & (regions[:, None] != regions)) // 2},
    {"可行移动": len(moves), "最佳行": str(index + 1), "平方和降幅": best},
    {"分歧对": int(diff), "Rand": 1 - diff / N, "ARI": (agree - A * B / N) / ((A + B) / 2 - A * B / N)},
]


def plain(v):
    if isinstance(v, dict):
        return {k: plain(t) for k, t in v.items()}
    if isinstance(v, (list, np.ndarray)):
        return [plain(t) for t in v]
    if isinstance(v, np.generic):
        return plain(v.item())
    return round(v, 8) if isinstance(v, float) else v


# Verify the complete ordered chapter numbers, excluding prefatory and reference material.
chapters = {}
for vol, count in [(1, 21), (2, 12)]:
    html = (Path(sys.argv[1]) / f"{vol}.html").read_text()
    items = re.findall(r'class="chapter" data-level="(\d+)" data-path="([^"]+)"', html)
    assert [int(i) for i, _ in items] == list(range(1, count + 1))
    chapters.update(
        {
            f"{vol}.{int(i):02d}": f"https://lanselin.github.io/introbook_vol{vol}/" + page
            for i, page in items
        }
    )
rows = list(csv.reader((here / "chapters.tsv").read_text().splitlines(), delimiter="\t"))
assert [r[0] for r in rows] == list(chapters) and len(expect) == len(rows)
catalog = []
for (code, src, scope, title, goal, one, two, limit), result in zip(rows, expect):
    v, k = map(int, code.split("."))
    catalog.append(
        dict(
            id=code,
            volume=v,
            chapter=k,
            title=title,
            goal=goal,
            data=src,
            steps=[one, two],
            source=chapters[code],
            scope=scope,
            limit=limit,
            expected=plain(result),
        )
    )
print(json.dumps(catalog, indent=2, ensure_ascii=False, allow_nan=False))
