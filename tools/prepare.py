"""Create only the synthetic dataset, then verify all shipped demo inputs."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def prepare():
    checks = dict(reversed(line.split(maxsplit=1)) for line in
                  (ROOT / 'assets/checksums.txt').read_text().splitlines() if line.strip())
    for name, expected in checks.items():
        path = ROOT / name
        if name == 'assets/demo/Points.geojson' and not path.exists():
            with tempfile.TemporaryDirectory(dir=path.parent) as temp:
                generated = Path(temp) / path.name
                subprocess.run([sys.executable, ROOT / 'tools/points.py', generated], check=True)
                if digest(generated) != expected:
                    raise ValueError('Seeded Points fixture did not match the original dataset')
                generated.replace(path)
        if digest(path) != expected:
            raise ValueError(f'Unexpected contents of {name}. Restore the demo file before testing.')
    print(f'PASS {len(checks)} fixture checksums')


if __name__ == '__main__':
    prepare()
