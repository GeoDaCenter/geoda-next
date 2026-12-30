import assert from 'node:assert/strict';
import test from 'node:test';
import { toolPreview } from '../../apps/shared/table-preview.ts';
import { rowSlots } from '../../apps/shared/SqlRows.ts';

const input = {
  sourceKeys: ['01', '02', '03', '04'],
  preview: ['A', 'B', 'C'].map(group => ({group,label:'Polygon'})),
  rows: 3,
  members: [['03','01'],[],['01','02']],
  linked:false,
  geojson:{id:'staged',size:74000000,chunks:71},
  name:'Regions',
};

test('overlays link many source keys, skip right-only rows, and deduplicate range picks', () => {
  const result = toolPreview(input,4);
  assert.deepEqual(result.links, [[2,0],null,[0,1]]);
  assert.deepEqual(rowSlots(result, result.sorted, 2, 0), [0,1,2]);
  assert.equal(result.rows[0][0], 'A');
  assert.equal(result.apply.geojson, input.geojson);
  assert.equal(result.apply.members, input.members);
  assert.equal(result.apply.linked, false);
});

test('preview rejects unknown, duplicated or missing members', () => {
  for (const members of [[['01','05'],[],[]],[['02','02'],[],[]],[['01']],[null,[],[]]])
    assert.throws(() => toolPreview({...input,members},4), /membership/);
  assert.throws(() => toolPreview({...input, linked:true},4), /membership/);
});

test('all derived records are included when applying a paged preview', () => {
  const members = Array.from({length:125},()=>['01']);
  const preview = Array.from({length:100},()=>({label:'Polygon'}));
  const result = toolPreview({...input, preview, members, rows:125},4);
  assert.equal(result.apply.members.length,125);
  assert.equal(result.rows.length,100);
  assert.equal(result.rows[0][0],'#1');
});
