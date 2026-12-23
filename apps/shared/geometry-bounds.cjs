const {parseCRS}=require('./export-crs17.cjs');

function scan(){
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  let points=0;
  return {
    add(x,y){
      if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Expected finite X and Y coordinates.');
      if(++points>4000000)throw Error('Choose a layer with at most four million vertices.');
      bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);
      bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
    },
    finish(features){
      if(!features||!points)throw Error('No geometry in this data source.');
      if(!(bounds[0]<bounds[2]&&bounds[1]<bounds[3]))throw Error('The source must span both X and Y.');
      return {bounds,features,points};
    }
  };
}

function geojson(text){
  const content=JSON.parse(text.replace(/^\uFEFF/,''));
  if(content?.type!=='FeatureCollection'||!Array.isArray(content.features))
    throw Error('Choose a GeoJSON FeatureCollection.');
  const ref=content.crs?.properties?.name;
  const epsg=!content.crs||/^(?:urn:ogc:def:crs:OGC:1\.3:|OGC:)?CRS84$/i.test(ref)?4326:
    parseCRS(String(ref||'').replace(/^urn:ogc:def:crs:EPSG::/i,'EPSG:'));
  const {add,finish}=scan();
  const depths={Point:0,MultiPoint:1,LineString:1,MultiLineString:2,Polygon:2,MultiPolygon:3};
  function visit(coords,depth){
    if(!Array.isArray(coords)||!coords.length)throw Error('Missing GeoJSON coordinates.');
    if(depth===0)add(coords[0],coords[1]);
    else for(const c of coords)visit(c,depth-1);
  }
  let features=0;
  for(const f of content.features){
    if(f?.type!=='Feature')throw Error('Expected a GeoJSON Feature.');
    const g=f.geometry;
    if(g===null)continue;
    if(!Object.hasOwn(depths,g?.type))throw Error('Choose points, lines or polygons.');
    visit(g.coordinates,depths[g.type]);features++;
  }
  return {...finish(features),epsg};
}

module.exports={scan,geojson};
