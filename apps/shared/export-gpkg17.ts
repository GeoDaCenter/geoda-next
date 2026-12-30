// OGC GeoPackage 1.3, two-dimensional vector features.
// https://www.geopackage.org/spec/ (core and simple features)
import {ident} from '../sql/query.ts';
import {wkt} from './export-crs17.ts';
import type {Sqlite,Column,Scalar} from './exports.ts';

function wrap(hex:string|null,epsg:number) {
  if (hex==null) return null;
  if (!/^(?:[a-f\d]{2})+$/i.test(hex)) throw Error('Expected a WKB geometry.');
  const bytes=new Uint8Array(8+hex.length/2);
  bytes.set([71,80,0,1]); // GP, version 0, little endian, no optional envelope
  new DataView(bytes.buffer).setInt32(4,epsg,true);
  for(let i=0;i<hex.length;i+=2) bytes[8+i/2]=parseInt(hex.slice(i,i+2),16);
  return bytes;
}

async function geopackage(sqlite:Sqlite,epsg:number,columns:Column[],rows:Scalar[][],wkb:(string|null)[]|null,extent?:(number|null)[],geometryType?:string) {
  const SQL=await sqlite();
  const db=new SQL.Database();
  try {
    db.run(`PRAGMA application_id=1196444487;
      PRAGMA user_version=10300;
      PRAGMA foreign_keys=ON;
      BEGIN;
      CREATE TABLE gpkg_spatial_ref_sys(
        srs_name TEXT NOT NULL, srs_id INTEGER NOT NULL PRIMARY KEY,
        organization TEXT NOT NULL, organization_coordsys_id INTEGER NOT NULL,
        definition TEXT NOT NULL, description TEXT);
      CREATE TABLE gpkg_contents(
        table_name TEXT NOT NULL PRIMARY KEY, data_type TEXT NOT NULL, identifier TEXT UNIQUE,
        description TEXT DEFAULT '', last_change DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE,
        srs_id INTEGER REFERENCES gpkg_spatial_ref_sys(srs_id));
      CREATE TABLE gpkg_geometry_columns(
        table_name TEXT NOT NULL REFERENCES gpkg_contents(table_name),column_name TEXT NOT NULL,
        geometry_type_name TEXT NOT NULL, srs_id INTEGER NOT NULL REFERENCES gpkg_spatial_ref_sys(srs_id),
        z TINYINT NOT NULL, m TINYINT NOT NULL, PRIMARY KEY(table_name,column_name), UNIQUE(table_name));`);
    for (const code of new Set([-1,0,4326,epsg])) {
      const name=code===-1?'Undefined Cartesian SRS':code===0?'Undefined geographic SRS':'EPSG:'+code;
      db.run('INSERT INTO gpkg_spatial_ref_sys VALUES(?,?,?,?,?,NULL)',
        [name,code,code<1?'NONE':'EPSG',code,code<1?'undefined':wkt(code)]);
    }
    if(!wkb){
      db.run("INSERT INTO gpkg_contents(table_name,data_type,identifier) VALUES ('features','attributes','features')");
    }else{
      if(!extent||extent.length!==4||wkb.length!==rows.length||!geometryType||
        !['POINT','POLYGON','MULTIPOLYGON','GEOMETRY'].includes(geometryType))throw Error('Invalid GeoPackage geometry metadata.');
      db.run(`INSERT INTO gpkg_contents(table_name,data_type,identifier,min_x,min_y,max_x,max_y,srs_id)
        VALUES ('features','features','features',?,?,?,?,?)`,[...extent,epsg]);
      db.run("INSERT INTO gpkg_geometry_columns VALUES ('features','geometry',?,?,0,0)",[geometryType,epsg]);
    }
    const attrs=columns.map(c=>ident(c.name)+' '+(c.numeric?'REAL':c.type==='BOOLEAN'?'BOOLEAN':'TEXT'));
    let fid='fid';
    while(columns.some(c=>c.name.toLowerCase()===fid)) fid='_'+fid;
    db.run('CREATE TABLE features('+ident(fid)+' INTEGER PRIMARY KEY AUTOINCREMENT, '+(wkb?'geometry '+geometryType+', ':'')+attrs.join(',')+')');
    const insert=db.prepare('INSERT INTO features VALUES(NULL'+',?'.repeat(columns.length+(wkb?1:0))+')');
    try {
      rows.forEach((row,i)=>insert.run([...(wkb?[wrap(wkb[i]!, epsg)]:[]),...row.map(v=>typeof v==='boolean'?+v:v)]));
    } finally { insert.free(); }
    // GDAL can use the single-threaded Arrow fast path in WebAssembly when
    // the consecutive feature ids have an exact count. Keep it valid on edits.
    db.run(`CREATE TABLE gpkg_ogr_contents(table_name TEXT NOT NULL PRIMARY KEY, feature_count INTEGER);
      INSERT INTO gpkg_ogr_contents SELECT 'features', count(*) FROM features;
      CREATE TRIGGER trigger_insert_feature_count_features AFTER INSERT ON features BEGIN
        UPDATE gpkg_ogr_contents SET feature_count=feature_count+1 WHERE table_name='features'; END;
      CREATE TRIGGER trigger_delete_feature_count_features AFTER DELETE ON features BEGIN
        UPDATE gpkg_ogr_contents SET feature_count=feature_count-1 WHERE table_name='features'; END;
      COMMIT;`);
    return db.export();
  } finally { db.close(); }
}
export {geopackage};
