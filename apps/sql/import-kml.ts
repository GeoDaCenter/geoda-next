// Convert local KML to the shared Rust GeoJSON input. No GDAL/network
// resolution of icons, DTDs, NetworkLinks or schema URLs.
import {SaxesParser} from 'saxes';
import {featureKey} from '../shared/export-gml.ts';
import type {StudyGeometry} from '../shared/types.ts';

type Element = {
  key: string; children: Element[]; text: string; title?: string;
  id: string|undefined; name: string|undefined; type: string|undefined; url: string|undefined;
};
type Properties = Record<string,string|number|null>;
type Feature = {type:'Feature';id:string|undefined;properties:Properties;geometry:StudyGeometry};
type Options = {list?:boolean; layer?:string|null|undefined; choose?:boolean};
type Layer = {name:string;geometry:string;rows:number;crs:string};

const children=(node: Element,key: string)=>node.children.filter(n=>n.key===key);
function one(node: Element,key: string){
  const found=children(node,key);
  if(found.length!==1)throw Error('Expected one KML '+key+'.');
  return found[0]!;
}
const number=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/;
function positions(node: Element){
  return one(node,'coordinates').text.trim().split(/\s+/).map(p=>{
    const xyz=p.split(',');
    if(xyz.length<2||xyz.length>3||xyz.some(v=>!number.test(v)||!Number.isFinite(+v))||
       Math.abs(+xyz[0]!)>180||Math.abs(+xyz[1]!)>90)throw Error('Invalid KML longitude or latitude.');
    return [+xyz[0]!,+xyz[1]!];
  });
}
function ring(boundary: Element){
  const points=positions(one(boundary,'LinearRing'));
  if(points.length<4||points[0]!.some((x,i)=>x!==points.at(-1)![i]))throw Error('Expected a closed KML ring.');
  return points;
}
function shape(node: Element): StudyGeometry{
  const parts=node.children.filter(c=>['Point','Polygon','MultiGeometry'].includes(c.key));
  if(parts.length!==1)throw Error('Choose one point or polygon geometry per Placemark.');
  const p=parts[0]!;
  if(p.key==='Point'){
    const coords=positions(p);
    if(coords.length!==1)throw Error('Expected a single KML point.');
    return {type:'Point',coordinates:coords[0]!};
  }
  const polygons=p.key==='Polygon'?[p]:children(p,'Polygon');
  if(!polygons.length||p.key==='MultiGeometry'&&p.children.length!==polygons.length)
    throw Error('Only polygon parts are supported in KML MultiGeometry.');
  const coords=polygons.map(part=>[ring(one(part,'outerBoundaryIs')),...children(part,'innerBoundaryIs').map(ring)]);
  return p.key==='Polygon'?{type:'Polygon',coordinates:coords[0]!}:{type:'MultiPolygon',coordinates:coords};
}
function convert(value: string,type: string|undefined){
  if(!type||type==='string')return value;
  const v=value.trim();
  if(!v)return null;
  if(type==='bool'&&/^(1|0|true|false)$/.test(v))return Number(v==='1'||v==='true');
  if(!/^(?:u?int|u?short|double|float)$/.test(type))return value;
  if(!number.test(v)||!Number.isFinite(+v)||(/int|short/.test(type)&&!Number.isSafeInteger(+v))||
    (type[0]==='u'&&+v<0))throw Error('Invalid KML numeric field.');
  return +v;
}
function kml(bytes: Uint8Array,{list=false,layer,choose=false}: Options={}){
  if(bytes.length>64*1024*1024)throw Error('Choose a KML file up to 64 MiB.');
  const parser=new SaxesParser({xmlns:true}),stack: Element[]=[];
  const schemas=new Map<string,Map<string|undefined,string|undefined>>();
  const typed: {properties:Properties;key:string;schema:string;value:string}[]=[];
  // Associate each Placemark with its nearest container, including
  // features directly under Document beside named or nested folders.
  const groups=new Map<Element,Feature[]>();
  function reject(): never{throw Error('Choose standalone UTF-8 KML with point or polygon Placemarks.');}
  parser.on('doctype',reject);
  parser.on('processinginstruction',reject);
  parser.on('xmldecl',d=>{if(d.encoding&&!/^utf-?8$/i.test(d.encoding))reject()});
  parser.on('opentag',tag=>{
    const key=tag.local;
    if(stack.length>=128||(!stack.length&&key!=='kml')||
       ['NetworkLink','LineString','Model','Track','MultiTrack','GroundOverlay','include'].includes(key))reject();
    const node: Element={key,children:[],text:'',id:tag.attributes.id?.value,name:tag.attributes.name?.value,
      type:tag.attributes.type?.value,url:tag.attributes.schemaUrl?.value};
    if(stack.length&& !['Document','Folder','kml'].includes(stack.at(-1)!.key))stack.at(-1)!.children.push(node);
    stack.push(node);
  });
  const text=(s:string)=>{if(stack.length)stack.at(-1)!.text+=s};
  parser.on('text',text);
  parser.on('cdata',text);
  parser.on('closetag',()=>{
    const node=stack.pop()!;
    if(node.key==='name'&&['Folder','Document'].includes(stack.at(-1)?.key??''))
      stack.at(-1)!.title=node.text.trim().slice(0,256);
    if(node.key==='Schema'){
      if(!node.id||schemas.has('#'+node.id))reject();
      schemas.set('#'+node.id,new Map(children(node,'SimpleField').map(f=>[f.name,f.type])));
    }
    if(node.key!=='Placemark')return;
    const properties: Properties=Object.create(null);
    function set(key: string|undefined,value: Properties[string]): asserts key is string{
      if(!key||Object.hasOwn(properties,key))throw Error('Missing or duplicate KML field: '+key);
      properties[key]=value;
    }
    const own=children(node,'ExtendedData').some(d=>children(d,'SchemaData').some(s=>s.url==='#GeoDaNextFields'));
    const restored=own?featureKey(node.id):undefined;
    if(node.id&&restored===undefined)set('id',node.id);
    for(const field of node.children){
      if(field.key==='name'||field.key==='description')set(field.key==='name'?'Name':field.key,field.text);
      if(field.key==='TimeStamp')set('timestamp',one(field,'when').text);
      if(field.key==='TimeSpan')for(const f of field.children)if(['begin','end'].includes(f.key))set(f.key,f.text);
      if(field.key==='visibility')set('visibility',convert(field.text,'bool'));
      if(field.key==='ExtendedData')for(const data of field.children){
        if(data.key==='Data')set(data.name,one(data,'value').text);
        if(data.key==='SchemaData'){
          if(!data.url||!data.url.startsWith('#'))reject();
          for(const f of children(data,'SimpleData')){
            set(f.name,f.text);
            typed.push({properties,key:f.name,schema:data.url,value:f.text});
          }
        }
      }
    }
    const owner=stack.at(-1);
    if(!owner||!['Document','Folder','kml'].includes(owner.key))reject();
    if(!groups.has(owner)){
      if(groups.size>=512)throw Error('Choose a KML with at most 512 layers.');
      groups.set(owner,[]);
    }
    groups.get(owner)!.push({type:'Feature',id:restored??node.id,properties,geometry:shape(node)});
  });
  parser.write(new TextDecoder('utf-8',{fatal:true}).decode(bytes)).close();
  if(!groups.size)reject();
  for(const {properties,key,schema,value} of typed)properties[key]=convert(value,schemas.get(schema)?.get(key));
  const byName=new Map<string,Feature[]>(),layers: Layer[]=[];
  for(const [owner,features] of groups){
    const base=owner.title||'Layer '+(layers.length+1);
    let name=base,n=2;
    while(byName.has(name))name=base+' ('+(n++)+')';
    byName.set(name,features);
    const geometry=[...new Set(features.map(f=>f.geometry.type))].join(', ');
    layers.push({name,geometry,rows:features.length,crs:'EPSG:4326'});
  }
  if(list||choose&&layers.length>1)return {layers};
  if(layer===undefined&&layers.length>1)throw Error('Choose a KML layer.');
  const features=byName.get(layer??layers[0]!.name);
  if(!features)throw Error('The requested layer is unavailable. Choose a listed layer.');
  return {geojson:JSON.stringify({type:'FeatureCollection',features}),crs:'EPSG:4326'};
}
export {kml};
