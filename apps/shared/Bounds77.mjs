import {parseCRS} from './export-crs17.cjs';
import {readShapeZip} from './archive82.cjs';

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

// Only the geometry stream is needed. Read actual XY values so stale cached
// extents, including extents for deleted or replaced features, cannot leak in.
function shp(bytes){
  const view=new DataView(bytes);
  const n=view.byteLength,u=(i,little=true)=>view.getUint32(i,little),d=i=>view.getFloat64(i,true);
  const invalid=()=>{throw Error('Invalid or truncated XY Shapefile.');};
  if(n<100||u(0,false)!==9994||u(24,false)*2!==n||u(28)!==1000)invalid();
  const kind=u(32);
  if(![1,3,5,8].includes(kind))throw Error('Choose a 2D Point, MultiPoint, Line or Polygon Shapefile.');
  const {add,finish}=scan();
  let at=100,record=0,features=0;
  while(at<n){
    if(at+12>n||u(at,false)!==++record)invalid();
    const length=u(at+4,false)*2,start=at+8,end=start+length;
    at=end;
    if(length<4||end>n)invalid();
    if(u(start)===0&&length===4)continue;
    if(u(start)!==kind)invalid();
    features++;
    if(kind===1){
      if(length!==20)invalid();
      add(d(start+4),d(start+12));
      continue;
    }
    const multi=kind===8;
    if(length<(multi?40:44))invalid();
    const parts=multi?0:u(start+36),count=u(start+(multi?36:40));
    let pos=start+(multi?40:44)+4*parts;
    if(!count||pos+16*count!==end||(!multi&&!parts))invalid();
    for(let i=0;i<parts;i++){
      const a=u(start+44+4*i),b=i+1===parts?count:u(start+48+4*i);
      if((!i&&a!==0)||b>count||b-a<(kind===5?4:2))invalid();
      if(kind===5&&(d(pos+a*16)!==d(pos+(b-1)*16)||d(pos+a*16+8)!==d(pos+(b-1)*16+8)))invalid();
    }
    for(let j=0;j<count;j++,pos+=16)add(d(pos),d(pos+8));
  }
  const result=finish(features);
  return {...result,recomputed:result.bounds.some((x,i)=>d(36+i*8)!==x)};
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

export async function readExtent(files){
  if(files.length===1 && /\.zip$/i.test(files[0].name)){
    const file=files[0];
    if(file.size>64*1024*1024)throw Error('Choose a ZIP up to 64 MiB.');
    const {shp:source,prj}=await readShapeZip(new Uint8Array(await file.arrayBuffer()));
    return {name:file.name,...shp(source.slice().buffer),
      epsg:prj?parseCRS(new TextDecoder().decode(prj)):null};
  }
  const data=files.filter(f=>/\.(?:shp|geojson|json)$/i.test(f.name));
  if(data.length!==1)throw Error('Choose one .shp or .geojson file.');
  const file=data[0];
  if(!file.size||file.size>64*1024*1024)throw Error('Choose a nonempty source up to 64 MiB.');
  const name=file.name;
  let result;
  if(/\.shp$/i.test(name)){
    const base=name.slice(0,-4).toLowerCase();
    const extras=files.filter(f=>f!==file);
    if(extras.some(f=>!['prj','dbf','shx','cpg'].some(ext=>f.name.toLowerCase()===base+'.'+ext))||
      new Set(extras.map(f=>f.name.toLowerCase())).size!==extras.length)
      throw Error('Choose only sidecars matching the Shapefile name.');
    const prj=extras.find(f=>/\.prj$/i.test(f.name));
    if(prj?.size>65536)throw Error('Choose a .prj file up to 64 KiB.');
    result={...shp(await file.arrayBuffer()),epsg:prj?parseCRS(await prj.text()):null};
  }else{
    if(files.length>1)throw Error('Choose a single GeoJSON file.');
    result=geojson(await file.text());
  }
  return {name,...result};
}
