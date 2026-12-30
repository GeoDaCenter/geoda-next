import {isList,isRecord,isStringList} from './guards.ts';
export type SqlResult = ReturnType<typeof sqlResult>;
// SQL result order and row counts can differ from source data. Only explicit,
// verified source keys can drive the selection store. Nulls on the outer side
// of a join have no source row, even if the other rows do.
const ID = '__geoda_id';
const MEMBERS = '__geoda_ids';

export function sqlResult(response: unknown, count: number) {
  if (!isRecord(response)) throw Error('Unexpected query result shape.');
  const { columns, rows, keys = [] } = response;
  if (
    !isStringList(columns) ||
    !isList(rows) || !rows.every(isList) ||
    rows.some((row) => row.length !== columns.length)
  )
    throw Error('Unexpected query result shape.');
  const fields = columns.map((name) => name.toLowerCase());
  const source = fields.filter((f) => f === ID || f === MEMBERS);
  const sorted = rows.map((_, i) => i);
  const links: (number[]|null)[]=[];
  const result = { ...response, columns, rows, keys: isStringList(keys)?keys:[], truncated:!!response.truncated, sorted, links, linked: 0 };
  if (source.length !== 1) return result;
  if (!isStringList(keys) || keys.length !== count)
    throw Error('The result needs the source keys for the current dataset.');
  const lookup = new Map(keys.map((key, i) => [key, i]));
  if (lookup.size !== count) throw Error('Duplicate source keys.');
  const index = fields.indexOf(source[0]!);
  result.links = rows.map((row) => {
    const value = row[index];
    const ids = source[0] === ID ? [value] : value;
    if (!isStringList(ids) || !ids.length || ids.some((key) => !lookup.has(key))) return null;
    result.linked++;
    return [...new Set(ids.map((key) => lookup.get(key)!))];
  });
  return result;
}

const collator = new Intl.Collator('en-US', { numeric: true });

export function orderRows(result: SqlResult, sort: number|null, desc: boolean) {
  if (sort === null) return result.sorted;
  return result.sorted.slice().sort((i, j) => {
    const a = result.rows[i]![sort],
      b = result.rows[j]![sort];
    if (a == null || b == null) return Number(a == null) - Number(b == null);
    const n = typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));
    return desc ? -n : n;
  });
}

export function rowSlots(result: Pick<SqlResult,'links'>, page: number[], start: number, end: number) {
  const slots = new Set<number>();
  for (const i of page.slice(Math.min(start, end), Math.max(start, end) + 1))
    for (const slot of result.links[i] || []) slots.add(slot);
  return [...slots].sort((a, b) => a - b);
}

export const templates = {
  all: ['Source rows', 'SELECT * EXCLUDE (geometry)\nFROM geoda'],
  neighbors: [
    'Neighbors',
    `SELECT a.__geoda_id, b.__geoda_id AS neighbor
FROM geoda a JOIN geoda b ON ST_Intersects(a.geometry, b.geometry)
WHERE a.__geoda_id <> b.__geoda_id
ORDER BY 1, 2`,
  ],
  join: [
    'Spatial join · overlay',
    `SELECT g.__geoda_id, o.* EXCLUDE (geometry)
FROM geoda g JOIN overlay o ON ST_Intersects(g.geometry, o.geometry)`,
  ],
  layers: [
    'Spatial join · layer_1',
    `SELECT g.__geoda_id, b.__geoda_id AS related_key
FROM geoda g JOIN layer_1 b ON ST_Intersects(g.geometry, b.geometry)`,
  ],
  groups: [
    'Group features',
    `SELECT ST_GeometryType(geometry) AS shape, count(*) AS features,
       list(__geoda_id ORDER BY __geoda_id) AS __geoda_ids
FROM geoda GROUP BY 1 ORDER BY 1`,
  ],
  schema: ['Columns', 'DESCRIBE geoda'],
  tables: ['Tables', 'SHOW TABLES'],
};
