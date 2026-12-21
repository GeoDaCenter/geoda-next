// Vol I Figures 5.7–5.8. Read the DuckDB project back before deriving
// the two independent source maps and the co-location legend again.
const assert=require('node:assert/strict');
const fs=require('node:fs'),{join}=require('node:path');
const {localAnalysis}=require('./local-analysis.cjs');
const {project}=require('../../apps/desktop/project.cjs');
const {viewState,fitComparisonRow}=require('../../apps/shared/view-state.cjs');
const {coLegend}=require('../../apps/shared/colocation.cjs');

async function create(out){
  fs.mkdirSync(out,{recursive:true});
  const work=fs.mkdtempSync(join(out,'co-'));
  const api=localAnalysis(work,'Ceara',{fixture:'d22fafa06bcae23a08272cb20a2d5a06d75f6b86b54b05f78323757205a2ec6c'});
  const fields=['zika_d','mic_d'];
  const rect=i=>({x:8+i*484,y:106,width:476,height:675});
  const views=fields.map((field,i)=>viewState('mapView',[field],{style:'unique'},rect(i)));
  views.push(viewState('colocation',fields,{coOrder:['Others','0','1'],coColors:['#f0f0f0','#a6cee3','#1f78b4']},rect(2)));
  const keys=api.rows.filter(r=>r.zika_d===1&&r.mic_d===1).map(r=>String(r.code7));
  assert.equal(keys.length,17);
  api.send({op:'rows',base:api.rev,mode:'replace',keys});
  const source=join(work,'ceara.gdan'),target=join(out,'Ceara-Co-location.gda'),reopen=join(work,'opened.gdan');
  fs.writeFileSync(source,api.send({op:'save'}).text);
  await project({source,target,save:true,views});
  const decoded=await project({source:target,target:reopen});
  assert.deepEqual(decoded,views);
  const row=fitComparisonRow(decoded,{width:1200,height:820,top:88},680);
  assert.ok(row.every(({rect:r},i)=>r.x+r.width<=(row[i+1]?.rect.x??1200)));
  api.open(fs.readFileSync(reopen),'project');
  assert.deepEqual(api.run({model:'workspace'}).selectedKeys.sort(),keys.sort());
  const spec=(method,x,options)=>({model:'statmap',method,x,options});
  const [a,b,co]=decoded.map(v=>spec(v.kind,v.fields,v.options));
  const extra=['acu_mic_4q','zika_d'];
  const r=api.check('source-maps',{a,b,co,partial:spec('colocation',extra,{excludeCodes:[0]})});
  assert.deepEqual(r.a.legend.map(l=>l.count),[152,32]);
  assert.deepEqual(r.b.legend.map(l=>l.count),[130,54]);
  const {legend,order}=coLegend(r.co,decoded[2].options,true);
  assert.deepEqual(order.map(i=>legend[i].count),[52,115,17]);
  assert.deepEqual(r.partial.codes,api.rows.map(p=>p.acu_mic_4q==null?null:
    p.acu_mic_4q===1&&p.zika_d===1?1:-1));
  for(const excludeCodes of [[0,1],[2],[0,0]])assert.throws(()=>api.run(spec('colocation',fields,{excludeCodes})));
  console.log(target,api.metrics());
}
create(process.argv[2]||'runs/co-project');
