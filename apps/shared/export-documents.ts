import type {StudyGeometry} from './types.ts';
type Column = {name:string; numeric?:boolean; type?:string};
// KML 2.2 unprojected coordinates and typed SimpleData. Never use source
// headers as element names, or infer links/styles from attribute values.
import {xml,featureId} from './export-gml.ts';
import * as xlsx from '@e965/xlsx';
const attr=(value: string)=>xml(value).replaceAll('"','&quot;').replaceAll('\n','&#10;').replaceAll('\t','&#9;');
function coord([x,y]: number[]){
  if(x===undefined||y===undefined||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90)throw Error('Invalid KML coordinate.');
  return x+','+y;
}
function polygon(rings: number[][][]){
  if(!rings.length)throw Error('Cannot save an empty polygon.');
  return '<Polygon>'+rings.map((ring,i)=>{
    const edge=i?'innerBoundaryIs':'outerBoundaryIs';
    const coords=ring.map(coord);
    if(coords.length<4||coords.at(-1)!==coords[0])throw Error('Expected closed KML ring.');
    return '<'+edge+'><LinearRing><coordinates>'+coords.join(' ')+'</coordinates></LinearRing></'+edge+'>';
  }).join('')+'</Polygon>';
}
function geometry(g: StudyGeometry){
  if(g.type==='Point')return '<Point><coordinates>'+coord(g.coordinates)+'</coordinates></Point>';
  if(g.type==='Polygon')return polygon(g.coordinates);
  if(g.type==='MultiPolygon')return '<MultiGeometry>'+g.coordinates.map(polygon).join('')+'</MultiGeometry>';
  throw Error('Choose a point or polygon layer.');
}
function kml(columns: Column[],rows: unknown[][],shapes: StudyGeometry[]){
  const fields=columns.slice(1).map(c=>({name:attr(c.name),type:c.numeric?'double':c.type==='BOOLEAN'?'bool':'string'}));
  const out=['<?xml version="1.0" encoding="UTF-8"?>','<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',
    '<Schema id="GeoDaNextFields" name="attributes">',
    ...fields.map(f=>'<SimpleField name="'+f.name+'" type="'+f.type+'"/>'),'</Schema>'];
  for(const [i,row] of rows.entries()){
    const values=fields.map((f,j)=>row[j+1]==null?'':'<SimpleData name="'+f.name+'">'+xml(row[j+1])+'</SimpleData>');
    out.push('<Placemark id="'+featureId(row[0])+'"><ExtendedData><SchemaData schemaUrl="#GeoDaNextFields">',
      values.join(''),'</SchemaData></ExtendedData>',geometry(shapes[i]!),'</Placemark>');
  }
  out.push('</Document></kml>');
  return new TextEncoder().encode(out.join('\n'));
}
function ods(columns: Column[],rows: unknown[][]){
  if(columns.length>512||columns.length*(rows.length+1)>8000000)throw Error('Choose fewer rows or columns.');
  const book=xlsx.utils.book_new();
  // Use explicit scalar cells. In particular "=..." is data, never a formula.
  const sheet=xlsx.utils.aoa_to_sheet([columns.map(c=>c.name),...rows],{dense:true});
  xlsx.utils.book_append_sheet(book,sheet,'Data');
  return new Uint8Array(xlsx.write(book,{type:'array',bookType:'ods',compression:true}));
}
export {kml,ods};
