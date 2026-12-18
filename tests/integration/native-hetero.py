"""Compare independent desktop views before/after a brush, outside timed runs."""

import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from benchmark import check  # noqa: E402
from sustained import save  # noqa: E402

from m8_views import VIEWS, fixture, assignments, counts_for  # noqa: E402


def orange(b, g, r, a):
    return r > 225 and 83 <= g <= 117 and b < 53 and a == 255


def at(raw, width, x, y):
    return orange(*struct.unpack_from("4B", raw, 4 * (width * int(y) + int(x))))


def histogram(raw, w, columns, a, b, chosen, final, final_keys):
    slots = assignments(columns, a, b)
    maximum = max(slots.count(i) for i in range(8))
    pixels = [
        sum(at(raw, w, 104 + 426 * (k + 0.5) / 8, y) for y in range(64, 318)) for k in range(8)
    ]
    counts = counts_for(slots, chosen)
    for height, n in zip(pixels, counts):
        target = max(2, 254 * n / maximum) if n else 0
        check(abs(height - target) <= 0.51, f"wrong bar height {a},{b}: {height} vs {target}")
    check(final == counts_for(slots, final_keys), "wrong final bins")
    return dict(barPixels=pixels, brushBins=counts)


def witnesses(raw, w, h, spec, columns, extent, chosen):
    kind, a, b, c = spec
    if kind == 0:
        dx, dy = extent
        scale = min(w / dx, h / dy) * 0.87 * a / 100
        sx, sy = dx * scale, dy * scale
        x0, y0 = w / 2 - b / 100 * sx, h / 2 - c / 100 * sy
        a, b = 0, 1
    else:
        x0, y0, sx, sy = 104, 64, w - 144, h - 144
    visible = 0
    for i in chosen:
        x, y = x0 + columns[a][i] * sx, y0 + columns[b][i] * sy
        if 1 <= x < w - 1 and 1 <= y < h - 1:
            check(at(raw, w, x, y), f"selected slot {i} missing in {spec} at {x},{y}")
            visible += 1
    check(visible > 100, "too few selection witnesses")
    return dict(visibleSelectedCenters=visible)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def verify(path):
    columns, extent, chosen = fixture()
    traces = [
        json.loads((path / mode / "desktop-1/trace.json").read_bytes())
        for mode in ["batched", "legacy"]
    ]
    trace = traces[0]
    for event, legacy in zip(traces, [False, True]):
        check(event["legacyDraw"] is legacy, "draw path mismatch")
        check(
            event["visible"] and event["rows"] == 100000 and len(set(event["windowIds"])) == 23,
            "wrong native window count or fixture",
        )
        check(event["views"] == VIEWS and len(event["histograms"]) == 7, "wrong scene manifest")
        check({s["copied"] for s in event["samples"]} == {0}, "unexpected surface reuse")
        check(
            event["final"] == trace["final"] and event["histograms"] == trace["histograms"],
            "final selections disagree",
        )
    pixels = []
    for i, spec in enumerate(VIEWS):
        w, h = (1168, 656) if i == 1 else (570, 398)
        record = dict(index=i, window=trace["windowIds"][i])
        for stage in ["before", "after"]:
            name = f"{stage}-window-{i:02d}.bgra"
            raw = (path / "batched" / name).read_bytes()
            check(len(raw) == w * h * 4, "texture extent mismatch")
            check(raw == (path / "legacy" / name).read_bytes(), f"indexed draw changed {name}")
            # Drop titles, labels and margins from diversity checks.
            body = (
                raw
                if spec[0] == 0
                else b"".join(
                    raw[4 * (y * w + 104) : 4 * (y * w + w - 40)] for y in range(64, h - 80)
                )
            )
            selected = sum(orange(*px) for px in struct.iter_unpack("4B", body))
            check(
                selected == 0 if stage == "before" else selected > 32, f"highlight mismatch {name}"
            )
            record[stage] = dict(sha256=digest(raw), bodySHA256=digest(body), orange=selected)
        check(
            record["before"]["bodySHA256"] != record["after"]["bodySHA256"], f"unchanged view {i}"
        )
        if spec[0] == 2:
            record.update(
                histogram(
                    raw,
                    w,
                    columns,
                    spec[1],
                    spec[2],
                    chosen,
                    trace["histograms"][i // 3],
                    trace["final"],
                )
            )
        else:
            record.update(witnesses(raw, w, h, spec, columns, extent, chosen))
        pixels.append(record)
    for stage in ["before", "after"]:
        for field in ["sha256", "bodySHA256"]:
            check(len({r[stage][field] for r in pixels}) == 23, f"duplicate {stage} {field}")
    return dict(
        passed=True,
        rows=100000,
        surfaces=23,
        distinctBefore=23,
        distinctAfter=23,
        changed=23,
        copied=0,
        views=VIEWS,
        brushFrame=100,
        brushCount=len(chosen),
        legacyByteIdentical=46,
        pixels=pixels,
        rawDirectory=path.name,
    )


if __name__ == "__main__":
    out = Path(os.environ.get("GEODA_RESULTS", ROOT / "runs")).resolve()
    out.mkdir(parents=True, exist_ok=True)
    path = Path(tempfile.mkdtemp(dir=out, prefix="native-hetero-"))
    print(path, flush=True)
    cargo = ["bash", "tools/cargo.sh", "build", "--release", "--locked"]
    try:
        subprocess.run(cargo + ["--features", "pixel-probe"], cwd=ROOT, check=True)
        for mode, legacy in [("batched", "0"), ("legacy", "1")]:
            folder = path / mode
            folder.mkdir()
            env = dict(
                os.environ,
                GEODA_CAPTURE_MULTI=str(folder),
                GEODA_MULTI="1",
                GEODA_RESULTS=str(folder),
                GEODA_HETERO="1",
                GEODA_DISTINCT="0",
                GEODA_LEGACY_DRAW=legacy,
            )
            subprocess.run(
                [sys.executable, "tools/sustained.py", "--host", "desktop", "--frames", "120"],
                cwd=ROOT,
                env=env,
                check=True,
            )
        result = verify(path)
    finally:
        subprocess.run(cargo, cwd=ROOT, check=True)
    save(out / "native-hetero.json", result)
    print("PASS 23 different linked surfaces, 46 textures match independent legacy draws")
