"""M4 entry gate. Compare both runtimes to raw Guerry boundaries and exact arithmetic."""
from decimal import Decimal
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path
import sys


SOURCE = Path(__file__).resolve().parents[2] / "assets/demo/Guerry.geojson"
SOURCE_SHA256 = "ef7fc14135c2ad912d57925274357ff0839b055caa383c5ccc60570493597cbc"
TOLERANCE = 1e-12


def boundaries(geometry):
    """Include holes and all parts. Count a complete edge in either direction."""
    vertices, edges = set(), set()
    if geometry["type"] not in ("Polygon", "MultiPolygon"):
        raise ValueError("Expected polygon geometry")
    parts = geometry["coordinates"]
    if geometry["type"] == "Polygon":
        parts = [parts]
    for part in parts:
        for ring in part:
            points = list(map(tuple, ring))
            if len(points) < 4 or points[0] != points[-1]:
                raise ValueError("Invalid Guerry ring")
            vertices.update(points)
            edges.update(frozenset((a, b)) for a, b in zip(points, points[1:]) if a != b)
    return vertices, edges


def reference(shapes, keys, values):
    # Pairwise intersections keep the source order and count each neighbor once.
    rows = [[j for j, b in enumerate(shapes) if i != j and not a.isdisjoint(b)]
            for i, a in enumerate(shapes)]
    degrees = list(map(len, rows))
    if sum(degrees) != 420 or min(degrees) != 2 or max(degrees) != 8:
        raise ValueError("Unexpected Guerry contiguity")
    neighbors = [[keys[j] for j in row] for row in rows]
    lag = [Fraction(sum(values[j] for j in row), len(row)) for row in rows]
    mean = Fraction(sum(values), len(values))
    # Every row sums to 1, so S0 = n and W(x - mean) = Wx - mean.
    numerator = sum((x - mean) * (wx - mean) for x, wx in zip(values, lag))
    moran = numerator / sum((x - mean) ** 2 for x in values)
    if moran != Fraction(1308199159, 1823006640):
        raise ValueError("Unexpected Guerry Litercy Moran I")
    return neighbors, lag, moran


def delta(actual, expected, label):
    if type(actual) not in (float, int) or not math.isfinite(actual):
        raise ValueError(f"{label} expected a finite number, got {actual!r}")
    error = abs(actual - float(expected))
    if error > TOLERANCE:
        raise ValueError(f"{label} expected {float(expected)}, got {actual}")
    return error


def compare(actual, label, keys, neighbors, lag, moran):
    for field in ("neighbors", "lag"):
        if not isinstance(actual[field], list) or len(actual[field]) != len(keys):
            raise ValueError(f"{label}.{field} expected {len(keys)} rows")
    errors = []
    for i, key in enumerate(keys):
        row = actual["neighbors"][i]
        if row != neighbors[i]:
            raise ValueError(f"{label} neighbors of {key} expected {neighbors[i]}, got {row}")
        errors.append(delta(actual["lag"][i], lag[i], f"{label} lag of {key}"))
    return {"maxLagError": max(errors), "moranError": delta(actual["moran"], moran, label + ".moran")}


def verify(folder):
    accepted = json.loads((folder / "m3.json").read_bytes())
    if accepted.get("passed") is not True:
        raise ValueError("M3 acceptance required")
    returned = hashlib.sha256((folder / "returned.gdan").read_bytes()).hexdigest()
    if returned != accepted.get("webToDesktopSHA256"):
        raise ValueError("Returned project differs from the accepted M3 project")
    source = SOURCE.read_bytes()
    if hashlib.sha256(source).hexdigest() != SOURCE_SHA256:
        raise ValueError("Guerry reference source changed")
    features = json.loads(source, parse_float=Decimal)["features"]
    keys = [f["properties"]["CODE_DE"] for f in features]
    if len(keys) != 85 or len(set(keys)) != 85:
        raise ValueError("Expected 85 distinct Guerry CODE_DE values")
    values = [f["properties"]["Litercy"] for f in features]
    vertices, edges = zip(*(boundaries(f["geometry"]) for f in features))
    hosts = {host: json.loads((folder / f"weights-{host}.json").read_bytes())
             for host in ("native", "web")}
    result = dict(stage="M4", passed=True, sourceSHA256=SOURCE_SHA256, webToDesktopSHA256=returned,
                  field="Litercy", rows=len(keys), rowStandardized=True, absoluteTolerance=TOLERANCE)
    for rule, shapes in (("queen", vertices), ("rook", edges)):
        neighbors, lag, moran = reference(shapes, keys, values)
        degrees = list(map(len, neighbors))
        summary = dict(directedEdges=sum(degrees), minNeighbors=min(degrees), maxNeighbors=max(degrees),
                       moran=float(moran))
        for host, actual in hosts.items():
            summary[host] = compare(actual[rule], f"{host}.{rule}", keys, neighbors, lag, moran)
        result[rule] = summary
    (folder / "m4-start.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print("PASS M4 entry: Guerry Queen and Rook, 85 ordered rows, 420 directed links each, "
          f"Litercy Moran I = {result['queen']['moran']}")


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
