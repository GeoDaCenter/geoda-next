"""Additional untimed comparisons of consecutive GPU updates with a full redraw."""
from hashlib import sha256
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from benchmark import check  # noqa: E402
from sustained import save  # noqa: E402

STAGES = ["wide", "first-delta", "last-delta"]


def verify(raw):
    result = {}
    for stage in STAGES:
        hashes = []
        for i in range(23):
            name = f"{stage}-window-{i:02}.bgra"
            actual = (raw / "batched" / name).read_bytes()
            expected = (raw / "legacy" / name).read_bytes()
            w, h = (1168, 656) if i == 1 else (570, 398)
            check(len(actual) == 4 * w * h, f"viewport size mismatch {name}")
            check(actual == expected, f"incremental rendering changed {name}")
            hashes.append(sha256(actual).hexdigest())
        result[stage] = hashes
    for left, right in zip(STAGES, STAGES[1:]):
        for start, kind in enumerate(["map", "scatter", "histogram"]):
            check(any(result[left][i] != result[right][i] for i in range(start, 23, 3)),
                  f"no {kind} update between {left} and {right}")
    return result


if __name__ == "__main__":
    # Read the same captures as the existing full run. Never launch more windows.
    out = Path(sys.argv[1]).resolve()
    base = json.loads((out / "native-hetero.json").read_bytes())
    check(base["passed"] and base["legacyByteIdentical"] == 46, "initial views do not match")
    frames = verify(out / base["rawDirectory"])
    save(out / "native-damage15.json", dict(
        passed=True, sourceRows=base["rows"], windows=base["surfaces"], warmups=[2, 3, 6],
        originalFrames=46, additionalFrames=sum(map(len, frames.values())), sha256=frames))
    print("PASS 69 additional incremental textures match independent full redraws")
