import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orderRows, rowSlots, sqlResult, templates } from '../../apps/shared/SqlRows.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const keys = fixture('../../assets/demo/Guerry.geojson').features.map((f) => f.properties.CODE_DE);
const graph = fixture('../reference/guerry-legacy.json').cases.queen.neighbors;
const results = (columns, rows) => sqlResult({ keys, rows, columns }, 85);

test('Guerry spatial join preserves the link to all matching result rows after sorting and paging', () => {
  const rows = graph.flatMap((neighbors, i) => neighbors.map((k) => [keys[i], k]));
  const result = results(['__geoda_id', 'neighbor'], rows);
  assert.equal(rows.length, 420);
  assert.equal(result.linked, rows.length);
  assert.deepEqual(
    rowSlots(result, result.sorted, 0, 419),
    keys.map((_, i) => i)
  );
  for (const desc of [true, false]) {
    const order = orderRows(result, 1, desc);
    const selected = ['01', '75'];
    const visible = order.filter((i) => result.links[i].some((s) => selected.includes(keys[s])));
    assert.equal(visible.length, 6);
    assert.deepEqual(new Set(visible.map((i) => rows[i][0])), new Set(selected));
    for (let start = 0; start < 420; start += 100) {
      const page = order.slice(start, start + 100);
      const slots = rowSlots(result, page, page.length - 1, 1);
      const expected = [...new Set(page.slice(1).map((i) => keys.indexOf(rows[i][0])))];
      assert.deepEqual(
        slots,
        expected.sort((a, b) => a - b)
      );
    }
  }
});

test('aggregate results require complete source membership and deduplicate a range', () => {
  const result = results(
    ['__geoda_ids'],
    [[['75', '01', '75']], [['01']], [['01', '00']], [null], ['01'], [[]]]
  );
  assert.equal(result.linked, 2);
  assert.deepEqual(rowSlots(result, result.sorted, 0, 5), [0, keys.indexOf('75')]);
  assert.deepEqual(rowSlots(result, result.sorted, 5, 2), []);
});

test('unknown and ambiguous origins are unlinked, including missing IDs and numeric lookalikes', () => {
  const result = results(['__geoda_id'], [['01'], [null], [1], ['00'], ['1']]);
  assert.deepEqual(result.links, [[0], null, null, null, null]);
  for (const columns of [
    ['name', 'id'],
    ['__geoda_id', '__GEODA_ID'],
    ['__geoda_id', '__geoda_ids'],
  ]) {
    const unknown = results(columns, [['01', '75']]);
    assert.equal(unknown.linked, 0);
    assert.deepEqual(rowSlots(unknown, unknown.sorted, 0, 0), []);
  }
  assert.throws(() => results(['__geoda_id'], [[]]), /shape/);
  assert.throws(() => sqlResult({ columns: ['__geoda_id'], rows: [], keys: ['a', 'a'] }, 2), /Duplicate/);
  assert.throws(() => sqlResult({ columns: ['__geoda_id'], rows: [], keys }, 77), /current dataset/);
});

test('page sorting keeps nulls last, handles ties, and restores SQL order', () => {
  const result = results(['n'], [[null], [10], [1], [1], [null]]);
  assert.deepEqual(orderRows(result, 0, false), [2, 3, 1, 0, 4]);
  assert.deepEqual(orderRows(result, 0, true), [1, 2, 3, 0, 4]);
  assert.deepEqual(orderRows(result, null, true), [0, 1, 2, 3, 4]);
});

test('spatial and aggregate templates retain the primary source key contract', () => {
  for (const key of ['join', 'layers', 'neighbors']) {
    assert.match(templates[key][1], /ST_Intersects/);
    assert.match(templates[key][1], /__geoda_id/);
  }
  assert.match(templates.groups[1], /AS __geoda_ids/);
});
