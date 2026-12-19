"""Generate a lightweight picker index, with one representative point per observation."""
from pathlib import Path
import json

BOOKS = {
    "Carjackings": (1412, [1], "Chicago · 2020", "Vehicle hijackings", "ID"),
    "Ceara": (184, [1,2], "Brazil · 2013–16", "Zika and microcephaly by municipality", "code7"),
    "Oaxaca": (570, [1], "Mexico · 2010–20", "Poverty, housing and development", "ID"),
    "ItalyBanks": (261, [1,2], "Italy · 2011–17", "Community bank balance sheets", "idd"),
    "ChicagoCCA": (77, [1,2], "Chicago · 2020", "Community areas and population by district", "area_num_1"),
    "ChicagoSDOH": (791, [1,2], "Chicago · 2014", "Social determinants of health by census tract", "geoid10"),
    "Spirals": (300, [1,2], "Synthetic", "Three intertwined point clusters", "id"),
}


def build():
    entries = {}
    for name, (n, volumes, place, description, key) in BOOKS.items():
        rows = json.loads(Path("assets/demo",name+".geojson").read_bytes())["features"]
        if len(rows) != n or len({f["id"] for f in rows}) != n:
            raise ValueError(name)
        points = []
        for f in rows:
            g = f["geometry"]
            if key != "id" and int(f["properties"][key]) != int(f["id"]):
                raise ValueError("Unexpected ID "+name)
            ring = g["coordinates"]
            if g["type"] == "Point":
                points.append(ring)
            else:
                if g["type"] == "MultiPolygon":
                    ring = max(ring,key=lambda p:len(p[0]))
                points.append([sum(axis)/len(axis) for axis in zip(*ring[0])])
        x,y = zip(*points)
        w,h = max(x)-min(x),max(y)-min(y)
        scale = min(230/w,128/h)
        dots = "".join(f"M{round((a-min(x)-w/2)*scale+125)} {round((max(y)-b-h/2)*scale+72)}h.1"
                     for a,b in points)
        fields = sorted({k for f in rows for k in f["properties"]})
        entries[name] = dict(rows=n,volumes=volumes,place=place,description=description,key=key,
            geometry="Points" if g["type"]=="Point" else "Polygons",fields=fields,dots=dots)
    return entries

if __name__=="__main__":
    Path("apps/shared/book-samples.json").write_text(json.dumps(build(),indent=2,ensure_ascii=False)+"\n")
