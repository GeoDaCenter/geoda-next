import assert from 'node:assert/strict';
import test from 'node:test';
import {exportAveragesPanel} from '../../apps/shared/export-panel.ts';
const data={keys:['normal','=extra','ignored'],columns:{x:[2,4,7],y:[3,5,null],z:[8,10,15]}};
const config={data,fields:['x','y','z'],labels:['2000','2010','2020'],first:2,last:0,group:'all',
  variable:'TIME',selected:[1],results:true,
  report:{n:4,fittedCells:[9,3],coefficients:[{term:'CONSTANT',estimate:9},{term:'TIME',estimate:-6}]}};

test('reversed period labels keep original order and use the actual first period as baseline',async()=>{
  const panel=exportAveragesPanel(config);
  assert.deepEqual(panel.columns,['STID','KEY','PERIOD','Y_TIME','TIME','OLS_PREDIC','OLS_RESIDU']);
  assert.deepEqual(panel.preview,[
    [1,'normal','2000',2,1,3,-1],[2,'=extra','2000',4,1,3,1],
    [3,'normal','2020',8,0,9,-1],[4,'=extra','2020',10,0,9,1]]);
  assert.match(await panel.file('tsv').text(),/"'=extra"\t"2000"/);
  assert.throws(()=>exportAveragesPanel({...config,report:{...config.report,n:6}}),/sample has changed/);
});

test('a within-group time comparison omits unrelated observations and all missing periods',()=>{
  const panel=exportAveragesPanel({...config,group:'selected',results:false,report:{...config.report,n:2}});
  assert.deepEqual(panel.columns,['STID','KEY','PERIOD','Y_TIME','TIME']);
  assert.deepEqual(panel.preview,[[1,'=extra','2000',4,1],[2,'=extra','2020',10,0]]);
});

test('panel export distinguishes complete database batches from encoded files',async()=>{
  const panel=exportAveragesPanel(config);
  const {batch}=await panel.encode('postgis',async ({columns,rows})=>({batch:{columns,rows}}));
  assert(batch);
  assert.deepEqual(batch.rows,panel.preview);
  await assert.rejects(panel.encode('postgis',async()=>({batch:{rows:[]}})),/Incomplete database/);
  const bytes=Uint8Array.from([0,1,2,3]);
  const file=await panel.encode('arrow',async()=>({bytes:bytes.subarray(1,3),extension:'arrow'}));
  assert(file.bytes);
  assert.deepEqual([...file.bytes],[1,2]);
  assert.equal(file.extension,'arrow');
  await assert.rejects(panel.encode('arrow',async()=>({batch})),/Invalid space-time/);
});
