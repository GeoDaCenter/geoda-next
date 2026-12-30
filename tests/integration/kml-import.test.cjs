const assert=require('node:assert/strict');
const {kml}=require('../../apps/sql/import-kml.ts');
const read=body=>JSON.parse(kml(Buffer.from('<kml><Document>'+body+'</Document></kml>')).geojson).features;
const ring=(where,points)=>'<'+where+'BoundaryIs><LinearRing><coordinates>'+points+'</coordinates></LinearRing></'+where+'BoundaryIs>';
const poly='<Polygon>'+ring('outer','0,0 4,0 4,4 0,4 0,0')+ring('inner','1,1 1,2 2,2 2,1 1,1')+'</Polygon>';
const [f]=read('<Placemark id="a"><MultiGeometry>'+poly+'<Polygon>'+ring('outer','5,0 6,0 6,1 5,0')+'</Polygon></MultiGeometry></Placemark>');
assert.equal(f.id,'a');
assert.equal(f.geometry.type,'MultiPolygon');
assert.deepEqual(f.geometry.coordinates.map(p=>p.map(r=>r.length)),[[5,5],[4]]);
const point='<Point><coordinates>0,0</coordinates></Point>';
for(const bad of ['<NetworkLink/>','<LineString/>','<ExtendedData><SchemaData schemaUrl="https://invalid/"/></ExtendedData>',point,
  '<ExtendedData><Data name="a"><value>1</value></Data><Data name="a"><value>2</value></Data></ExtendedData>'])
  assert.throws(()=>read('<Placemark>'+point+bad+'</Placemark>'));
for(const coords of ['1,','1,93','-183,1','0,NaN','0,1 2,3'])assert.throws(()=>read('<Placemark>'+point.replace('0,0',coords)+'</Placemark>'));
assert.throws(()=>kml(Buffer.from('<!DOCTYPE kml><kml><Placemark>'+point+'</Placemark></kml>')));
assert.throws(()=>read('<Placemark>'+poly.replace('0,4 0,0','0,4')+'</Placemark>'));
import('../../apps/shared/datasetFiles.ts').then(({datasetFiles})=>{
  assert.deepEqual(datasetFiles([{name:'areas.KML'}]),[{name:'areas.KML'}]);
  assert.throws(()=>datasetFiles([{name:'a.kml'},{name:'b.kml'}]));
  console.log('PASS KML rings, keys, drop validation and invalid documents');
});
