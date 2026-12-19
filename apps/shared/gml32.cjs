// Vol I §2.2.1.3. Write an inline GML 2 collection with conventional XY
// srsName notation. No DTD, external schema, or network lookup is needed.
function xml(value){
  const text=String(value);
  if(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u.test(text))
    throw Error('A value contains characters not representable in XML 1.0.');
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\r','&#13;');
}
function tags(columns){
  const used=new Set(['geometryproperty','fid','gml_id','ogr_fid']);
  return columns.map(({name})=>{
    let key=name.replace(/[^\p{L}\p{N}_.-]/gu,'_');
    if(!/^[\p{L}_]/u.test(key)||/^xml/i.test(key))key='_'+key;
    while(used.has(key.toLowerCase()))key='_'+key;
    used.add(key.toLowerCase());
    return key;
  });
}
function xy(p){
  if(!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))
    throw Error('Invalid GML coordinate.');
  return p[0]+','+p[1];
}
function polygon(rings,crs=''){
  if(!rings?.length)throw Error('Cannot export an empty GML polygon.');
  const content=rings.map((ring,i)=>{
    if(ring.length<4||xy(ring[0])!==xy(ring.at(-1)))throw Error('Expected a closed GML boundary.');
    const name=i?'innerBoundaryIs':'outerBoundaryIs';
    return '<gml:'+name+'><gml:LinearRing><gml:coordinates>'+ring.map(xy).join(' ')+
      '</gml:coordinates></gml:LinearRing></gml:'+name+'>';
  }).join('');
  return '<gml:Polygon'+crs+'>'+content+'</gml:Polygon>';
}
function geometry({type,coordinates},crs){
  if(type==='Point')return '<gml:Point'+crs+'><gml:coordinates>'+xy(coordinates)+'</gml:coordinates></gml:Point>';
  if(type==='Polygon')return polygon(coordinates,crs);
  if(type==='MultiPolygon'&&coordinates.length)
    return '<gml:MultiPolygon'+crs+'>'+coordinates.map(part=>'<gml:polygonMember>'+polygon(part)+'</gml:polygonMember>').join('')+'</gml:MultiPolygon>';
  throw Error('GML supports point and polygon layers.');
}
// A feature ID carries the original key as UTF-8 in hexadecimal. GML
// readers can otherwise infer a number and lose zeros in a text ID.
function featureId(key){
  return 'geoda.'+Array.from(new TextEncoder().encode(String(key)),b=>b.toString(16).padStart(2,'0')).join('');
}
function featureKey(fid){
  if(typeof fid!=='string'||!/^geoda\.(?:[a-f0-9]{2})+$/.test(fid))return undefined;
  const bytes=Uint8Array.from(fid.slice(6).match(/../g),b=>parseInt(b,16));
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
function gml(columns,rows,geometries,extent,epsg){
  const fields=tags(columns);
  const crs=' srsName="EPSG:'+epsg+'"';
  const lines=['<?xml version="1.0" encoding="utf-8"?>',
    '<ogr:FeatureCollection xmlns:ogr="http://ogr.maptools.org/" xmlns:gml="http://www.opengis.net/gml" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
    '<gml:boundedBy><gml:Box'+crs+'><gml:coordinates>'+xy(extent)+' '+xy(extent.slice(2))+'</gml:coordinates></gml:Box></gml:boundedBy>'];
  for(const [i,row] of rows.entries()){
    const attrs=fields.map((tag,j)=>row[j]==null?'<ogr:'+tag+' xsi:nil="true"/>':'<ogr:'+tag+'>'+xml(row[j])+'</ogr:'+tag+'>');
    lines.push('<gml:featureMember><ogr:features fid="'+featureId(row[0])+'">',
      '<ogr:geometryProperty>'+geometry(geometries[i],crs)+'</ogr:geometryProperty>',
      attrs.join(''),'</ogr:features></gml:featureMember>');
  }
  lines.push('</ogr:FeatureCollection>','');
  return new TextEncoder().encode(lines.join('\n'));
}
module.exports={gml,featureKey};
