"""Build a mixed database with the same values as the selected rows in visit380."""
import base64
import json
from pathlib import Path
import subprocess
import sys

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
target = out/'Annual432.gdb'
point = out/'point.geojson'
point.write_text(json.dumps({'type':'FeatureCollection','features':[
    {'type':'Feature','properties':{'code':'001'},'geometry':{'type':'Point','coordinates':[-87,42]}}]}))
rows = out/'annual.csv'
rows.write_text('geoda_id,code,title,n,average\nrow:2,008,East,20,\nrow:3,009,市中心,15,-0.7\n')
rows.with_suffix('.csvt').write_text('String,String,String,Real,Real\n')
if not target.exists():
    subprocess.run(['ogr2ogr','-f','OpenFileGDB',target,point,'-nln','towns'], check=True)
    subprocess.run(['ogr2ogr','-update',target,rows,'-nln','Annual'], check=True)
(out/'folder209.json').write_text(json.dumps({p.name:base64.b64encode(p.read_bytes()).decode()
    for p in target.iterdir() if p.is_file()}))
