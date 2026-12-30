"""Choose the cheapest useful check for the local diff. No scheduled jobs."""
import argparse
import os
import sys
from pathlib import Path
import subprocess
import tempfile
from prepare import ROOT, digest
from display_policy import allowed, require_display
import json
import platform
import shutil

# Recommended coverage when a foreground run has been explicitly enabled.
# Other runtime changes get one real, short desktop/Web pair. Documentation
# and independent numerical work retain their functional tests.
FULL = {
    "apps/shared/sql-client.ts", "apps/desktop/database.mts", "apps/web/database.ts",
    "crates/core/src/dataset.rs", "apps/web/style.css", "apps/desktop/table.css",
    "apps/desktop/table-preload.ts", "apps/desktop/table.html", "apps/web/index.html",
    "tools/web-build.mts", "tools/cargo.sh", "tools/points.py", "tools/prepare.py",
    "hosts/native/src/brush.rs", "apps/shared/rectangle.ts", "apps/shared/Brush.tsx",
    "Cargo.toml", "Cargo.lock", "package-lock.json",
    "hosts/native/src/base.rs", "hosts/native/src/model.rs", "hosts/native/src/session.rs",
    "hosts/native/src/polygon.rs", "crates/core/src/model.rs", "crates/core/src/table.rs",
    "apps/shared/plot-gpu.ts", "apps/shared/plot-geometry.ts", "apps/shared/Grid.tsx",
    "apps/desktop/table-window.mts", "apps/desktop/table-command.mts", "apps/shared/gridMessages.ts", "apps/desktop/table.tsx", "apps/desktop/main.mts",
    "apps/web/app.tsx", "apps/web/main.ts", "tests/integration/native-hetero.py",
    "hosts/native/src/main.rs", "hosts/native/src/sustained.rs",
    "hosts/native/src/gpu.rs", "hosts/native/src/view.wgsl",
    "hosts/native/src/model/scene.rs", "crates/core/src/selection.rs",
    "crates/core/src/lib.rs", "crates/core/src/workspace.rs",
    "apps/web/worker.ts", "apps/web/client.ts", "apps/web/linked-views.ts",
    "apps/web/renderer.ts", "apps/web/renderer.wgsl",
    "tests/integration/views.json", "tests/integration/sustained.ts",
    "tests/integration/m8-bench.sh", "tests/integration/chrome.mts", "tests/integration/native-damage15.py",
    "tools/sustained.py", "tools/benchmark.py", "tools/multi_gate.py",
    "tools/m8_gate.py", "tools/m8_views.py", "tools/window_ids.py",
}


def choose(paths, release=False):
    if release or any(p in FULL or p.startswith(("crates/core/src/arrow", "hosts/native/src/", "crates/core/src/selection/",
            "crates/core/src/table/", "crates/core/src/model/", "crates/core/src/dataset/")) or p.endswith((".wgsl", "/Cargo.toml")) for p in paths):
        return "full"
    if any(p.startswith(("apps/", "hosts/", "crates/core/src/", "assets/"))
           or p in ("package.json", "GeoDa Next.command", "tools/web-build.mts") for p in paths):
        return "quick"
    return "functional"


def changes(base):
    commands = [["diff", "--name-only", "--no-renames", "-z", base, "--"],
                ["ls-files", "--others", "--exclude-standard", "-z"]]
    return {os.fsdecode(name) for args in commands
            for name in subprocess.check_output(["git", *args], cwd=ROOT).split(b"\0") if name}


# Only verified, local *raw* trials can substitute for new full measurements.
# Recompute every mask, OS-window check and memory statistic on a private copy.
BASELINE = ROOT / "runs/last-full.json"


def inventory():
    files = subprocess.check_output(
        ["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=ROOT).split(b"\0")
    sources = {os.fsdecode(p) for p in files if p}
    return {name: digest(ROOT / name) for name in sorted(sources)
            if (ROOT / name).is_file() and choose([name]) != "functional"}


def machine():
    chrome = Path(os.environ.get("CHROME_BIN", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
    electron = ROOT / "node_modules/electron/dist/Electron.app/Contents/Info.plist"
    return [platform.platform(), platform.machine(), digest(chrome), digest(electron),
            subprocess.check_output(["sysctl", "-n", "hw.model", "machdep.cpu.brand_string"], text=True).strip()]


def decide(previous, current, hardware, release=False):
    if release or not previous or previous.get("machine") != hardware:
        return "full"
    prior = previous["files"]
    return choose([k for k in set(prior) | set(current) if prior.get(k) != current.get(k)])


def baseline(path, files, hardware):
    report = path / "performance.json"
    data = json.loads(report.read_bytes())
    if not (data["passed"] and data["full"] and len(data["trials"]) == 6):
        raise ValueError("Need a validated full trial")
    return dict(files=files, machine=hardware, report=digest(report),
                directory=str(path.resolve().relative_to(BASELINE.parent.resolve())))


def remember(path, files, hardware):
    if files != inventory() or hardware != machine():
        raise ValueError("Performance inputs changed during measurement")
    record = baseline(path, files, hardware)
    with tempfile.NamedTemporaryFile(dir=BASELINE.parent, mode="w", delete=False) as temp:
        json.dump(record, temp)
    os.replace(temp.name, BASELINE)


def copy_trials(source, target):
    names = ["native-hetero.json", "native-damage15.json"]
    for case in ("heterogeneous", "repeated", "legacy", "pixels", "duplicates"):
        names.extend(case + "/" + name + ".json" for name in ("expected", "sustained"))
        for host in (source / case).glob("*-[123]"):
            names.extend(case + "/" + host.name + "/" + name + ".json" for name in ("trace", "memory"))
    for name in names:
        file = source / name
        file.resolve().relative_to(source)
        dest = target / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, dest)


def milestone(folder, release=False, plan=False):
    files, hardware = inventory(), machine()
    previous = json.loads(BASELINE.read_bytes()) if BASELINE.exists() else None
    tier = decide(previous, files, hardware, release)
    if tier != "full":
        source = (BASELINE.parent / previous["directory"]).resolve()
        source.relative_to(BASELINE.parent.resolve())
        if not (source / "performance.json").is_file():
            tier = "full"
    print("Milestone performance:", tier, flush=True)
    if plan:
        return
    if tier != "functional":
        require_display()
    folder.mkdir(parents=True, exist_ok=False)
    if tier == "full":
        subprocess.run(["bash", "tests/integration/m8-bench.sh", folder], cwd=ROOT, check=True)
        remember(folder, files, hardware)
    else:
        if digest(source / "performance.json") != previous["report"]:
            raise ValueError("Changed local baseline. Use GEODA_PERF_FULL=1 for a new measurement.")
        if tier == "quick":
            subprocess.run(["bash", "tests/integration/m8-bench.sh", folder, "quick"], cwd=ROOT, check=True)
        copy_trials(source, folder)
        subprocess.run([sys.executable, "tools/m8_gate.py", folder], cwd=ROOT, check=True)
        if digest(folder / "performance.json") != previous["report"]:
            raise ValueError("Recomputed metrics do not match the recorded baseline")
        if files != inventory() or hardware != machine():
            raise ValueError("Performance inputs changed during validation")
    info = dict(tier=tier, reused=tier != "full", fullSHA256=digest(folder / "performance.json"))
    if tier == "quick":
        info["quickSHA256"] = digest(folder / "quick.json")
    (folder / "policy.json").write_text(json.dumps(info, indent=2) + "\n")
    print("Performance evidence:", info)


def run(mode, plan=False):
    print("Performance policy:", mode, flush=True)
    if plan:
        return
    if mode == "functional":
        subprocess.run(["npm", "test"], cwd=ROOT, check=True)
        return
    require_display()
    for build in ("build", "build:web"):
        subprocess.run(["npm", "run", build], cwd=ROOT, check=True)
    (ROOT / "runs").mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(dir=ROOT / "runs", prefix="perf-"))
    if mode == "full":
        files, hardware = inventory(), machine()
    subprocess.run(["bash", "tests/integration/m8-bench.sh", out, mode], cwd=ROOT, check=True)
    if mode == "full":
        remember(out, files, hardware)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="HEAD", help="compare working tree and untracked files to this revision")
    parser.add_argument("--plan", action="store_true", help="print the selected tier without launching apps")
    parser.add_argument("--mode", choices=["auto", "functional", "quick", "full"], default="auto")
    parser.add_argument("--release", action="store_true")
    parser.add_argument("--milestone", type=Path, help="fresh milestone performance directory")
    args = parser.parse_args()
    if args.milestone:
        milestone(args.milestone, args.release or os.getenv("GEODA_PERF_FULL") == "1", args.plan)
        raise SystemExit(0)
    mode = choose(changes(args.base)) if args.mode == "auto" else args.mode
    if args.mode == "auto" and not args.release and not allowed() and mode != "functional":
        print(f"Recommended: {mode} (24 windows deferred). Running functional checks only.", flush=True)
        mode = "functional"
    run("full" if args.release else mode, args.plan)
