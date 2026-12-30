"""Generate byte 0x80–0xFF maps from Python's built-in standard codecs.
Node and Chromium TextDecoder aliases differ (ISO-8859-1 and Windows-1252).
Do not coerce undefined byte positions into valid characters."""
import json
from pathlib import Path

encodings={
    **{'windows-'+str(i):'cp'+str(i) for i in range(1250,1259)},
    **{'iso-8859-'+str(i):'iso8859-'+str(i) for i in [1,2,3,5,7,8,9,10,15]},
    'cp852':'cp852','cp866':'cp866','koi8-r':'koi8-r'
}
maps={k:bytes(range(128,256)).decode(v,errors='replace') for k,v in encodings.items()}
assert all(len(s)==128 for s in maps.values())
file=Path(__file__).resolve().parents[1]/'apps/shared/single-byte-tables.json'
file.write_text(json.dumps(maps,indent=2)+'\n',encoding='ascii')
