import assert from 'node:assert/strict';
import test from 'node:test';
import { quoted, tableQuery, spatialFiles, toolPreview, reviewIndices, reviewPage, trackPreview, readTablePreview } from '../../apps/shared/table-preview.ts';

test('table names and inserted identifiers stay quoted', () => {
  assert.equal(quoted('A"B'), '"A""B"');
  assert.equal(tableQuery('a";DROP TABLE geoda;--'), 'SELECT * FROM "a"";DROP TABLE geoda;--"');
});

test('preview readers stay bound to one proposal and cannot write or follow a replaced preview',()=>{
  const keys=Array.from({length:101},(_,i)=>'row'+i);
  const result=toolPreview({field:'v',sourceKeys:keys,keys,values:keys.map((_,i)=>i===100?null:i)},keys.length);
  const args={epoch:'8'};
  const stop=trackPreview(args.epoch,result);
  const first=readTablePreview(args);
  assert.equal(first.rows.length,100);
  assert.throws(()=>readTablePreview({...args,page:1}),/previewId/);
  assert.throws(()=>readTablePreview({...args,filter:'changed'}),/replacement/);
  const page={...args,page:1,previewId:first.previewId};
  assert.deepEqual(readTablePreview(page).rows,[{key:'row100',values:[null]}]);
  assert.throws(()=>readTablePreview({...page,page:2}),/Invalid/);
  assert.throws(()=>readTablePreview({...page,epoch:'9'}),/Stale/);
  const close=trackPreview(args.epoch,{...result,replacement:{before:keys.map((_,i)=>i)}});
  stop();
  assert.throws(()=>readTablePreview(page),/Stale/);
  const changed=readTablePreview({...args,search:'ROW1',filter:'cleared'});
  assert.equal(changed.totalMatches,1);
  assert.deepEqual(changed.rows,[{key:'row100',before:100,values:[null]}]);
  close();
  assert.throws(()=>readTablePreview(args),/closed/);
});

test('calculator previews use keyed slots, keep precision, and apply all rows', () => {
  const sourceKeys = Array.from({ length: 121 }, (_, i) => String(i).padStart(3, '0'));
  const keys = sourceKeys.slice().reverse();
  const values = keys.map((_, i) => (i === 0 ? Math.PI : i === 1 ? null : i));
  const preview = toolPreview({ field: 'ratio', keys, values, sourceKeys }, 121);
  assert.equal(preview.rows.length, 100);
  assert.deepEqual(preview.rows.slice(0, 2), [
    ['120', Math.PI],
    ['119', null],
  ]);
  assert.deepEqual(preview.links.slice(0, 2), [[120], [119]]);
  assert.deepEqual(preview.apply, { field: 'ratio', keys, values });
  assert.equal(preview.apply.values.length, 121);
  assert.equal(preview.apply.values, values);
});

test('preview navigation, filters and keyed writes cover every row without recalculating',()=>{
  const sourceKeys=Array.from({length:217},(_,i)=>String(i).padStart(3,'0'));
  const keys=sourceKeys.slice().reverse(),values=keys.map((k,i)=>i===199?null:i+.5);
  const result=toolPreview({field:'v',keys,sourceKeys,values},217);
  const initial=JSON.stringify(result.apply);
  const read=(filter='all',query='',page=0)=>reviewPage(result,reviewIndices(result,filter,query),page);
  const last=read('all','',2);
  assert.equal(last.rows.length,17);
  assert.deepEqual(last.rows[16],['000',216.5]);
  assert.deepEqual(last.links[16],[0]);
  assert.deepEqual(read('missing').links,[[17]]);
  assert.deepEqual(read('all','017').rows,[['017',null]]);
  assert.equal(read('all','XXX').total,0);
  assert.equal(read('all','',10).page,2);
  const before=values.slice();
  before[199]=1;
  before[211]=null;
  result.replacement={before};
  assert.deepEqual(read('changed').indices,[199,211]);
  assert.deepEqual(read('cleared').indices,[199]);
  assert.deepEqual(read('filled').indices,[211]);
  assert.equal(JSON.stringify(result.apply),initial);
  const invalid=keys.slice();
  invalid[216]=keys[0];
  assert.throws(()=>toolPreview({field:'v',keys:invalid,values,sourceKeys},217),/source key/);
  result.apply={keys,fields:[{field:'v',values},{field:'q',values:values.map((_,i)=>i===210?null:i)}]};
  assert.deepEqual(read('missing').indices,[199,210]);
  assert.deepEqual(read('missing').links,[[17],[6]]);
});

test('mismatched source keys and partial field results cannot be applied', () => {
  const result = { sourceKeys: ['01', '02'], keys: ['2', '01'], values: [1, 2], field: 'n' };
  assert.throws(() => toolPreview(result, 2), /source key/);
  assert.throws(() => toolPreview({ ...result, keys: ['01'] }, 2), /one result/);
  assert.throws(() => toolPreview({ ...result, values: [1] }, 2), /one result/);
});

test('a derived layer without explicit source keys never links by position', () => {
  const layer = {
    name: 'centroids',
    geojson: '{}',
    rows: 1,
    linked: false,
    sourceKeys: ['01', '02'],
    preview: [{ key: '02', label: 'Point' }],
  };
  const plain = toolPreview(layer, 2);
  assert.deepEqual(plain.links, [null]);
  assert.deepEqual(plain.apply, { name: layer.name, geojson: '{}', linked: false });
  const linked = toolPreview({ ...layer, linked: true }, 2);
  assert.deepEqual(linked.links, [[1]]);
  assert.equal(linked.apply.linked, true);
});

test('import limit covers all sidecar files before any read', async () => {
  let reads = 0;
  const file = {
    name: 'layer.shp',
    size: 64 * 1024 * 1024,
    arrayBuffer() {
      reads++;
    },
  };
  await assert.rejects(spatialFiles([file, { ...file, name: 'layer.dbf', size: 1 }]), /64 MiB/);
  assert.equal(reads, 0);
});
