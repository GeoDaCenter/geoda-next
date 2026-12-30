import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coordinateNames, coordinateError, csvProblem, gridProblem, parseGrid} from '../../apps/shared/shape-input.ts';

test('Volume 1 §2.3.1 uses Longitude as X even when Latitude is listed first',()=>{
  const sample=JSON.parse(readFileSync(new URL('../../assets/demo/Carjackings.geojson',import.meta.url)));
  const fields=Object.keys(sample.features[0].properties);
  const rows=sample.features.map(f=>fields.map(k=>String(f.properties[k])));
  const coordinates=coordinateNames(fields);
  assert.deepEqual(coordinates,{x:'Longitude',y:'Latitude'});
  assert.equal(csvProblem({fields,rows,...coordinates,id:'ID',epsg:4326,mode:'points',missing:''}),'');
  assert.deepEqual(coordinateNames(['X','Y']),{x:'',y:''});
  assert.deepEqual(coordinateNames(['North','East'],true),{x:'East',y:'North'});
  assert.deepEqual(coordinateNames(['Lat','LAT','Lon']),{x:'',y:''});
});

test('missing coordinates remain records in table-only mode, not zero-valued points',()=>{
  const input={fields:['id','lon','lat'],rows:[['NA','-87.5','41.4'],['02','-87.5','NA']],
    x:'lon',y:'lat',id:'id',epsg:4326,mode:'points',missing:'NA'};
  assert.match(csvProblem(input),/row 2: missing coordinate/);
  assert.equal(csvProblem({...input,mode:'table'}),'');
  assert.match(csvProblem({...input,rows:[input.rows[0],input.rows[0]]}),/unique ID/);
  assert.match(coordinateError('0x8','2',4326),/numeric/);
  assert.match(coordinateError('41','-87',4326),/WGS 84/);
  assert.match(coordinateError('41','-87',32635),/UTM/);
  assert.match(coordinateError('30000000','0',3857),/Mercator/);
});

test('GeoDa CreateGrid ASCII stores rows, columns, then lower-left and upper-right coordinates',()=>{
  const text='10 5\n -87.9401140825235 41.644543121506054\n -87.52413710389523 42.023038586147585';
  const {rows,columns,bounds}=parseGrid(text);
  assert.equal(rows*columns,50);
  assert.equal(gridProblem(rows,columns,bounds),'');
  assert.throws(()=>parseGrid('10 5 1 2 3'));
  assert.throws(()=>parseGrid('10 5 3 2 1 4'));
  assert.throws(()=>parseGrid('1000 1000 0 1 2 3'));
  assert.throws(()=>parseGrid('10.5 2 0 1 2 3'));
});
