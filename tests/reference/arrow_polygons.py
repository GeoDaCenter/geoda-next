"""Rebuild the five input fields checked by visit476 using the bundled Oaxaca sample."""
from decimal import Decimal
import json
from pathlib import Path
import sys

import pyarrow as pa


def build(path):
    ids = [20174, 20023, 20033, 20045, 20063, 20067, 20077, 20078, 20083, 20084,
           20091, 20096, 20102, 20107, 20115, 20145, 20157, 20550, 20178, 20224,
           20227, 20293, 20310, 20342, 20343, 20350, 20375, 20385, 20390, 20399,
           20403, 20409, 20411, 20523, 20539, 20553, 20338, 20565]
    source = Path(__file__).resolve().parents[2] / 'assets/demo/Oaxaca.geojson'
    data = json.loads(source.read_text(encoding='utf-8'))
    features = {f['properties']['ID']: f for f in data['features']}
    rows = [features[i]['properties'] for i in ids]
    geometry = []
    for i in ids:
        g = features[i]['geometry']
        parts = g['coordinates']
        if g['type'] == 'Polygon':
            parts = [parts]
        geometry.append([[[dict(x=x, y=y) for x, y in ring] for ring in p] for p in parts])
    columns = {'ID': ids, 'id_1': list(map(str, ids)), 'mun_name': [r['mun_name'] for r in rows]}
    for field in ['Shape_Area', 'ppov_20']:
        columns[field] = pa.array([Decimal(format(r[field], '.15f')) for r in rows],
                                  type=pa.decimal128(20, 15))
    columns['geometry'] = geometry
    metadata = {'primary_column': 'geometry', 'columns': {
        'geometry': {'encoding': 'geoarrow.multipolygon', 'crs': 'EPSG:4326'}}}
    table = pa.table(columns).replace_schema_metadata({'geo': json.dumps(metadata)})
    options = pa.ipc.IpcWriteOptions(compression='lz4')
    with path.open('xb') as out, pa.ipc.new_file(out, table.schema, options=options) as writer:
        writer.write_table(table)


if __name__ == '__main__':
    build(Path(sys.argv[1]))
