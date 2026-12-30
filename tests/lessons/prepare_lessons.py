"""Rebuild the four polygon examples from original GeoDa Center downloads."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import zipfile

SAMPLES = [
    ('Chi-CCA','ChicagoCCA','area_num_1',77,'3c36b8e567ef8c7b984ee029246f29f87a264ae1d8472610f23db032cbf1dd85'),
    ('Chi-SDOH','ChicagoSDOH','geoid10',791,'45ed38736f15e6ba423fd81d574de61907dbe86555f8b4fae9ce4183b99a6eee'),
    ('ceara','Ceara','code7',184,'46748fa4c5a546710e8561f378fbea8a2ec8aecf77cdccb740762d235406294c'),
    ('Oaxaca','Oaxaca','ID',570,'013738d09f00580065280bedd494c8b8e0321955b99692d4c316193aa7319a5e'),
]


def build(folder):
    for slug, name, field, n, checksum in SAMPLES:
        path = folder / (slug+'.zip')
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != checksum:
            raise ValueError('Check source archive '+slug)
        if name == 'ChicagoCCA':
            g = json.loads(subprocess.check_output(['ogr2ogr','-f','GeoJSON','/vsistdout/',
                '/vsizip/'+str(path.resolve())+'/Chi_CCA/Chicago_2020_sdoh.shp','-t_srs','EPSG:4326']))
        else:
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                source, = [s for s in z.namelist() if s.endswith('.geojson') and not s.startswith('__')]
                g = json.loads(z.read(source))
        rows = g['features']
        for row in rows:
            key = row['properties'][field]
            if key is None or int(key) != key:
                raise ValueError('Missing ID in '+name)
            row['id'] = str(int(key))
        if not len(rows) == len({r['id'] for r in rows}) == n:
            raise ValueError('Classroom row count or ID mismatch '+name)
        data = dict(type='FeatureCollection',name=name,features=rows)
        dest = Path('assets/demo')/(name+'.geojson')
        dest.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')
        print(name, n, len(rows[0]['properties']), dest.stat().st_size)


if __name__ == '__main__':
    build(Path(sys.argv[1]))
