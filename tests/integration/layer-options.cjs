// I §3.6, Fig. 3.23. ID and rectangle reference read from the original
// textbook illustration with tests/reference/verify_map_figure.py. The table lookup
// and camera references below use the original GeoJSON geometries.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {localAnalysis}=require('./local-analysis.cjs');
const out=process.argv[2],raw=name=>fs.readFileSync('assets/demo/'+name+'.geojson');
const area='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const point='72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const {send,same,check,write,open}=localAnalysis(out,'ChicagoCCA',{fixture:area,revision:'GeoDa I §3.6 • Fig. 3.23'});
assert.equal(sha(raw('Carjackings')),point);
const areas=JSON.parse(raw('ChicagoCCA')).features,points=JSON.parse(raw('Carjackings')).features;
const ids=[7,8,22,24,28,31,32,33,34,35,36,58,59,60];
const members=points.filter(f=>ids.includes(+f.properties.Commu_Area));
assert.equal(members.length,297);
const linked=members.map(f=>String(f.id)).sort();
const radians=x=>x*Math.PI/180;
const project=([x,y])=>[radians(x),-Math.asinh(Math.tan(radians(y)))];
const projected=Buffer.from(JSON.stringify({
  type:'FeatureCollection',crs:{type:'name',properties:{name:'EPSG:3857'}},
  features:points.map(f=>{
    const [x,y]=project(f.geometry.coordinates);
    return {...f,geometry:{type:'Point',coordinates:[x*6378137,-y*6378137]}};
  })
}));
const vertices=records=>records.flatMap(({geometry:g})=>g.type==='Point'?[g.coordinates]:
  g.coordinates.flat(g.type==='Polygon'?1:2));
const bounds=xy=>[0,1].map(i=>{
  const v=xy.map(p=>p[i]);
  return [Math.min(...v),Math.max(...v)];
});
const rawBox=bounds(vertices(areas)),box=bounds(vertices(areas).map(project));
const norm=xy=>project(xy).map((v,i)=>(v-box[i][0])/(box[i][1]-box[i][0]));
function camera(records,selected){
  const [x,y]=bounds(vertices(records).map(norm));
  const z=Math.min(24,Math.max(1,(selected ? .9 : 1)/Math.max(x[1]-x[0],y[1]-y[0])));
  const center=([lo,hi])=>Math.max(.5/z,Math.min(1-.5/z,(lo+hi)/2));
  return [center(x),center(y),z];
}
const save=()=>JSON.parse(send({op:'save'}).text);
const edit=(action,index,value=null)=>send({op:'layer',edit:{action,index,value}});
send({op:'open',name:'Carjackings',format:'geojson',sizes:[projected.length,0,0,0],add:true},projected);
const {scene}=edit('activate',0);
assert.deepEqual(scene.project.layers.map(l=>l.epsg),[4326,3857]);
const rows=scene.overlays[1].rows;
assert.equal(rows.length,1412);
points.forEach((f,i)=>same(rows[i].slice(0,2),norm(f.geometry.coordinates),1e-7));
const size=[1176.5,1070.5];
function fromFigure(x,y){
  const xy=[(x-574.5)/size[0],(1234-y)/size[1]].map((t,i)=>rawBox[i][0]+t*(rawBox[i][1]-rawBox[i][0]));
  return norm(xy).map((v,i)=>v*size[i]);
}
const spec={view:0,size,a:fromFigure(1258.5,441.5),b:fromFigure(1584.5,753.5),click:false};
let negative=0;
function reject(fn,pattern){
  const before=send({op:'save'}).text;
  assert.throws(fn,pattern);
  assert.equal(send({op:'save'}).text,before);
  negative++;
}
reject(()=>edit('fitselection',0),/No matching/);
edit('visible',1,false);reject(()=>edit('fitlayer',1),/Show this layer/);edit('visible',1,true);
send({op:'begin',mode:'replace'});
for(const op of ['preview','finish']){
  const s=send({op,...spec});
  assert.equal(s.selectedCount,ids.length);
  assert.equal(s.bins.reduce((a,b)=>a+b),ids.length);
  const {flags}=send({op:'flags',keys:scene.keys,start:0,request:op==='preview'?1:2});
  assert.deepEqual(scene.keys.filter((_,i)=>flags[i]).map(Number).sort((a,b)=>a-b),ids);
}
const fixture=send({op:'save'}).text;
fs.writeFileSync(path.join(out,'Layers81.gdan'),fixture);
const cams={};
function zoom(name,index,selected,records){
  const actual=edit(selected?'fitselection':'fitlayer',index).project.camera;
  const expected=camera(records,selected);
  same(actual,expected,2e-6);cams[name]=actual;
}
zoom('areas',0,true,areas.filter(f=>ids.includes(+f.id)));
zoom('points',1,false,points);
zoom('full',0,false,areas);
const link={field:'Commu_Area',associated:'area_num_1',lines:true,color:'#335577'};
const s=edit('associate',1,link);
assert.equal(s.associationCounts[0].related,linked.length);
assert.equal(s.associationLength,linked.length*16);
zoom('related',1,true,members);
const style={fill:[230,120,15],outline:[38,70,88],visible:true,boundary:false,radius:7};
const apply=(i,radius)=>edit('appearance',i,{opacity:.55,style:{...style,radius}});
reject(()=>apply(0,1),/current map/);
edit('activate',1);reject(()=>apply(0,1),/point layer/);edit('activate',0);
for(const r of [0,33,1.5])reject(()=>apply(1,r),/point layer|Invalid layer style/);
apply(1,7);
const malformed=send({op:'save'}).text.replace('"radius":7','"radius":80');
reject(()=>open(Buffer.from(malformed),'project'),/point layer/);
const replay=Buffer.from(send({op:'save'}).text);
assert.deepEqual(open(replay,'project').scene.project.layers[1].appearance,style);
check('AreaRoundTrip81',{data:{model:'data'}});
edit('select_associated',1);
assert.deepEqual(save().layers[1].selected.sort(),linked);
check('PointRoundTrip81',{data:{model:'data'}});
write('layers81',{sha:sha(fixture),ids,linked,cams,style,negative,points:rows.length,vertices:vertices(areas).length});
