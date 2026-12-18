"""Capture the original GeoDa checkout's relevant local changes without staging them.

The archive overlays a specific Git HEAD. It intentionally excludes builds, profiles,
.git, and unrelated untracked files. It describes the checkout now, not at test time.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def manifest(root):
    def git(*args):
        return subprocess.check_output(["git", "-C", str(root), *args])

    head = git("rev-parse", "HEAD").decode().strip()
    paths = git("diff", "-z", "--name-only", "--no-renames", "HEAD", "--",
                "CMakeLists.txt", "GeoDa.cpp", "Explore/HistogramView.cpp",
                "Explore/HistogramView.h", "NativeRendering")
    paths += git("ls-files", "--others", "--exclude-standard", "-z", "--", "NativeRendering")
    files = {}
    content = {}
    for raw in sorted(set(paths.split(b"\0")) - {b""}):
        name = raw.decode()
        path = root / name
        if not path.resolve().is_relative_to(root) or path.is_symlink():
            raise ValueError(name)
        if path.exists():
            blob = path.read_bytes()
            files[name] = {"sha256": digest(blob), "executable": bool(path.stat().st_mode & 0o111)}
            content[name] = blob
        else:
            files[name] = {"deleted": True}
    if not (root / "NativeRendering/deck-plots/standalone/Cargo.toml").exists():
        raise ValueError("Expected the original GeoDa checkout with prototype four")
    return {"head": head, "overlay": files}, content


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("legacy", type=Path)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    meta, content = manifest(args.legacy.resolve())
    if not args.verify:
        args.archive.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(args.archive, "x", compression=zipfile.ZIP_DEFLATED) as out:
            out.writestr("manifest.json", json.dumps(meta, indent=2))
            for name, blob in content.items():
                out.writestr("overlay/" + name, blob)
    with zipfile.ZipFile(args.archive) as z:
        if json.loads(z.read("manifest.json")) != meta:
            raise ValueError("HEAD, source or file mode drift")
        expected = {"manifest.json"} | {"overlay/" + name for name in content}
        if set(z.namelist()) != expected or len(z.namelist()) != len(expected):
            raise ValueError("Unexpected archive members")
        for name, blob in content.items():
            if z.read("overlay/" + name) != blob:
                raise ValueError(name)
    print("PASS", meta["head"], len(content), "files", digest(args.archive.read_bytes()))


if __name__ == "__main__":
    main()
