"""Make a portable, offline screenshot viewer with the six packaged NYC projects."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / "docs/next/results/preview-views"
MULTI = "2b_eda_multi/lab2b.html"
VIEWS = [
    ("Periods", "三期地图", "2002 · 2005 · 2008", "3c_spacetime/lab3c.html",
     "三个年份使用相同的家庭规模分级。落在第二档的地区从 15 个增加到 20 个，再到 24 个。",
     [("compact", "小屏并排"), ("periods", "宽屏布局")]),
    ("Matrix", "散点矩阵与条件地图", "4 个变量 · 9 幅地图", MULTI + "#scatter-plot-matrix",
     "四个变量组成 12 张散点图和 4 张直方图。选择地图图例中的低租金离群组后，矩阵里会同步标出这 3 个地区。",
     [("matrix", "全部地区"), ("linked", "选中 3 个地区")]),
    ("Bubble", "气泡图与平行坐标图", "2002 年租金 · 6 组", MULTI,
     "气泡大小和颜色都表示租金。选择最高一组，右侧平行坐标图会突出显示同样的 6 个地区。",
     [("bubble", "全部地区"), ("six", "选中最高组")]),
    ("Space", "三维刷选", "3 个轴 · 6 条记录", MULTI,
     "这个项目保留了 6 个高租金地区的选区。平行坐标图中的橙线对应右侧三维选择框内的记录。",
     [("space", "已保存的选区")]),
    ("Scatter", "条件散点图", "3 × 3 分面", MULTI + "#creating-conditional-scatter-plots",
     "55 个地区按 hhsiz00 和 yrhom02 划分为 9 组。每组分别显示 kids2000 与 pubast00 的散点和拟合线。",
     [("scatter", "分组比较")]),
    ("Backgrounds", "独立底图", "Positron · Dark", "3a_mapping/lab3a.html",
     "项目重新打开时暂停联网。图中展示分别启用浅色和深色矢量底图后的效果，两个窗口共享选区。",
     [("vector", "在线效果"), ("local", "本地底图")]),
]


def build(package, output):
    folder = package / "NYC"
    source = json.loads((folder / "source.json").read_text("utf8"))
    manifest = json.loads((package / "preview.json").read_text("utf8"))
    files = manifest["nycSHA256"]
    expected = sorted(f"NYC-{name}.gda" for name, *_ in VIEWS)
    if source["rows"] != 55 or source["projects"] != expected or sorted(files) != expected:
        raise ValueError("Expected the six NYC projects from package:teaching")
    items = []
    for name, title, label, chapter, caption, shots in VIEWS:
        file = f"NYC-{name}.gda"
        data = (folder / file).read_bytes()
        if data[8:12] != b"DUCK" or hashlib.sha256(data).hexdigest() != files[file]:
            raise ValueError(f"Unexpected project contents in {file}")
        images = []
        for key, text in shots:
            image = (SHOTS / f"nyc-{key}.png").read_bytes()
            if not image.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError(f"Invalid screenshot {key}")
            images.append([text, "data:image/png;base64," + base64.b64encode(image).decode()])
        items.append(dict(title=title, label=label, chapter=chapter, caption=caption, images=images,
                          file=file, sha256=files[file],
                          archive=base64.b64encode(gzip.compress(data, mtime=0)).decode()))
    template = Path(__file__).with_suffix(".html").read_text("utf8")
    if template.count("__PROJECTS__") != 1:
        raise ValueError("Expected one project catalog")
    with output.open("x", encoding="utf8") as page:
        page.write(template.replace("__PROJECTS__", json.dumps(items, ensure_ascii=False).replace("<", "\\u003c")))
    print(output, len(items), "projects,", sum(len(i["images"]) for i in items), "screenshots")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--web-zip", type=Path, help="Also export a Web-only ZIP with the gallery")
    args = parser.parse_args()
    build(args.package, args.output)
    if args.web_zip:
        from portable_web import write_zip
        write_zip(args.package, args.output, args.web_zip)
