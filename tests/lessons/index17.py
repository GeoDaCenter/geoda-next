"""Index textbook sample metadata. The picker uses GeoDa Next WebGPU previews."""
from pathlib import Path
import json

BOOKS = {
    "Carjackings": (1412, [1], "Chicago · 2020", "Vehicle hijackings", "ID"),
    "Ceara": (184, [1,2], "Brazil · 2013–16", "Zika and microcephaly by municipality", "code7"),
    "Oaxaca": (570, [1], "Mexico · 2010–20", "Poverty, housing and development", "ID"),
    "ItalyBanks": (261, [1,2], "Italy · 2011–17", "Community bank balance sheets", "idd"),
    "ChicagoCCA": (77, [1,2], "Chicago · 2020", "Community areas and population by district", "area_num_1"),
    "ChicagoSDOH": (791, [1,2], "Chicago · 2014", "Social determinants of health by census tract", "geoid10"),
    "Spirals": (300, [1,2], "Synthetic", "Two interlocking point spirals", "id"),
}


def build():
    entries = {}
    for name, (n, volumes, place, description, key) in BOOKS.items():
        rows = json.loads(Path("assets/demo",name+".geojson").read_bytes())["features"]
        if len(rows) != n or len({f["id"] for f in rows}) != n:
            raise ValueError(name)
        for f in rows:
            if key != "id" and int(f["properties"][key]) != int(f["id"]):
                raise ValueError("Unexpected ID "+name)
        types = {f["geometry"]["type"] for f in rows}
        if types != {"Point"} and not types <= {"Polygon","MultiPolygon"}:
            raise ValueError("Unexpected sample geometry "+name)
        fields = sorted({k for f in rows for k in f["properties"]})
        entries[name] = dict(rows=n,volumes=volumes,place=place,description=description,key=key,
            geometry="Points" if types=={"Point"} else "Polygons",fields=fields)
    return entries

if __name__=="__main__":
    Path("apps/shared/book-samples.json").write_text(json.dumps(build(),indent=2,ensure_ascii=False)+"\n")
