// Desktop study endpoint vs WebAssembly, plus independent reference checks.
import fs from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mapLayout,gwt} from '../../apps/shared/geometry-layout.ts';
const root=process.argv[2];
const path='assets/demo/ChicagoCCA.geojson';
const geo=fs.readFileSync(path);
const wasm=fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify(cmd));
  const offset=w.prepare_command(header.length+body.length);
  assert(offset);
  new Uint8Array(w.memory.buffer).set(Buffer.concat([header,body]),offset);
  const reply=w.dispatch(header.length);
  const value=JSON.parse(Buffer.from(w.memory.buffer,reply,w.reply_len()));
  assert(!value.error,value.error);
  return value;
}
const open=(blob,name)=>send({op:'open',name,format:'geojson',sizes:[blob.length,0,0,0]},blob);
const geometry=method=>({model:'geometry',method,options:{epsg:32616}});
const native=(file,methods)=>{
  const recipe=join(root,'geometry-recipe.json');
  fs.writeFileSync(recipe,JSON.stringify(Object.fromEntries(methods.map(k=>[k,geometry(k)]))));
  return JSON.parse(execFileSync('target/release/examples/study',[file,recipe],{maxBuffer:32*1024*1024}));
};
const areas=native(path,['mean','centroid']);
let {epoch,scene:{keys}}=open(geo,'ChicagoCCA');
assert.equal(keys.length,77);
const study=method=>send({op:'study',epoch,spec:geometry(method)}).result;
let checks=0;
function same(a,b,epsilon=1e-6){
  if(typeof a==='number'&&typeof b==='number'){
    assert(Math.abs(a-b)<epsilon,a+' vs '+b);checks++;
  }else if(typeof a==='object'&&a!==null){
    assert.deepEqual(Object.keys(a),Object.keys(b));
    for(const k in a) same(a[k],b[k],epsilon);
  }else assert.deepEqual(a,b);
}
for(const k of Object.keys(areas)){
  const web=study(k);
  same(web,areas[k]);
  assert.equal(mapLayout(web).areas.length,77);
}
const mapped=method=>send({op:'study',epoch,spec:{model:'geometry',method,options:{
  epsg:32616,mapOverlay:true
}}}).result;
const meanMap=mapped('mean');
same(meanMap.points,areas.mean.points);
same(meanMap.outlines,areas.mean.outlines);
const slots=[0,5,32];
send({op:'recover',epoch,slots});
const edit=(method,name)=>send({op:'applydata',epoch,edit:{name,shape:{kind:'derived',method,epsg:32616}}});
const overlay=send({op:'study',epoch,spec:{model:'geometry',method:'tree',options:{
  epsg:32616,center:'mean',trace:true,mapOverlay:true
}}}).result;
same(overlay.points,areas.mean.points);
same(overlay.mapPoints,meanMap.mapPoints);
assert.equal(overlay.outlines,undefined);
const pins=edit('mean','ChicagoCCA Mean Centers');
epoch=pins.epoch;
assert.deepEqual(pins.scene.keys,keys);
const selected=()=>Array.from(new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len()));
assert.deepEqual(selected(),slots);
const fields=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
same(overlay.mapPoints,fields.geometry.map(f=>f.coordinates),1e-8);
const pointFile=join(root,'geometry-points.geojson');
const input=JSON.parse(geo);
input.features.forEach((f,i)=>{f.geometry=fields.geometry[i];});
fs.writeFileSync(pointFile,JSON.stringify(input));
const centers=native(pointFile,['tree','thiessen']);
const tree=study('tree'),cells=study('thiessen');
same(centers.tree,tree);
same(centers.thiessen,cells);
assert.equal(tree.edges.length,76);
assert.equal(cells.rings.length,77);
assert.equal(cells.duplicates.filter(x=>x!==null).length,0);
const id=tree.identifiers[0][0];
const rows=gwt(tree,'ChicagoCCA Mean Centers',id).trim().split('\n');
assert.equal(rows.length,153);
assert.equal(rows[0],'0 77 "ChicagoCCA Mean Centers" '+id);
for(let i=1;i<rows.length;i+=2){
  const [u,v,d]=rows[i].split(' ');
  assert.equal(rows[i+1],[v,u,d].join(' '));
}
assert.throws(()=>gwt(tree,'test','missing'));
assert.throws(()=>gwt({...tree,edges:tree.edges.slice(1)},'test',id));
assert.equal(mapLayout(cells).cells.length,77);
const cellMap=mapped('thiessen');
same(cellMap.rings,cells.rings);
same(cellMap.mapPoints,fields.geometry.map(f=>f.coordinates),1e-8);
const tiles=edit('thiessen','Thiessen');
epoch=tiles.epoch;
const savedCells=send({op:'study',epoch,spec:{model:'data',geometry:true}}).result;
same(cellMap.mapRings,savedCells.geometry.map(f=>f.type==='MultiPolygon'?f.coordinates[0][0]:f.coordinates[0]),1e-8);
assert.deepEqual(tiles.scene.keys,keys);
assert.deepEqual(selected(),slots);
const values={keys,mean:areas.mean.points,centroid:areas.centroid.points,sites:tree.points,
  edges:tree.edges,rings:cells.rings};
fs.writeFileSync(join(root,'geometry18-values.json'),JSON.stringify(values));
const ref=JSON.parse(execFileSync('python3',['-B','tests/reference/geometry.py',root]));
const report={passed:true,source:'https://lanselin.github.io/introbook_vol1/points2polygons.html',
  sha256:createHash('sha256').update(geo).digest('hex'),epsg:32616,areas:keys.length,sites:tree.points.length,
  edges:tree.edges.length,cells:cells.rings.length,gwt:{id,links:rows.length-1},
  linked:slots.map(i=>keys[i]),numericComparisons:checks,tolerance:1e-6,reference:ref};
fs.writeFileSync(join(root,'geometry18.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 77 mean centers + 77 centroids, 76 MST edges, 77 Voronoi cells, 152 GWT links',ref);
