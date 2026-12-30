// Read the specific record boundary shown in Figure 2.6 independently of
// both the GeoDa writer and the GDAL reader.
function inspect(text){
  const rows=text.split('<ogr:featureMember>').slice(1);
  const first=rows[0],second=rows[1];
  if(!first?.includes('<ogr:Chicago_community_areas gml:id="geoda.3335">')||
      !second?.includes('<ogr:Chicago_community_areas gml:id="geoda.3336">')||
      !text.includes('xmlns:gml="http://www.opengis.net/gml/3.2"'))throw Error('Expected GML 3.2 Chicago polygons');
  const read=(row,tag)=>{
    const start=row.indexOf('<'+tag+'>'),end=row.indexOf('</'+tag+'>');
    if(start<0||end<start)throw Error('Missing '+tag);
    return row.slice(start+tag.length+2,end);
  };
  const numbers=(row,tag)=>read(row,'gml:'+tag).split(' ').map(Number);
  const coordinates=row=>{
    const xy=numbers(row,'posList');
    return Array.from({length:xy.length/2},(_,i)=>xy.slice(2*i,2*i+2));
  };
  const attrs={};
  for(const key of ['area_num_1','community','shape_area','shape_len','districtno','district']){
    const raw=read(first,'ogr:'+key);
    attrs[key]=['community','district'].includes(key)?raw:Number(raw);
  }
  const box=[...numbers(second,'lowerCorner'),...numbers(second,'upperCorner')];
  return {first:attrs,box,tail:coordinates(first).slice(-6),head:coordinates(second).slice(0,6),rows:rows.length,
    surfaces:rows.filter(r=>r.includes('<gml:MultiSurface ')).length};
}
module.exports={inspect};
