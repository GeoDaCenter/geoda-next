"""Extract GeoDa's real US county observations and the bundled Natural Earth point attributes."""
import json
import sqlite3
from pathlib import Path
from shapely import from_wkb
from shapely.geometry import mapping

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT/'assets/demo'
SOURCE = ROOT.parent/'geoda/BuildTools/CommonDistFiles/web_plugins/samples.sqlite'


def write(name, features):
    assert len(features)==len({f['id'] for f in features})
    text = json.dumps(dict(type='FeatureCollection',features=features),allow_nan=False,separators=(',',':'))
    (DATA/(name+'.geojson')).write_text(text+'\n')


def feature(key, props, geom):
    return dict(type='Feature',id=str(key),properties=props,geometry=geom)


def build():
    db=sqlite3.connect(SOURCE.as_uri()+'?mode=ro',uri=True)
    counties, panel=[], []
    for fips,geom,*values in db.execute(
            'select fips,geometry,hr80,ue80,rd80,hr90,ue90,rd90 from [US Homicides] order by ogc_fid'):
        key=str(fips).zfill(5)
        polygon=from_wkb(geom)
        props=dict(zip(('hr80','ue80','rd80','hr90','ue90','rd90'),values))
        counties.append(feature(key,props,mapping(polygon)))
        # The two years deliberately share one location, with distinct observation keys.
        for year in ('80','90'):
            cols={k:props[k+year] for k in ('hr','ue','rd')}
            panel.append(feature(key+'-19'+year,dict(**cols,year=int('19'+year)),mapping(polygon.representative_point())))
    assert len(counties)==3085 and len(panel)==6170
    write('Counties',counties)
    write('CountyPanel',panel)
    places=json.loads((DATA/'populated_places_simple.geojson').read_text())['features']
    assert len(places)==1251
    write('Places',[feature(r['properties']['ne_id'],
                            {k:r['properties'][k] for k in ('longitude','latitude','pop_max')},
                            # Map geometry is clipped to the supported Web Mercator display extent.
                            dict(type='Point',coordinates=[r['geometry']['coordinates'][0],
                                 max(-85.05112878,min(85.05112878,r['geometry']['coordinates'][1]))])) for r in places])


if __name__=='__main__':
    build()
