// Exercises on the same projects as weights32. The map has a one-hop
// overlay. Only the Selection Tool's Expand command grows the selection.
const assert=require('node:assert/strict');
const {calculatorSpec}=require('../../apps/shared/rateCalculations.ts');

function create(study,name,id,kind,params){
  study.send({op:'weights22',edit:{action:'create',name,id,kind,params}});
}
function mexicoMatrices(study){
  const knn={method:'knn',k:6,metric:'km'};
  create(study,'oaxaca_k6','mun','distance',knn);
  create(study,'oaxaca_idk6','mun','advanced',{...knn,family:'inverse'});
  create(study,'oaxaca_region','mun','distance',{method:'block',block:'Region'});
}
const matrix=name=>({model:'weights22',options:{action:'inspect',name}});
const lag=(name,x='SERV_16',options={})=>calculatorSpec({op:'lag',name,x,...options});
function italy(study){
  const {rows,same,send,open,check}=study;
  const slots=rows.flatMap((row,i)=>rows.some((r,j)=>j!==i&&Math.hypot(r.XKM-row.XKM,r.YKM-row.YKM)<=73)?[]:[i]);
  const ids=slots.map(i=>rows[i].idd);
  assert.deepEqual(ids,[269,287]);
  const graph=check('Neighbors32Italy',{
    distance:matrix('italy_d73'),inverse:matrix('id_km'),lag:lag('italy_d73'),
    potential:lag('id_km'),standard:lag('id_km','SERV_16',{standard:true}),
    sum:lag('id_km','SERV_16',{diagonal:true}),
    window:lag('id_km','SERV_16',{diagonal:true,standard:true}),
  });
  assert.deepEqual(graph.lag.values.flatMap((v,i)=>v===null?[i]:[]),slots);
  for(const [i,a] of rows.entries()){
    const ordered=rows.map((b,j)=>({j,x:b.SERV_16,d:Math.hypot(a.XKM-b.XKM,a.YKM-b.YKM)}))
      .filter(v=>v.j!==i).sort((l,r)=>l.d-r.d||l.j-r.j).slice(0,6);
    const sum=ordered.reduce((total,r)=>total+r.x/r.d,0);
    const norm=ordered.reduce((total,r)=>total+1/r.d,0);
    same(graph.sum.values[i],a.SERV_16+sum);
    same(graph.window.values[i],a.SERV_16+sum/norm);
  }
  const use=name=>send({op:'weights22',edit:{action:'activate',name}});
  const edit=value=>send({op:'layer',edit:{action:'neighbors',index:0,value}});
  const style={fill:[26,168,153],outline:[21,63,100]};
  const brush=slots=>send({op:'brush',brush:{owner:32,phase:'select',mode:'replace',slots,base:study.rev}});
  use('italy_d73');
  assert.deepEqual(edit(style).neighbors,[]);
  const first=brush(slots);
  assert.equal(first.selectedCount,2);
  assert.deepEqual(first.neighbors,[]);
  const changed=use('id_km');
  const near=[...new Set(slots.flatMap(i=>graph.inverse.matrix.neighbors[i]))].filter(i=>!slots.includes(i));
  assert.deepEqual(changed.neighbors,near);
  assert.equal(changed.selectedCount,2);
  assert.equal(first.rev,changed.rev);
  const saved=send({op:'save'}).text;
  assert.throws(()=>edit({...style,outline:[255,255,256]}));
  assert.equal(send({op:'save'}).text,saved);
  assert.equal(edit(null).neighbors,undefined);
  const loaded=open(Buffer.from(saved),'project');
  assert.deepEqual(loaded.scene.project.neighbors,style);
  assert.deepEqual(loaded.neighbors,near);
  const moved=brush([0,1,2]);
  assert.equal(moved.selectedCount,3);
  assert.equal(new Set(moved.neighbors).size,moved.neighbors.length);
  assert(moved.neighbors.every(j=>j>2));
  assert.deepEqual(brush([]).neighbors,[]);
  return {ids,linked:near.length,first:Object.fromEntries(['sum','window','potential','standard'].map(k=>[k,graph[k].values[0]]))};
}

function oaxaca(study){
  const {rows,same,check,send}=study;
  const rate=(op,name)=>calculatorSpec({op,name,x:'DIS20',y:'PTOT20',scale:1});
  const z=check('Neighbors32Oaxaca',{
    queen:rate('spatialrate','oaxaca_q'),region:rate('spatialeb','oaxaca_region'),
    knn:rate('spatialrate','oaxaca_k6'),binary:rate('spatialrate','oaxaca_idk6'),
    numerator:lag('oaxaca_idk6','DIS20'),denominator:lag('oaxaca_idk6','PTOT20'),
    weights:matrix('oaxaca_idk6'),
  });
  const first={};
  for(const key of ['queen','region','knn','binary','numerator','denominator'])first[key]=z[key].values[0];
  for(const [key,min,max] of [['queen',.0390,.1370],['region',.0167,.2389]]){
    const v=z[key].values;
    assert.equal(+Math.min(...v).toFixed(4),min);
    assert.equal(+Math.max(...v).toFixed(4),max);
  }
  assert.deepEqual(z.binary.values,z.knn.values);
  const ratio=z.numerator.values.map((events,i)=>events/z.denominator.values[i]);
  assert.notDeepEqual(z.binary.values,ratio);
  for(const [i,links] of z.weights.matrix.neighbors.entries()){
    const weighted=k=>links.reduce((v,j,p)=>v+z.weights.matrix.values[i][p]*rows[j][k],0);
    same(ratio[i],weighted('DIS20')/weighted('PTOT20'));
  }
  const style={fill:[0,103,168],outline:[8,62,85]};
  send({op:'layer',edit:{action:'neighbors',index:0,value:style}});
  const reply=send({op:'brush',brush:{owner:32,phase:'select',mode:'replace',slots:[0],base:study.rev}});
  assert.deepEqual(reply.neighbors,[176,177,217,263,297,361]);
  assert.equal(reply.selectedCount,1);
  return {first:{...first,ratio:ratio[0]},queenNeighbors:reply.neighbors.length};
}
async function renderer(){
  const {linkedViews}=await import('../../apps/web/linked-views.ts');
  for(const polygons of [[],[{}]]){
    const linked=linkedViews({rowCount:4,rows:new Float32Array(16),polygons},[{view:[2,0,1]}]);
    linked.update([1],[2,3]);
    assert.deepEqual([...linked.order.slice(0,4)],[0,0x40000002,0x40000003,0x80000001]);
    if(polygons.length)assert.deepEqual([...linked.order.slice(4)],[0,1,2,2]);
    assert.equal(linked.histograms[0].selected[0],1);
    linked.update([1,2]);
    assert.equal(linked.histograms[0].selected[0],2);
    assert.throws(()=>linked.update([2],[2]));
    assert.throws(()=>linked.update([2],[3,3]));
  }
}
module.exports={create,mexicoMatrices,italy,oaxaca,renderer};
