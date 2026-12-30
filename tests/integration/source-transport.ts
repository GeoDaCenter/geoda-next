// Test host only, never installed as an application asset. Exercise the
// actual production worker with fetch replaced by an offline fixture.
'use strict';
declare const self: DedicatedWorkerGlobalScope & {fixture?: string};
self.fetch=async url=>{
  const endpoint=new URL(url instanceof Request ? url.url : url);
  if(endpoint.hostname!=='textbook.example')throw Error('Unexpected URL');
  const action=endpoint.searchParams.get('request');
  if(action==='GetCapabilities')return new Response(`
    <wfs:WFS_Capabilities xmlns:wfs="http://www.opengis.net/wfs/2.0">
      <wfs:FeatureTypeList>
        <wfs:FeatureType><wfs:Name>geo:points</wfs:Name><wfs:Title>Points</wfs:Title></wfs:FeatureType>
        <wfs:FeatureType><wfs:Name>geo:cca</wfs:Name><wfs:Title>Chicago communities</wfs:Title></wfs:FeatureType>
      </wfs:FeatureTypeList>
    </wfs:WFS_Capabilities>`);
  if((!action&&endpoint.pathname!=='/prim.geojson')||
     (action&&(action!=='GetFeature'||endpoint.searchParams.get('typeNames')!=='geo:cca'||
       endpoint.searchParams.get('outputFormat')!=='application/json'||endpoint.searchParams.get('srsName')!=='EPSG:4326')))
    throw Error('Unexpected query');
  return new Response(self.fixture);
};
importScripts('./source-request-worker.js');
const receive=self.onmessage;
if (!receive) throw Error('Source worker did not register a message handler.');
self.onmessage=event=>{
  if(event.data.fixture)self.fixture=event.data.fixture;
  else receive.call(self,event);
};
