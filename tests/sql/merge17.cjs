// Vol. 1 §2.4.3, Fig. 2.23. The current GeoDa sample distributes the
// already merged profiles. Split at the community boundaries and reverse
// the CSV to make a mistaken order join observable.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {web} = require('./tools14.cjs');
const out = process.argv[2];
const sample = JSON.parse(fs.readFileSync('assets/demo/ChicagoCCA.geojson')).features;

async function exercise(createEngine, createTools, payload) {
  const {ipc,csv} = JSON.parse(new TextDecoder().decode(payload));
  const db = await createEngine();
  try {
    await db.register('geoda',new Uint8Array(ipc));
    const tools=createTools(db);
    await db.query('CREATE OR REPLACE TABLE geoda AS SELECT __geoda_id,area_num_1,community,geometry FROM geoda');
    const load = async (s,name='profiles.csv') =>
      db.importFile('overlay',[{name,bytes:new TextEncoder().encode(s)}]);
    await load(csv);
    const fields=['GEOID','TOT_POP','MEDINC','GEOG'].map(column=>({column,field:column}));
    const request = {op:'merge',mode:'key',table:'overlay',currentKey:'area_num_1',importKey:'GEOID',fields};
    const run = params=>tools({...request,...params});
    const negative=[];
    async function reject(label,params,re) {
      try {await run(params);}
      catch(e) {
        if (!re.test(e.message)) throw e;
        negative.push(label); return;
      }
      throw Error('Accepted '+label);
    }
    const keyed=await run(), order=await run({mode:'order'});
    await reject('wrong mode',{mode:'auto'},/Choose key/);
    await reject('no fields',{fields:[]},/Include/);
    await reject('repeated variable',{fields:[...fields,fields[0]]},/each import/);
    await reject('reserved name',{fields:[{column:'GEOID',field:'__geoda_id'}]},/conflicting/);
    await reject('conflicting field',{fields:[{column:'GEOID',field:'COMMUNITY'}]},/conflicting/);
    await reject('invalid table',{table:'overlay; DROP TABLE geoda'},/import table/);
    await reject('invalid key',{currentKey:'x"; DROP TABLE geoda'},/Choose/);
    await reject('no matches',{currentKey:'community'},/No matching/);
    const lines=csv.trimEnd().split('\n');
    await load(lines.slice(0,-1).join('\n'));
    const partial=await run();
    await reject('too short',{mode:'order'},/at least/);
    await load(lines.concat(lines[1]).join('\n'));
    await reject('duplicate import key',{},/Duplicate/);
    await load(lines.concat(',1,2,unknown').join('\n'));
    await reject('missing import key',{},/missing/);
    await load(lines.concat('2.5,1,2,unknown').join('\n'));
    await reject('fractional key',{},/invalid integer/);
    await db.query("UPDATE geoda SET area_num_1=3 WHERE area_num_1=4");
    await reject('duplicate current key',{},/Duplicate keys in geoda/);
    await db.query("CREATE OR REPLACE TABLE geoda AS SELECT 'a' AS __geoda_id,'01' AS code UNION ALL SELECT 'b','02'");
    await load('code\tscore\n02\t12\n01\t98\n','codes.tsv');
    const text=await run({currentKey:'code',importKey:'code',fields:[{column:'score',field:'added'}]});
    return {keyed,order,partial,text,negative};
  } finally {await db.close();}
}

(async()=>{
  const {mergePreview}=await import('../../apps/shared/Merge17.mjs');
  const csv='GEOID,TOT_POP,MEDINC,GEOG\n'+sample.slice().reverse().map(({properties:p})=>
    [p.GEOID,p.TOT_POP,p.MEDINC,'"'+p.GEOG.replaceAll('"','""')+'"'].join(',')).join('\n');
  const ipc=Array.from(fs.readFileSync(path.join(out,'ChicagoCCA.arrow')));
  const input=Buffer.from(JSON.stringify({ipc,csv}));
  const native=await exercise(require('../../apps/sql/native.cjs').createEngine,
      require('../../apps/shared/data-tools.cjs').createTools,input);
  const wasm=await web(exercise,input);
  assert.deepEqual(native,wasm);
  const {keyed,order,partial,text,negative}=native;
  const sourceKeys=sample.map(f=>String(f.id));
  const imported=sample.slice().reverse().map(f=>f.properties);
  assert.equal(sourceKeys.length,77);
  assert.equal(keyed.matched,77);
  assert.equal(keyed.unused,0);
  assert.equal(partial.matched,76);
  assert.equal(partial.unmatched,1);
  assert.equal(negative.length,13);
  assert.deepEqual(text.fields[0].values,[98,12]);
  for(const [result,expected] of [[keyed,sample.map(f=>f.properties)],[order,imported],
    [partial,[null,...sample.slice(1).map(f=>f.properties)]]]) {
    const preview=mergePreview({...result,sourceKeys},77);
    assert.equal(preview.linked,77);
    assert.equal(preview.apply.fields.length,4);
    result.keys.forEach((k,i)=>{
      const slot=sourceKeys.indexOf(k);
      assert.deepEqual(preview.links[i],[slot]);
      for(const {field,values} of result.fields)
        assert.equal(values[i],expected[slot]?.[field]??null,field+' '+k);
    });
  }
  const output={passed:true,fixture:'ChicagoCCA',split:true,keyed,partial:partial.matched,
    textKeys:text.fields[0].values,orderMatches:order.matched,negative,nativeWasmEqual:true};
  fs.writeFileSync(path.join(out,'merge17.json'),JSON.stringify(output,null,2)+'\n');
  console.log('PASS Table > Merge, 77 Chicago areas × 4 fields, reordered CSV, partial, TSV and 13 negative controls');
})().catch(e=>{console.error(e);process.exitCode=1;});
