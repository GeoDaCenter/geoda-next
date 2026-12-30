// A dedicated, short-lived renderer worker. No Node or filesystem APIs,
// no server-side proxy. The user supplies the endpoint, never a catalog URL.
'use strict';
const sourceLimits={geojson:64*1024*1024,features:64*1024*1024,catalog:4*1024*1024};
export interface SourceRequest {
  address: string;
  action: keyof typeof sourceLimits;
  version?: string;
  layer?: string;
}
export function sourceEndpoint({address,action,version,layer}: SourceRequest){
  if(!Object.hasOwn(sourceLimits,action))throw Error('Choose GeoJSON or WFS.');
  if(typeof address!=='string'||address.length>4096||!/^https:\/\//i.test(address)||
      /[\x00-\x20\\]/.test(address))throw Error('Enter a public HTTPS URL.');
  let url: URL;
  try{url=new URL(address);}catch{throw Error('Enter a valid public HTTPS URL.');}
  const {hostname}=url;
  if(url.protocol!=='https:'||url.port||!hostname.includes('.')||
     hostname.split('.').some(label=>!/^[a-z0-9-]{1,63}$/.test(label))||
     /\.(?:\d+|local|localhost|internal|lan|home|localdomain|arpa|corp|onion)$/i.test(hostname)||
     /(?:^|\.)(?:nip\.io|sslip\.io|localtest\.me|lvh\.me)$/i.test(hostname))
    throw Error('Use a public HTTPS hostname on the default port.');
  if(url.username||url.password||url.hash)throw Error('Remove credentials and fragments from this URL.');
  for(const key of Array.from(url.searchParams.keys())){
    if(/^(?:token|access_token|password|passwd|api[_-]?key|key|authorization|signature|x-amz-signature)$/i.test(key))
      throw Error('Choose a public URL without authentication parameters.');
    if(action!=='geojson'&&/^(?:service|version|request|typenames?|outputformat|srsname|count|startindex|maxfeatures)$/i.test(key))
      url.searchParams.delete(key);
  }
  if(action!=='geojson'){
    if(!version||!['2.0.0','1.1.0','1.0.0'].includes(version))throw Error('Unsupported WFS version.');
    url.searchParams.set('service','WFS');
    url.searchParams.set('version',version);
    url.searchParams.set('request',action==='catalog'?'GetCapabilities':'GetFeature');
    if(action==='features'){
      if(typeof layer!=='string'||!layer||layer.length>512||/[\s,\x00-\x1f]/.test(layer))
        throw Error('Select one WFS feature type.');
      url.searchParams.set(version==='2.0.0'?'typeNames':'typeName',layer);
      url.searchParams.set('outputFormat','application/json');
      url.searchParams.set('srsName','EPSG:4326');
    }
  }
  return url.href;
}

export async function readSourceBytes(response: Response,limit: number){
  const size=Number(response.headers.get('Content-Length'));
  const message='Response exceeds '+(limit/1024/1024)+' MiB.';
  if(!response.body)throw Error('Empty response.');
  if(size>limit){
    await response.body.cancel();
    throw Error(message);
  }
  const reader=response.body.getReader(),chunks=[];
  let n=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      n+=value.byteLength;
      if(n>limit){
        await reader.cancel();
        throw Error(message);
      }
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const bytes=new Uint8Array(n);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  return bytes;
}

export function parseSourcePayload(bytes: Uint8Array<ArrayBuffer>,action: SourceRequest['action']){
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch{throw Error('Expected UTF-8 GeoJSON or WFS capabilities.');}
  if(action==='catalog'){
    if(/<!\s*(?:doctype|entity)|<\?xml-stylesheet/i.test(text))
      throw Error('WFS capabilities must not include DTDs, entities or stylesheets.');
    return {catalog:text};
  }
  let data;
  try{data=JSON.parse(text);}
  catch{throw Error('Expected GeoJSON. Check that this WFS endpoint supports application/json.');}
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.length)
    throw Error('Expected a nonempty GeoJSON FeatureCollection.');
  const rows=data.features.length;
  if([data.numberMatched,data.totalFeatures].some(n=>Number(n)>rows)||
      (Array.isArray(data.links)&&data.links.some((link: {rel?: string})=>link?.rel==='next')))
    throw Error('The source returned a partial result. Filter the request or export a complete file.');
  const kinds=new Set<string>();
  let numeric=false;
  for(const feat of data.features){
    const type=feat?.geometry?.type;
    if(feat?.type!=='Feature'||!['Point','Polygon','MultiPolygon'].includes(type))
      throw Error('Choose point or polygon features with complete geometry.');
    kinds.add(type);
    if(!numeric)numeric=Object.values(feat.properties||{}).some(Number.isFinite);
  }
  if(bytes[0]===239&&bytes[1]===187&&bytes[2]===191)bytes=bytes.subarray(3);
  return {bytes,rows,numeric,geometry:Array.from(kinds),fields:Object.keys(data.features[0].properties||{}).slice(0,6)};
}

type Transport = (url: string, options: RequestInit & {targetAddressSpace: 'public'}) => Promise<Response>;
export async function requestSource(spec: SourceRequest,transport: Transport=fetch){
  const url=sourceEndpoint(spec);
  const limit=sourceLimits[spec.action];
  let response;
  try{
    response=await transport(url,{mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',
      referrerPolicy:'no-referrer',targetAddressSpace:'public'});
  }catch{
    throw Error('Cannot read this HTTPS endpoint. Check the network, CORS and redirects, or open a local file.');
  }
  if(response.redirected||response.type==='opaque'||!response.ok)
    throw Error('Unable to read the public endpoint (HTTP '+response.status+').');
  return parseSourcePayload(await readSourceBytes(response,limit),spec.action);
}
