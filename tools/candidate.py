"""Assemble an isolated, locally signed macOS build. Never modify /Applications."""
from pathlib import Path
import json
import os
import platform
import plistlib
import shutil
import subprocess
import sys
import tempfile
from prepare import ROOT, digest, prepare

ELECTRON = ROOT/"node_modules/electron/dist"
APP = "GeoDa Next.app"


def run(*args):
    subprocess.run(args, check=True)


def assemble(folder):
    prepare()
    bundle = folder / APP
    if bundle.exists():
        raise FileExistsError(bundle)
    run("ditto", ELECTRON/"Electron.app", bundle)
    info = bundle/"Contents/Info.plist"
    plist = plistlib.loads(info.read_bytes())
    (bundle/"Contents/MacOS/Electron").rename(bundle/"Contents/MacOS/GeoDa Next")
    shutil.copyfile(ROOT/"assets/icons/GeoDa.icns",bundle/"Contents/Resources/GeoDa.icns")
    plist.pop("ElectronAsarIntegrity",None)  # default_app.asar is not shipped
    plist.update(CFBundleExecutable="GeoDa Next", CFBundleIconFile="GeoDa.icns",
                 CFBundleVersion=json.loads((ROOT/"package.json").read_bytes())["version"],
                 CFBundleIdentifier="org.geodacenter.next.preview",
                 CFBundleDisplayName="GeoDa Next", CFBundleName="GeoDa Next",
                 CFBundleShortVersionString=json.loads((ROOT/"package.json").read_bytes())["version"])
    info.write_bytes(plistlib.dumps(plist))
    app = bundle/"Contents/Resources/app"
    # This copy is private to the new bundle. Electron otherwise runs its
    # development launcher before looking for the packaged app entry.
    (app.parent/"default_app.asar").unlink()
    run("npm", "run", "build:desktop")
    run("node", "apps/sql/build.mts", "--native")
    for module in ("node-api", "node-bindings", "node-bindings-darwin-arm64"):
        folder = Path("node_modules/@duckdb") / module
        shutil.copytree(ROOT / folder, app / folder)
    for module in ("saxes", "xmlchars", "@e965/xlsx", "postgres"):
        folder = Path("node_modules") / module
        shutil.copytree(ROOT / folder, app / folder)
    gdal=Path("node_modules/gdal3.js")
    for asset in ("node.js","LICENSE","dist/package/gdal3.node.js","dist/package/gdal3WebAssembly.wasm","dist/package/gdal3WebAssembly.data"):
        (app/gdal/asset).parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(ROOT/gdal/asset,app/gdal/asset)
    # Ship the same named Arrow exports as the ESM imports in the workers.
    # The browser entry bundles without Node streams or extra runtime packages.
    arrow = app / "node_modules/apache-arrow"
    arrow.mkdir(parents=True, exist_ok=True)
    run("node_modules/.bin/esbuild", "node_modules/apache-arrow/Arrow.dom.mjs",
        "--platform=browser", "--bundle", "--minify", "--format=esm",
        "--outfile=" + str(arrow / "index.mjs"))
    (arrow / "package.json").write_text(json.dumps({"main":"./index.mjs"}))
    samples = json.loads((ROOT/"apps/shared/samples.json").read_bytes())
    demo = [f"assets/demo/{name}.geojson" for name in
            [*samples, "Points", "populated_places_simple", "rivers_lake_centerlines"]]
    for pattern in ["apps/shared/*.mts", "apps/shared/*.ts", "apps/desktop/*.mts", "dist/desktop/*.cjs", "dist/source-request-worker.js", "apps/shared/*.json", "apps/sql/*.ts", "apps/sql/vector-export-node.mts", "apps/sql/native.mts", "apps/shared/package.json", "apps/sql/package.json", "dist/sql-native/*", "package.json","COPYING",*demo,"assets/demo/MapLibre-LICENSE",
                    "apps/desktop/*.html","apps/desktop/table.css",
                    "tools/map-mcp.mts","dist/maplibre-gl-csp.js","dist/maplibre-gl-csp-worker.js","dist/MapLibre-GL-LICENSE.txt",
                    "dist/classroom.html","dist/toolbar.js","dist/study.js","dist/table.js","target/release/geoda-winit"]:
        for source in ROOT.glob(pattern):
            path = app/source.relative_to(ROOT)
            path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, path)
    # Exercise the packaged command graph before signing. In particular,
    # the toolbar bundle does not cover the main process's ESM dependencies.
    subprocess.run(["node", "--input-type=module", "-e", """
        import {workspaceTools} from './apps/shared/workspaceCommands.ts';
        import {mapTools} from './apps/shared/mapCommands.ts';
        if (!workspaceTools.some(t => t.name === 'geoda_workspace_state') || !mapTools.length)
            throw Error('Incomplete MCP tools');
        console.log('PASS packaged MCP tools', workspaceTools.length, mapTools.length);
    """], cwd=app, check=True)
    # Only the fixed classroom inventory travels with the app.
    for filename,batch,*_ in json.loads((app/"apps/shared/practice.json").read_bytes()):
        relative=Path("dist/practice")/filename
        reference=ROOT/f"docs/next/results/book{batch}"/filename
        if Path(filename).name!=filename or digest(ROOT/relative)!=digest(reference):
            raise ValueError(f"Practice input changed: {filename}")
        (app/relative).parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(ROOT/relative,app/relative)
    # The Electron main process builds File > Sample Data at runtime.
    for sample in samples:
        relative = Path("assets/demo") / (sample + ".geojson")
        if digest(app/relative) != digest(ROOT/relative):
            raise ValueError(f"Packaged sample changed: {sample}")
    for name in ("LICENSE", "LICENSES.chromium.html"):
        shutil.copyfile(ELECTRON/name, app/("Electron-" + name))
    for name in ("react","react-dom","scheduler"):
        shutil.copyfile(ROOT/"node_modules"/name/"LICENSE",app/(name+"-LICENSE"))
    run("codesign", "--force", "--sign", "-", app/"target/release/geoda-winit")
    run("codesign", "--force", "--deep", "--sign", "-", bundle)
    verify(bundle)
    return bundle


def verify(bundle):
    run("codesign","--verify","--deep","--strict",bundle)


def install(bundle, base, name):
    # Stage in a new slot. Verify again after copying, activate by a single
    # symlink rename and leave the previous, independently bootable copy.
    dest = base/name/APP
    dest.parent.mkdir()
    run("ditto",bundle,dest)
    verify(dest)
    activate(base, name)


def activate(base, name):
    verify(base/name/APP)
    staged = base/("staging-" + name)
    staged.symlink_to(name)
    staged.replace(base/"current")


def smoke(base):
    smoke_bundle(base/"current"/APP)


def smoke_bundle(bundle, *, occluded=False):
    path = bundle/"Contents/MacOS/GeoDa Next"
    with tempfile.TemporaryDirectory(prefix="next-smoke-") as trial:
        args = [path, "--smoke"]
        if occluded:
            args.append("--occluded")
        result = subprocess.run(args, cwd=trial, text=True, capture_output=True,
                                env=dict(os.environ, GEODA_TRIAL=trial), timeout=45)
        print(result.stdout, result.stderr if result.returncode else result.stderr[-600:])
        result.check_returncode()
        if "PASS winit histogram" not in result.stdout or "PASS denied geolocation" not in result.stdout:
            raise RuntimeError("Packaged tests incomplete")


def test(out):
    if platform.system() != "Darwin":
        raise RuntimeError("This candidate targets macOS")
    base = Path(tempfile.mkdtemp(dir=out,prefix="mac-"))
    bundle = assemble(base)
    install(bundle,base,"first")
    smoke(base)
    # Exercise an interrupted update on a disposable copy only.
    rejected = base/"broken"/APP
    run("ditto",bundle,rejected)
    (rejected/"Contents/Resources/app/dist/table.js").write_bytes(b"interrupted update")
    try:
        activate(base,"broken")
    except subprocess.CalledProcessError:
        pass
    else:
        raise RuntimeError("Corrupt update accepted")
    if (base/"current").resolve() != base/"first":
        raise RuntimeError("Corrupt candidate activated")
    install(bundle,base,"second")
    smoke(base)
    activate(base,"first")
    smoke(base)
    record = dict(passed=True, system=platform.mac_ver()[0], arch=platform.machine(),
                  signing="ad hoc", notarized=False, installation="isolated local slots",
                  corruptUpdateRejected=True, boots=["first","second","first"],
                  distinctVersions=False, geolocation="denied",
                  nativeSHA256=digest(bundle/"Contents/Resources/app/target/release/geoda-winit"))
    (out/"mac.json").write_text(json.dumps(record,indent=2)+"\n")
    print("PASS local macOS install and rollback", bundle)


if __name__ == "__main__":
    test(Path(sys.argv[1]).resolve())
