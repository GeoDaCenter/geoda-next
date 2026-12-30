import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {combineSelection} from '../../apps/shared/selectionReport.ts';

test('Guerry selections match the original range dialog without opening windows', () => {
  const fixture = name => JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
  const {cases} = fixture('../reference/selection16-legacy.json');
  const {features} = fixture('../../assets/demo/Guerry.geojson');
  const choose = (current,mode,filter) => combineSelection(features.length,current,
    features.flatMap(({properties},i) => filter(properties,i) ? [i] : []), mode);
  const first = choose([], 'new', p => p.Litercy >= 25 && p.Litercy <= 45);
  const sub = choose(first, 'sub', p => p.Crm_prs >= 0 && p.Crm_prs <= 20000);
  const append = choose(sub, 'append', p => p.Litercy >= 60 && p.Litercy <= 100);
  const missing = choose(append, 'missing', (_,i) => i % 9 === 0);
  assert.deepEqual([first,sub,append,missing],[cases[0],cases[1],cases[2],cases[4]]);
  assert.deepEqual(combineSelection(features.length,[],first,'sub'), first);
});
import { rangeRequest, saveRequest } from '../../apps/shared/SelectionForm.ts';

test('range values preserve equal endpoints and reject malformed input', () => {
  assert.deepEqual(rangeRequest('Month','11','11'),{op:'selection',column:'Month',min:11,max:11});
  assert.equal(rangeRequest('X','-1e-2','.1').min,-0.01);
  for (const entry of ['', '0x10', '3,14', '1e999', '2 - 1'])
    assert.throws(()=>rangeRequest('Month',entry,'12'));
  assert.throws(()=>rangeRequest('Month','12','11'));
});

test('indicator distinguishes blank, zero and nonnumeric input', () => {
  assert.deepEqual(saveRequest('indicator',[2],' SELECTED ','1','0'),
    {op:'indicator',slots:[2],field:'SELECTED',selected:1,unselected:0});
  assert.equal(saveRequest('indicator',[2],'x','1',' ').unselected,null);
  assert.throws(()=>saveRequest('indicator',[2],'x','',''));
  assert.throws(()=>saveRequest('indicator',[2],'x','1','null'));
});

test('a saved subset needs a name and nonempty selection', () => {
  assert.deepEqual(saveRequest('subset',[2,8],'November'),{op:'subset',name:'November',slots:[2,8]});
  assert.throws(()=>saveRequest('subset',[],'November'));
  assert.throws(()=>saveRequest('subset',[1],' '));
  assert.throws(()=>saveRequest('subset',[1],'一'.repeat(43)));
});
