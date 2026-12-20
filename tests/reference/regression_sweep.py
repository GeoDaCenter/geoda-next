"""Compare full study JSON from two native builds on real model specifications."""
import argparse
from itertools import combinations
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
FIELDS = {
    "Chicago": "medinc unemprt lt_high noveh med_rent",
    "Guerry": ("Crm_prs Crm_prp Litercy Donatns Infants Suicids MainCty Wealth Commerc "
               "Clergy Crm_prn Infntcd Dntn_cl Lottery Desertn Instrct Prsttts Distanc Area Pop1831"),
}


def specs(columns):
    for y in columns:
        for x in combinations([c for c in columns if c != y], 2):
            yield {f"{w}-{m}": {"model": m, "weights": w, "y": y, "x": x}
                   for w in ("none", "queen", "rook")
                   for m in (["ols"] if w == "none" else ["ols", "lag", "error"])}


def compare(binaries, sample, commands, path):
    path.write_text(json.dumps(commands))
    runs = [subprocess.run([exe, sample, path], capture_output=True, timeout=90) for exe in binaries]
    # study stops at its first rejected command. Isolate it and exercise every remaining one.
    if any(r.returncode for r in runs):
        if len(commands) > 1:
            return sum(compare(binaries, sample, {k: v}, path) for k, v in commands.items())
        if all(r.returncode == 1 for r in runs) and runs[0].stderr == runs[1].stderr:
            print("Rejected by both", commands, runs[0].stderr.decode().strip())
            return 1
        raise AssertionError((commands, [r.stderr for r in runs]))
    baseline, current = (json.loads(r.stdout) for r in runs)
    if commands.keys() != baseline.keys() or baseline != current:
        raise AssertionError(f"Different study results for {commands}")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("current", type=Path)
    parser.add_argument("--sample", choices=FIELDS)
    args = parser.parse_args()
    binaries = (args.baseline.resolve(), args.current.resolve())
    if binaries[0].samefile(binaries[1]):
        parser.error("Supply two separate builds of the study example")
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "recipe.json"
        for name in ([args.sample] if args.sample else FIELDS):
            sample = ROOT / "assets/demo" / f"{name}.geojson"
            cases = list(specs(FIELDS[name].split()))
            expected = sum(map(len, cases))
            print(name, expected, "requested estimates", flush=True)
            rejected = 0
            for i, commands in enumerate(cases, 1):
                rejected += compare(binaries, sample, commands, path)
                if i % 100 == 0:
                    print(name, i, "/", len(cases), "specifications checked", flush=True)
            if rejected == expected:
                raise AssertionError("No estimates returned")
            print(name, expected - rejected, "identical estimates,", rejected, "identical errors", flush=True)


if __name__ == "__main__":
    main()
