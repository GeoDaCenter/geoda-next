"""Choose the cheapest useful check for the local diff. No scheduled jobs."""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile
from prepare import ROOT

# Performance-critical changes and releases always get the long comparison.
# Other runtime changes get one real, short desktop/Web pair. Documentation
# and independent numerical work retain their functional tests.
FULL = {
    "Cargo.toml", "Cargo.lock", "package-lock.json",
    "hosts/native/src/base.rs", "hosts/native/src/model.rs", "hosts/native/src/session.rs",
    "hosts/native/src/polygon.rs", "crates/core/src/model.rs", "crates/core/src/table.rs",
    "apps/shared/plot-gpu.mjs", "apps/shared/plot-geometry.mjs", "apps/shared/Grid.jsx",
    "apps/desktop/table.cjs", "apps/desktop/table.jsx", "apps/desktop/main.cjs",
    "apps/web/app.jsx", "apps/web/main.js", "tests/integration/native-hetero.py",
    "hosts/native/src/main.rs", "hosts/native/src/sustained.rs",
    "hosts/native/src/gpu.rs", "hosts/native/src/view.wgsl",
    "hosts/native/src/model/scene.rs", "crates/core/src/selection.rs",
    "crates/core/src/lib.rs", "crates/core/src/workspace.rs",
    "apps/web/worker.js", "apps/web/client.js", "apps/web/linked-views.mjs",
    "apps/web/renderer.js", "apps/web/renderer.wgsl",
    "tests/integration/views.json", "tests/integration/sustained.js",
    "tests/integration/m8-bench.sh", "tests/integration/chrome.cjs",
    "tools/sustained.py", "tools/benchmark.py", "tools/multi_gate.py",
    "tools/m8_gate.py", "tools/m8_views.py", "tools/window_ids.py",
}


def choose(paths, release=False):
    if release or any(p in FULL or p.endswith((".wgsl", "/Cargo.toml")) for p in paths):
        return "full"
    if any(p.startswith(("apps/", "hosts/", "crates/core/src/", "assets/"))
           or p in ("package.json", "GeoDa Next.command", "tools/web-build.cjs") for p in paths):
        return "quick"
    return "functional"


def changes(base):
    commands = [["diff", "--name-only", "--no-renames", "-z", base, "--"],
                ["ls-files", "--others", "--exclude-standard", "-z"]]
    return {os.fsdecode(name) for args in commands
            for name in subprocess.check_output(["git", *args], cwd=ROOT).split(b"\0") if name}


def run(mode, plan=False):
    print("Performance policy:", mode, flush=True)
    if plan:
        return
    if mode == "functional":
        subprocess.run(["npm", "test"], cwd=ROOT, check=True)
        return
    for build in ("build", "build:web"):
        subprocess.run(["npm", "run", build], cwd=ROOT, check=True)
    (ROOT / "runs").mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(dir=ROOT / "runs", prefix="perf-"))
    subprocess.run(["bash", "tests/integration/m8-bench.sh", out, mode], cwd=ROOT, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="HEAD", help="compare working tree and untracked files to this revision")
    parser.add_argument("--plan", action="store_true", help="print the selected tier without launching apps")
    parser.add_argument("--mode", choices=["auto", "functional", "quick", "full"], default="auto")
    parser.add_argument("--release", action="store_true")
    args = parser.parse_args()
    mode = choose(changes(args.base)) if args.mode == "auto" else args.mode
    run("full" if args.release else mode, args.plan)
