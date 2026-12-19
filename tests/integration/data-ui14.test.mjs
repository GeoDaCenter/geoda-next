import assert from 'node:assert/strict';
import test from 'node:test';
import { quoted, tableQuery, spatialFiles, toolPreview } from '../../apps/shared/DataTools.mjs';

test('table names and inserted identifiers stay quoted', () => {
  assert.equal(quoted('A"B'), '"A""B"');
  assert.equal(tableQuery('a";DROP TABLE geoda;--'), 'SELECT * FROM "a"";DROP TABLE geoda;--"');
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
