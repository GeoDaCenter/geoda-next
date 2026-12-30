// Offline contract tests. No network connections are made. Feed real files
// into the production stream reader and verify WFS request construction.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {requestSource,readSourceBytes,sourceEndpoint}=require('../../apps/shared/source-request.ts');
const out=process.argv[2];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const website='https://textbook.example';
const direct={action:'geojson',address:website+'/prim.geojson'};
const service={action:'features',address:website+'/wfs?REQUEST=GetCapabilities&version=1.0.0&outputformat=text/xml&count=2',
  version:'2.0.0',layer:'geo:cca'};
const fetchPolicy={mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',
  referrerPolicy:'no-referrer',targetAddressSpace:'public'};
async function main(){
  const checks=[],samples={};
  for(const [name,spec] of [['Prim49',direct],['ChicagoCCA',service]]){
    const raw=fs.readFileSync('assets/demo/'+name+'.geojson');
    const run=await requestSource(spec,async(url,opts)=>{
      assert.deepEqual(opts,fetchPolicy);
      const u=new URL(url);
      assert.equal(u.origin,website);
      checks.push([name,u.pathname,Object.fromEntries(u.searchParams)]);
      const stream=new ReadableStream({start(controller){
        for(let i=0;i<raw.length;i+=4093)controller.enqueue(raw.subarray(i,i+4093));
        controller.close();
      }});
      return new Response(stream);
    });
    assert.deepEqual(Buffer.from(run.bytes),raw);
    const parsed=JSON.parse(raw),source=parsed.features;
    assert.equal(run.rows,source.length);
    samples[name]={sha256:sha(run.bytes),rows:run.rows,geometry:run.geometry,ids:source.map(f=>String(f.id))};
  }
  assert.deepEqual(checks[1][2],{service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:'geo:cca',
    outputFormat:'application/json',srsName:'EPSG:4326'});
  const versions={};
  for(const version of ['2.0.0','1.1.0','1.0.0']){
    const result=new URL(sourceEndpoint({...service,version}));
    versions[version]=Object.fromEntries(result.searchParams);
    assert.equal(result.searchParams.get(version==='2.0.0'?'typeNames':'typeName'),'geo:cca');
  }
  const catalog=new URL(sourceEndpoint({...service,action:'catalog'}));
  assert.deepEqual(Object.fromEntries(catalog.searchParams),{service:'WFS',version:'2.0.0',request:'GetCapabilities'});
  const invalid=['http://textbook.example','file:///tmp/points','data:text/plain,not-json','javascript:void(0)',
    'https://localhost','https://127.0.0.1:8443','https://localhost.localdomain','https://intranet',
    'https://[::1]','https://sub.local','https://192.168.1.1','https://10.0.0.8','https://127.1',
    'https://2130706433','https://127.0.0.1.nip.io','https://127-0-0-1.sslip.io',
    'https://sub.domain.internal','https://a:b@textbook.example',website+':8443',website+'?token=hidden',
    website+'?API_KEY=hidden',website+'#fragment',website+'\n/file'];
  let sent=0;
  for(const spec of [...invalid.map(address=>({...direct,address})),{...service,action:'write'},
      {...service,layer:'a,other'},{...service,version:'3.0'}]){
    await assert.rejects(requestSource(spec,()=>{sent++;throw Error('Unexpected transport');}));
  }
  assert.equal(sent,0);
  const fail=async(response,reason,spec=direct)=>assert.rejects(requestSource(spec,async()=>response),reason);
  const first=JSON.parse(fs.readFileSync('assets/demo/Prim49.geojson'));
  const body=obj=>new Response(JSON.stringify(obj));
  const bad=[
    [body({...first,numberMatched:10}),/partial/],
    [body({...first,links:[{rel:'next',href:website}]}),/partial/],
    [body({...first,features:[]}),/nonempty/],
    [new Response('<html/>'),/GeoJSON/],
    [new Response(new Uint8Array([255])),/UTF-8/],
    [body({...first,features:[{type:'Feature',geometry:null}]}),/geometry/],
    [new Response('missing',{status:404}),/404/],
    [new Response('file',{headers:{'Content-Length':64*1024*1024+1}}),/64 MiB/],
    [new Response('<!DOCTYPE x><WFS_Capabilities/>'),/DTDs/,{...service,action:'catalog'}],
    [{redirected:true,status:302},/302/],[{type:'opaque',status:0},/HTTP/],
  ];
  for(const entry of bad)await fail(...entry);
  await assert.rejects(readSourceBytes(new Response('123456'),5),/exceeds/);
  await assert.rejects(requestSource(direct,async()=>{throw Error('private details');}),/CORS/);
  const report={passed:true,transport:'offline fixture',samples,checks,versions,
    catalog:Object.fromEntries(catalog.searchParams),fetchPolicy,blocked:invalid.length+3,unsafeRequests:sent,
    badResponses:bad.length+2};
  assert(out,'Supply output directory');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'source53.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS offline worker',report.blocked,report.badResponses,Object.keys(samples));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
