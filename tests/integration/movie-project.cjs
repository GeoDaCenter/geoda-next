// A portable §5.5 exercise. Save an ordinary paused movie and a linked
// selection, then reconstruct it using the public project reader.
const assert=require('node:assert/strict');
const fs=require('node:fs'),{join}=require('node:path');
const {localAnalysis}=require('./local-analysis.cjs');
const {project}=require('../../apps/desktop/project.mts');
const {viewState}=require('../../apps/shared/view-state.ts');
const {cutoffFrame}=require('../../apps/shared/statistical-maps.ts');

async function create(out){
  fs.mkdirSync(out,{recursive:true});
  const work=fs.mkdtempSync(join(out,'ceara-'));
  const api=localAnalysis(work,'Ceara',{fixture:'d22fafa06bcae23a08272cb20a2d5a06d75f6b86b54b05f78323757205a2ec6c'});
  const fields=['sanitation','infra'];
  const spec={model:'statmap',method:'movie',x:fields,options:{descending:false}};
  const data=api.run(spec);
  const frame=cutoffFrame(data,.536,false);
  assert.equal(frame,21);
  assert.equal(data.order[frame-1],13);
  const keys=api.rows.filter(r=>r.sanitation.toFixed(6)<=.536).map(r=>String(r.code7));
  assert.equal(keys.length,21);
  api.send({op:'rows',base:api.rev,mode:'replace',keys});
  const view=viewState('movie',fields,{frame},{x:14,y:98,width:845,height:705});
  view.outlets={second:{x:870,y:98,width:535,height:705}};
  const source=join(work,'source.gdan'),target=join(out,'Ceara-Map-Movie.gda'),reopen=join(work,'opened.gdan');
  fs.writeFileSync(source,api.send({op:'save'}).text);
  await project({source,target,save:true,views:[view]});
  const decoded=await project({source:target,target:reopen});
  assert.deepEqual(decoded,[view]);
  api.open(fs.readFileSync(reopen),'project');
  assert.deepEqual(api.run({model:'workspace'}).selectedKeys.sort(),keys.sort());
  assert.deepEqual(api.run(spec).order,data.order);
  console.log(target,frame,'selected');
}
create(process.argv[2]||'runs/movie-project');
