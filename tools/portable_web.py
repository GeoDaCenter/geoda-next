"""Build a Web-only distribution from an existing Teaching Preview."""
import hashlib
import json
import zipfile
from pathlib import Path


def write_zip(package, gallery, output):
    web = package / "Web"
    record = json.loads((package / "preview.json").read_bytes())
    worker = (web / "offline.js").read_bytes()
    header, manifest, *_ = worker.decode().splitlines()
    if header != 'const BUILD_ID="' + record["webBuild"] + '";':
        raise ValueError("Wrong Web build")
    assets = json.loads(manifest.removeprefix("const ASSETS=").removesuffix(";"))
    if len(assets) != record["offlineResources"] or "index.html" not in assets:
        raise ValueError("Incomplete service worker manifest")
    extras = {"NYC.html": gallery, "Chicago.gda": package / "Chicago.gda",
              "tools.json": package / "tools.json", "offline.js": web / "offline.js"}
    projects = {"Chicago.gda": record["chicagoSHA256"]}
    examples = []
    english = []
    for key, name, figure in [
        ("cearaRatesSHA256", "Ceara-Rates.gda", "6.9"),
        ("oaxacaBinsSHA256", "Oaxaca-Histogram.gda", "7.5"),
        ("oaxacaLinkedSHA256", "Oaxaca-Linked.gda", "7.6"),
        ("oaxacaMeansSHA256", "Oaxaca-Averages.gda", "7.20"),
        ("oaxacaMatrixSHA256", "Oaxaca-Correlations.gda", "7.17"),
    ]:
        if key in record:
            extras[name] = package / name
            projects[name] = record[key]
            english.append(f"/{name} — Volume I, Figure {figure}")
            examples.append(f"下载 /{name} 可打开第一卷图 {figure} 对应的项目。")
    if "cearaCartogramSHA256" in record:
        name = "Ceara-Cartogram.gda"
        extras[name] = package / name
        projects[name] = record["cearaCartogramSHA256"]
        examples.append("下载 /Ceara-Cartogram.gda 可打开第一卷图 5.10 的圆形变形图和联动地图。")
        english.append(f"/{name} — Volume I, Figure 5.10 · Cartogram and linked map")
    if "cearaCoSHA256" in record:
        name = "Ceara-Co-location.gda"
        extras[name] = package / name
        projects[name] = record["cearaCoSHA256"]
        examples.append("下载 /Ceara-Co-location.gda 可打开第一卷图 5.8 的三幅独立联动地图。")
        english.append(f"/{name} — Volume I, Figure 5.8 · Three linked maps")
    if "cearaMovieSHA256" in record:
        name = "Ceara-Map-Movie.gda"
        extras[name] = package / name
        projects[name] = record["cearaMovieSHA256"]
        examples.append("下载 /Ceara-Map-Movie.gda 可打开第一卷图 5.11 的第 21 帧及两幅联动地图。")
        english.append(f"/{name} — Volume I, Figure 5.11 · Frame 21 and two linked maps")
    if "italyBanksSHA256" in record:
        name = "ItalyBanks-HDBSCAN.gda"
        extras[name] = package / name
        projects[name] = record["italyBanksSHA256"]
        examples.append("下载 /ItalyBanks-HDBSCAN.gda 可打开第一卷图 20.18 的分类结果。")
        english.append(f"/{name} — Volume I, Figure 20.18 · HDBSCAN")
    if "guerryTeachingSHA256" in record:
        name = "Guerry-Teaching.gda"
        extras[name] = package / name
        projects[name] = record["guerryTeachingSHA256"]
        english.append(f"/{name} — Weights, PCA and two cluster results")
        examples.append("下载 /Guerry-Teaching.gda，在应用中打开权重管理器、PCA 和两种聚类结果。")
    for filename, key, query, title in [
        ("Local-Moran", "oaxaca", "local-moran", "16.2"),
        ("Conditional-Moran", "conditional", "conditional-moran", "16.15"),
        ("Compare-Moran", "comparison", "compare-moran", None),
        ("Compare-Rates", "rates", "compare-rates", "17.10"),
    ]:
        if key+"SHA256" in record:
            name = f"Oaxaca-{filename}.gda"
            extras[name] = package / name
            projects[name] = record[key+"SHA256"]
            topic = f"Figure {title}" if title else "Chapter 17, comparing local statistics"
            english.append(f"/{name} — {topic} (or append ?example={query} to the site URL)")
            title = f"图 {title}" if title else "第 17 章局部统计量对比"
            examples.append(f"在地址后加 ?example={query} 打开{title}，或下载 /{name}。")
    for filename, key, query, figure in [
        ("Bivariate-Moran", "bivariate", "bivariate-moran", "18.5"),
        ("Multivariate-Geary", "gearyMulti", "geary-multi", "18.11"),
        ("Neighbor-Match", "neighborMatch", "neighbor-match", "18.15"),
    ]:
        if key+"SHA256" in record:
            name = f"Chicago-{filename}.gda"
            extras[name] = package / name
            projects[name] = record[key+"SHA256"]
            english.append(f"/{name} — Figure {figure} (or append ?example={query} to the site URL)")
            examples.append(f"在地址后加 ?example={query} 打开图 {figure}，或下载 /{name}。")
    example = "\n".join(examples)
    if assets.keys() & extras.keys():
        raise ValueError("Duplicate Web resources")
    with zipfile.ZipFile(output, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as bundle:
        for name, expected in assets.items():
            if Path(name).is_absolute() or ".." in Path(name).parts:
                raise ValueError(name)
            data = (web / name).read_bytes()
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError("Changed resource " + name)
            bundle.writestr("Web/" + name, data)
        checks = dict(assets)
        for name, path in extras.items():
            data = path.read_bytes()
            checks[name] = hashlib.sha256(data).hexdigest()
            if name in projects and checks[name] != projects[name]:
                raise ValueError("Wrong project " + name)
            bundle.writestr("Web/" + name, data)
        bundle.writestr("web-files.json", json.dumps(checks, indent=2))
        bundle.write(package / "COPYING", "COPYING")
        bundle.write(Path(__file__).with_name("web_launch.py"), "__main__.py")
        english_examples = "\n".join(english)
        bundle.writestr("README.en.txt", f"""GeoDa Next 0.1 Teaching Preview · Web
简体中文 → README.txt

Use Python 3.9 or later to run the ZIP directly. No extraction or extra packages are needed.

    python3 "{output.name}"

On Windows use py -3 in place of python3. If you extracted the files, run
python3 __main__.py from that directory. You can also serve Web/ on an HTTPS
static host that supports WebAssembly.

Open the printed local address in Chrome with WebGPU. The default is
http://127.0.0.1:4173/. If the port is busy append --port 0 to the command.
Workbook progress belongs to the browser profile and port. The server listens
only on this computer. Press Ctrl+C to stop it.

Open /NYC.html for the project gallery or download /Chicago.gda.
Choose Open → File to open a downloaded project with its data and saved windows.
{english_examples}

Trusted clients can consult /tools.json for WebMCP definitions.
The gallery and local data work offline. Online basemaps request network tiles.
""")
        bundle.writestr("README.txt", f"""GeoDa Next 0.1 Teaching Preview · Web
English → README.en.txt

用 Python 3.9 或更高版本直接运行压缩包，无需解压或安装第三方库。

    python3 "{output.name}"

Windows 可用 py -3 代替 python3。已解压时请在解压目录运行 python3 __main__.py。
也可将 Web 目录单独放在支持 WebAssembly 的 HTTPS 静态站点上。

请在支持 WebGPU 的 Chrome 中打开终端显示的本机地址，默认是 http://127.0.0.1:4173/ 。
端口被占用时可在命令后加 --port 0，进度随浏览器和端口分别保存。
服务仅监听本机，按 Ctrl+C 关闭。

{example}
纽约项目集和截图位于 /NYC.html，芝加哥项目位于 /Chicago.gda。
下载 .gda 后在应用中选择 Open → File 打开。文件包含数据和已保存的窗口。
WebMCP 工具定义位于 /tools.json，供支持 WebMCP 的浏览器和可信客户端使用。
选择在线底图会联网请求瓦片。项目集和本地数据可以断网使用。
""")
    print(output, len(checks), "served files")
