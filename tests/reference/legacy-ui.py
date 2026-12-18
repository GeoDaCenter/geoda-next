"""Extract original, ordered teaching paths for the implemented subset, independent of Next."""
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys
from xml.etree import ElementTree

repo = Path(sys.argv[1] if len(sys.argv) > 1 else "../geoda")
rev = json.loads(Path(__file__).with_name('chicago-legacy.json').read_bytes())["revision"]


def read(name):
    return subprocess.check_output(["git", "-C", repo, "show", f"{rev}:rc/{name}"])


commands = dict(zip(
    ("IDM_HIST", "IDM_BOX", "IDM_SCATTERPLOT", "IDM_SCATTERPLOT_MAT", "IDM_3DP", "IDM_PCP",
     "ID_SHOW_CONDITIONAL_HIST_VIEW", "ID_SHOW_CONDITIONAL_SCATTER_VIEW", "ID_SHOW_CONDITIONAL_BOX_VIEW",
     "ID_TOOLS_DATA_KMEANS", "ID_TOOLS_DATA_HCLUSTER", "IDM_UNI_LISA", "ID_REGRESSION_CLASSIC"),
    ("HISTOGRAM", "box", "SCATTER", "matrix", "3d", "pcp", "conditional-histogram",
     "conditional-scatter", "conditional-box", "kmeans", "ward", "spatial-open", "regression")
))
icons = dict(commands, ID_NEW_PROJECT="OPEN", ID_SAVE_PROJECT="SAVE", IDM_NEW_TABLE="TABLE",
             ID_MAP_CHOICES="MAP", ID_COND_PLOT_CHOICES="conditional", ID_CLUSTERING_CHOICES="clusters")


def paths(parent, path):
    for obj in parent.findall("object"):
        label = obj.findtext("label", "").replace("&", "").strip()
        if obj.get("class") == "wxMenu":
            yield from paths(obj, path + [label])
        elif obj.get("name") in commands:
            yield commands[obj.get("name")], path + [label]


menu = dict(paths(ElementTree.fromstring(read("menus.xrc")).find('.//object[@class="wxMenuBar"]'), []))
assert set(menu) == set(commands.values())
tools = []
for item in ElementTree.fromstring(read("toolbar.xrc")).findall('.//object[@class="tool"]'):
    key = icons.get(item.get("name"))
    if key:
        tools.append([key, item.findtext("tooltip"), sha256(read(item.findtext("bitmap"))).hexdigest()])
dialog = ElementTree.fromstring(read("dialogs.xrc")).find('.//object[@name="IDD_REGRESSION"]')
regression = [e.text.strip().replace("&", "") for e in dialog.iter("label")]
print(json.dumps(dict(revision=rev, menu=menu, tools=tools, regression=regression), indent=2))
