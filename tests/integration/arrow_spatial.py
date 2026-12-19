"""Optional M13 interoperability experiment. No runtime dependency for either GeoDa host."""
from array import array
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path

import duckdb
import pyarrow as pa
from shapely.geometry import shape
from shapely import __version__ as shapely_version


def require(condition, description):
    if not condition:
        raise ValueError(description)


def main():
    folder = Path(__file__).resolve().parents[2]
    data = (folder / "assets/demo/Guerry.geojson").read_bytes()
    features = json.loads(data)["features"]
    props = [f["properties"] for f in features]
    codes = [row["CODE_DE"] for row in props]
    require(len(set(codes)) == len(codes) == 85, "unique Guerry keys")
    polygons = [shape(f["geometry"]) for f in features]
    # The query receives polygons and independently prepared interior points.
    # Reverse the right side to make joining by array position fail.
    points = [p.representative_point() for p in polygons]
    numbers = array("d", (row["Litercy"] for row in props))
    numeric = pa.Array.from_buffers(pa.float64(), len(numbers), [None, pa.py_buffer(numbers)])
    geometry = pa.field("geometry", pa.binary(), metadata={
        "ARROW:extension:name": "geoarrow.wkb",
        "ARROW:extension:metadata": json.dumps({"crs_type": "authority_code", "crs": "OGC:CRS84"})
    })
    batch = pa.record_batch([pa.array(codes), numeric, pa.array([p.wkb for p in polygons])],
                            schema=pa.schema([("id", pa.string()), ("litercy", pa.float64()), geometry]))
    # Share through the Arrow C Data interface. Check the actual addresses
    # of value/offset buffers before and after import and a nonzero slice.
    class Export:
        def __arrow_c_array__(self, requested_schema=None):
            return batch.__arrow_c_array__(requested_schema)
    restored = pa.record_batch(Export())
    sliced = restored.slice(2, 12)
    def addresses(b):
        return [buf.address for col in b.columns for buf in col.buffers() if buf is not None]
    require(numeric.buffers()[1].address == numbers.buffer_info()[0], "wrapped double array")
    require(addresses(batch) == addresses(restored) == addresses(sliced) and
            sliced.column(0).to_pylist() == codes[2:14] and sliced.schema.field(2).metadata == geometry.metadata,
            "Arrow slice or metadata")
    db = duckdb.connect(":memory:", config={"autoinstall_known_extensions": "false"})
    try:
        db.execute("LOAD spatial")
        db.execute("SET enable_external_access=false")
        db.register("areas", pa.Table.from_batches([restored]))
        db.register("points", pa.table({"source_id": codes[::-1],
                                       "x": [p.x for p in points[::-1]], "y": [p.y for p in points[::-1]]}))
        physical = db.sql("DESCRIBE areas").fetchall()[2][1]
        require(physical in ("BLOB", "GEOMETRY"), "unknown geometry ingestion")
        expr = "ST_GeomFromWKB(geometry)" if physical == "BLOB" else "geometry"
        db.execute(f"CREATE VIEW regions AS SELECT id, litercy, {expr} AS geom FROM areas")
        joined = db.sql("""
            SELECT a.id, p.source_id, a.litercy
            FROM regions a JOIN points p ON ST_Within(ST_Point(p.x, p.y), a.geom)
            ORDER BY a.litercy DESC, a.id
        """).fetch_arrow_table()
        expected = sorted(zip(codes, codes, numbers), key=lambda t: (-t[2], t[0]))
        require(list(zip(*(col.to_pylist() for col in joined.columns))) == expected, "point in polygon")
        # Multiple output rows can point to a single source record.
        pairs = db.sql("""
            SELECT a.id, b.id FROM regions a JOIN regions b
            ON ST_Intersects(a.geom, b.geom) AND a.id <> b.id ORDER BY a.id, b.id
        """).fetchall()
        ref = json.loads((folder / "tests/reference/guerry-legacy.json").read_bytes())
        neighbors = ref["cases"]["queen"]["neighbors"]
        edges = sorted((key, other) for key, row in zip(codes, neighbors) for other in row)
        require(len(pairs) == 420 and pairs == edges, "Guerry intersection vs original Queen graph")
        index = defaultdict(list)
        for result_row, (source, _) in enumerate(pairs):
            index[source].append(result_row)
        chosen = {"75", "01"}
        result_rows = sorted(i for key in chosen for i in index[key])
        require(len(result_rows) > 2 and {pairs[i][0] for i in result_rows} == chosen, "row provenance")
        result = dict(passed=True, sample="Guerry", sha256=sha256(data).hexdigest(), pyarrow=pa.__version__,
                      duckdb=duckdb.__version__, shapely=shapely_version, sharedBuffers=len(addresses(batch)),
                      geometryScan=physical, matches=joined.num_rows, edges=len(pairs), selected=sorted(chosen),
                      highlightedJoinRows=len(result_rows), queryResultReusedInputBuffer=(
                          joined.column(2).chunk(0).buffers()[1].address == numeric.buffers()[1].address))
        print(json.dumps(result, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
