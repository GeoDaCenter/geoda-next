"""Extract toolbar reference from a separate, read-only original GeoDa checkout."""
from pathlib import Path
from hashlib import sha256
import json, subprocess, sys
from xml.etree import ElementTree

def extract(repo):
    manifest=repo/'rc/toolbar.xrc'
    toolbar=ElementTree.parse(manifest).find(".//object[@name='ToolBar']")
    tools=[]
    for obj in toolbar.findall("./object[@class='tool']"):
        rel=obj.findtext('bitmap')
        digest=sha256((repo/'rc'/rel).read_bytes()).hexdigest()
        tools.append(dict(id=obj.get('name'),title=obj.findtext('tooltip'),bitmap=rel,sha256=digest))
    assert len(tools)==25
    revision=subprocess.check_output(['git','-C',repo,'rev-parse','HEAD'],text=True).strip()
    return dict(revision=revision,xrc=sha256(manifest.read_bytes()).hexdigest(),tools=tools)

if __name__=='__main__':
    print(json.dumps(extract(Path(sys.argv[1])),indent=2))
