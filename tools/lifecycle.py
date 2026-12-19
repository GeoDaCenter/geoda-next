"""Verify sharing and release of native window resources without pixel instrumentation."""
import os
from pathlib import Path
import select
from statistics import median
import subprocess
import tempfile
import time
from benchmark import memory, check
from display_policy import require_display
from prepare import ROOT
from sustained import save


def run(out):
    require_display()
    env = dict(os.environ, GEODA_RUST_BENCH="1", GEODA_WINDOW_PROBE="1",
               GEODA_TRIAL=str(out), GEODA_AREA="[0,32,1728,1026]")
    cmd = [ROOT / "target/release/geoda-winit", ROOT / "assets/demo"]
    with subprocess.Popen(cmd, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=0) as proc:
        def request(line):
            if line:
                proc.stdin.write((line + "\n").encode())
            check(select.select([proc.stdout], [], [], 8)[0], "window probe timed out")
            return proc.stdout.readline().strip().decode()

        def resize(n, initial=False):
            check(request(None if initial else str(n)) == f"VIEWS {n}", "unexpected window count")
            for _ in range(100):
                status = request("CHECK")
                if status == f"VISIBLE {n}":
                    return
                check(status == "WAIT", status)
                time.sleep(.02)
            raise TimeoutError("window occluded")

        sizes = [1, 6, 12, 24, 1]
        samples = []
        try:
            for i, n in enumerate(sizes):
                resize(n, i == 0)
                time.sleep(.15)
            for _ in range(100):
                resize(2)
                resize(1)
                time.sleep(.1)
                samples.append(sum(v[0] for v in memory(proc.pid).values()) / 2**20)
        finally:
            proc.stdin.close()
            proc.wait(timeout=5)
        check(proc.returncode == 0, "native probe failed")
    first, last = median(samples[:10]), median(samples[-10:])
    save(out / "lifecycle.json", dict(visible=sizes, cycles=len(samples), footprintMiB=samples,
                                     first10=first, last10=last))
    check(0 < last <= 1.1*first, "more than 10% memory growth")
    print(f"PASS 100 native cycles, first/last 10: {first:.2f} / {last:.2f} MiB")


if __name__ == "__main__":
    (ROOT / "runs").mkdir(exist_ok=True)
    run(Path(os.environ.get("GEODA_RESULTS") or tempfile.mkdtemp(dir=ROOT / "runs")))
