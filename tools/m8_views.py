"""Independent reference for the 23 heterogeneous plot windows."""
from array import array
import json
import math
from prepare import ROOT
from sustained import POINTS

MANIFEST = ROOT / "tests/integration/views.json"
VIEWS = json.loads(MANIFEST.read_bytes())


def fixture():
    # Reconstruct normalized columns independently from the point fixture.
    points = json.loads(POINTS.read_bytes())["features"]
    lon, lat = zip(*(p["geometry"]["coordinates"] for p in points))
    columns = [
        list(map(math.radians, lon)),
        [-math.asinh(math.tan(math.radians(y))) for y in lat],
        [p["properties"]["Litercy"] for p in points],
        [-p["properties"]["Crm_prs"] for p in points],
    ]
    spans = [max(v) - min(v) for v in columns]
    for k, col in enumerate(columns):
        start = min(col)
        columns[k] = array("f", ((v - start) / spans[k] for v in col))
    # First probe stroke is the narrowest input on the sustained trajectory.
    chosen = [
        i
        for i, (x, y) in enumerate(zip(*columns[2:]))
        if 64 <= x * 512 <= 160 and 48 <= y * 256 <= 192
    ]
    return columns, spans[:2], chosen


def assignments(columns, a, b):
    # Match f32 addition before 8 equal intervals on the normalized mean.
    values = array("f", (x + y for x, y in zip(columns[a], columns[b])))
    return bytes(min(7, int(v * 4)) for v in values)


def counts_for(slots, indices):
    counts = [0] * 8
    for i in indices:
        counts[slots[i]] += 1
    return counts


def expected_histograms(final):
    columns, _, _ = fixture()
    return [counts_for(assignments(columns, a, b), final)
            for kind, a, b, _ in VIEWS if kind == 2]
