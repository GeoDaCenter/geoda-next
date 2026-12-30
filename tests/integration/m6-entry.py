"""Start M6 with project corruption and atomic-save checks after M5 acceptance."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
CASES = (
    "project::tests::invalid_project_never_partially_loads",
    "project::tests::overlapping_keys_are_local_to_the_layer",
    "safety_failed_edits_keep_selection_and_lisa",
    "safety_malformed_guerry_projects",
    "safety_project_size_cap",
    "model::tests::atomic_project_save_preserves_existing_data_on_failures",
    "session::sorted_page_keys_and_atomic_failures",
)


def check(folder):
    model_report = (folder / "m5.json").read_bytes()
    status = json.loads(model_report)
    if status["passed"] is not True or status["stage"] != "M5":
        raise ValueError("M5 acceptance required")

    env = os.environ.copy()
    env.pop("GEODA_M6_PROJECT", None)
    desktop = folder / "Guerry-LISA.gdan"
    fixture = ROOT / "assets/demo/Guerry.geojson"
    if desktop.is_file():
        env["GEODA_M6_PROJECT"] = str(desktop)
        fixture = desktop
    digest = hashlib.sha256(fixture.read_bytes()).hexdigest()
    command = [
        "bash", "tools/cargo.sh", "test", "--workspace", "--release", "--locked",
        "--", "--test-threads=1", "--exact", *CASES,
    ]
    run = subprocess.run(command, cwd=ROOT, env=env, text=True, stdout=subprocess.PIPE,
                         stderr=subprocess.STDOUT)
    (folder / "project-safety.log").write_text(run.stdout)
    if run.returncode:
        print(run.stdout[-2000:], file=sys.stderr)
        run.check_returncode()
    # Cargo exits successfully if a test filter stops matching. Require each
    # named test to have run exactly once, without being skipped or ignored.
    passed = re.findall(r"^test (\S+) \.\.\. ok$", run.stdout, re.MULTILINE)
    if sorted(passed) != sorted(CASES):
        raise ValueError(f"Incomplete M6 safety tests: {passed}")
    if digest != hashlib.sha256(fixture.read_bytes()).hexdigest() or model_report != (folder / "m5.json").read_bytes():
        raise ValueError("M5 evidence or project changed during M6 safety checks")
    result = {
        "stage": "M6", "scope": "Project safety entry", "passed": True,
        "m5SHA256": hashlib.sha256(model_report).hexdigest(),
        "fixture": fixture.name, "fixtureSHA256": digest, "tests": passed,
    }
    (folder / "m6-start.json").write_text(json.dumps(result, indent=2) + "\n")
    print(f"PASS M6 entry: {len(passed)} project safety checks, {fixture.name}")


if __name__ == "__main__":
    check(Path(sys.argv[1]).resolve())
