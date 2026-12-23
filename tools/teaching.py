"""Create a new isolated Teaching Preview folder only after the classroom run."""
import json
import platform
import re
import shutil
import subprocess
import argparse
import tempfile
import zipfile
from pathlib import Path

from candidate import assemble, smoke_bundle, verify
from prepare import ROOT, digest

NAME = "GeoDa Next 0.1 Teaching Preview"


def require(value, message):
    if not value:
        raise ValueError(message)


def copy_web(folder, build_id):
    web = ROOT/"dist/web"
    worker = web/"offline.js"
    header, manifest, *_ = worker.read_text().splitlines()
    require(header == f'const BUILD_ID="{build_id}";', "Web build changed after offline test")
    assets = json.loads(manifest.removeprefix("const ASSETS=").removesuffix(";"))
    require({"index.html", "classroom.html", "maplibre-gl-csp.js", "maplibre-gl-csp-worker.js",
             "app.js", "geoda.wasm", "sql-worker.js"}.issubset(assets), "Missing offline resources")
    # Never include stale files left in dist/web by other builds.
    for name, expected in {**assets, "offline.js": digest(worker)}.items():
        require(not Path(name).is_absolute() and ".." not in Path(name).parts, name)
        target = folder/name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(web/name, target)
        require(digest(target) == expected, f"Web resource mismatch: {name}")
    return len(assets)


def copy_guides(stage):
    guides = {"zh": "README.md", "en": "README.en.md"}
    projects = {p.name for p in stage.glob("*.gda")}
    for language, filename in guides.items():
        suffix = ".en" if language == "en" else ""
        text = (ROOT/f"docs/next/teaching-preview{suffix}.md").read_text()
        text = text.replace("(teaching-preview.en.md)", "(README.en.md)").replace("(teaching-preview.md)", "(README.md)")
        referenced = set(re.findall(r"`([A-Za-z0-9-]+\.gda)`", text))
        # Optional NYC projects live in their own folder.
        referenced = {name for name in referenced if not name.startswith("NYC-")}
        require(referenced == projects, f"{language} guide project mismatch: {referenced ^ projects}")
        (stage/filename).write_text(text)
    return guides


def package(out, *, occluded=False, nyc_geojson=None):
    require((platform.system(), platform.machine()) == ("Darwin", "arm64"), "Use macOS arm64")
    def report(name):
        data = json.loads((out/(name+".json")).read_bytes())
        require(data["passed"] is True, name)
        return data

    offline, guide = report("offline"), report("guide")
    require(offline["hits"] == 0 and offline["progressRestored"] and
            offline["chicago"] == {"selected": 207, "total": 1412}, "Offline classroom test failed")
    require(len(guide["bundled"]) == 33 and guide["workflows"] >= 161, "Incomplete guide")
    require(report("table57")["updated"] == 207, "Unexpected Chicago selection")
    for batch in [31, 106, 138]:
        report("book"+str(batch))
    dest = ROOT/"dist"/out.name
    archive = dest.with_suffix(".zip")
    require(not dest.exists() and not archive.exists(), f"Already packaged: {dest}")
    with tempfile.TemporaryDirectory(dir=ROOT/"dist", prefix=".staging-") as work:
        stage = Path(work)/out.name
        stage.mkdir()
        count = copy_web(stage/"Web", offline["initial"])
        bundle = assemble(stage).rename(stage/(NAME+".app"))
        verify(bundle)
        app = bundle/"Contents/Resources/app"
        for name in ("maplibre-gl-csp.js", "maplibre-gl-csp-worker.js", "classroom.html"):
            require(digest(app/"dist"/name) == digest(stage/"Web"/name), name)
        require(all(NAME in f.read_text() for f in (app/"apps/desktop/index.html",
                    stage/"Web/index.html", stage/"Web/classroom.html")), "Version label missing")
        rpc = json.dumps(dict(jsonrpc="2.0", id=1, method="tools/list"))
        reply = subprocess.check_output(["node", app/"tools/map-mcp.cjs"], cwd=stage,
                                        input=rpc+"\n", text=True, timeout=15)
        tools = json.loads(reply)["result"]["tools"]
        registry = {t["name"]: t["inputSchema"] for t in tools}
        require(len(tools) == len(registry) and all(t.get("additionalProperties") is False
                                                    for t in registry.values()), "Invalid tool schemas")
        kinds = registry["geoda_view_open"]["properties"]["kind"]["enum"]
        require({"3d", "bubble", "pcp", "matrix", "conditional", "mapView", "hdbscan30"}.issubset(kinds),
                "Incomplete plot catalog")
        require({"geoda_weights", "geoda_connectivity", "geoda_analysis_rows", "geoda_cluster_rows"} <= registry.keys()
                and {"kmeans", "kmedians", "pam", "spectral", "pca", "tsne", "mds", "rate",
                     "risk", "eb", "spatialrate", "spatialeb"} <= set(kinds), "Missing study tools")
        palette = next(t for t in tools if t["name"] == "geoda_map_palette")
        schemes = palette["inputSchema"]["properties"]["preset"]["enum"]
        require(len(set(schemes)) == 24, "Incomplete desktop MCP palette catalog")
        smoke_bundle(bundle, occluded=occluded)
        shutil.copyfile(out/"Chicago.gda", stage/"Chicago.gda")
        shutil.copyfile(ROOT/"COPYING", stage/"COPYING")
        record = dict(name=NAME, platform="macOS arm64", signing="ad hoc", notarized=False,
                      chapters=len(guide["bundled"]), exercises=guide["workflows"],
                      practiceFiles=len(guide["practice"]), offlineResources=count,
                      webBuild=offline["initial"], palettes=schemes,
                      chicagoSHA256=digest(stage/"Chicago.gda"), chicago=offline["chicago"],
                      requiresUnoccludedWindows=not occluded, stressTested=False)
        lesson = Path(work)/"guerry"
        subprocess.run(["node", "tests/integration/teaching-project.cjs", lesson], check=True, cwd=ROOT)
        shutil.copyfile(lesson/"Guerry-Teaching.gda", stage/"Guerry-Teaching.gda")
        record.update(guerryTeachingSHA256=digest(stage/"Guerry-Teaching.gda"))
        subprocess.run(["node", "tests/integration/italy-project.cjs", lesson], check=True, cwd=ROOT)
        shutil.copyfile(lesson/"ItalyBanks-HDBSCAN.gda", stage/"ItalyBanks-HDBSCAN.gda")
        record.update(italyBanksSHA256=digest(stage/"ItalyBanks-HDBSCAN.gda"))
        for script, examples in {
            "co-project": [("Ceara-Co-location", "cearaCo")],
            "movie-project": [("Ceara-Map-Movie", "cearaMovie")],
            "chapter-projects": [
                ("Ceara-Cartogram", "cearaCartogram"), ("Ceara-Rates", "cearaRates"),
                ("Oaxaca-Histogram", "oaxacaBins"), ("Oaxaca-Linked", "oaxacaLinked"),
                ("Oaxaca-Averages", "oaxacaMeans"), ("Oaxaca-Correlations", "oaxacaMatrix"),
            ],
        }.items():
            subprocess.run(["node", f"tests/integration/{script}.cjs", lesson], check=True, cwd=ROOT, timeout=180)
            for name, key in examples:
                item = stage/f"{name}.gda"
                shutil.copyfile(lesson/item.name, item)
                record[key+"SHA256"] = digest(item)
        record.update(mcpTools=sorted(registry), studyKinds=kinds)
        (stage/"tools.json").write_text(json.dumps(tools, indent=2)+"\n")
        lisa = Path(work)/"local-moran"
        subprocess.run(["node", "tests/integration/lisa-project.cjs", lisa], check=True, cwd=ROOT, timeout=90)
        for name, key in [("Local-Moran", "oaxaca"), ("Conditional-Moran", "conditional"),
                          ("Compare-Moran", "comparison"), ("Compare-Rates", "rates")]:
            project = stage/f"Oaxaca-{name}.gda"
            shutil.copyfile(lisa/project.name, project)
            record[key+"SHA256"] = digest(project)
        for name, key in [("Bivariate-Moran", "bivariate"), ("Multivariate-Geary", "gearyMulti"),
                          ("Neighbor-Match", "neighborMatch")]:
            project = stage/f"Chicago-{name}.gda"
            shutil.copyfile(lisa/project.name, project)
            record[key+"SHA256"] = digest(project)
        if nyc_geojson is not None:
            scratch = Path(work)/"nyc-check"
            subprocess.run(["node", "tests/integration/nyc-projects.cjs", nyc_geojson.resolve(), scratch],
                           check=True, cwd=ROOT, timeout=90)
            folder = stage/"NYC"
            shutil.copytree(scratch/"examples", folder)
            files = sorted(folder.glob("*.gda"))
            require(len(files) == 6 and json.loads((folder/"source.json").read_bytes())["projects"] ==
                    [f.name for f in files], "Incomplete NYC sample set")
            record["nycSHA256"] = {f.name: digest(f) for f in files}
        record["guides"] = copy_guides(stage)
        (stage/"preview.json").write_text(json.dumps(record, indent=2)+"\n")
        zipped = Path(work)/archive.name
        subprocess.run(["ditto", "-c", "-k", "--keepParent", stage, zipped], check=True)
        with zipfile.ZipFile(zipped) as payload:
            require(payload.testzip() is None, "Corrupt ZIP entry")
            require(payload.read(stage.name+"/preview.json") == (stage/"preview.json").read_bytes(),
                    "Archive manifest mismatch")
        stage.rename(dest)
        zipped.rename(archive)
    print("PASS Teaching Preview package", dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=Path)
    parser.add_argument("--occluded", action="store_true",
                        help="Test visible native windows under a locked screen without requiring foreground visibility")
    parser.add_argument("--nyc-geojson", type=Path, help="Include the six verified NYC examples using the local workbook sample")
    args = parser.parse_args()
    package(args.out.resolve(), occluded=args.occluded, nyc_geojson=args.nyc_geojson)
