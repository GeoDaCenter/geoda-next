// Reuse SQL result identity checks even when DuckDB returns a different order.
import { sqlResult } from './SqlRows.mjs';

export function quoted(name) {
  return '"' + name.replaceAll('"', '""') + '"';
}

export function tableQuery(table) {
  return 'SELECT * FROM ' + quoted(table);
}

export function toolPreview(result, count) {
  const layer = 'geojson' in result;
  if (!layer && (result.keys.length !== count || result.values.length !== count))
    throw Error('Expected one result for each source record.');
  const rows = layer
    ? result.preview.map(({ key, label }) => [result.linked ? key : null, label])
    : result.keys.slice(0, 100).map((key, i) => [key, result.values[i]]);
  const preview = sqlResult(
    {
      columns: ['__geoda_id', layer ? 'Geometry' : result.field],
      rows,
      keys: result.sourceKeys,
    },
    count
  );
  if (!layer && preview.linked !== rows.length) throw Error('Unrecognized source key.');
  const { name, geojson, linked, field, keys, values } = result;
  return {
    ...preview,
    count: layer ? result.rows : keys.length,
    apply: layer ? { name, geojson, linked } : { field, keys, values },
  };
}

export const vectorFiles = '.geojson,.json,.gpkg,.fgb,.shp,.shx,.dbf,.prj,.cpg,.kml';

export async function spatialFiles(input) {
  if (input.reduce((n, f) => n + f.size, 0) > 64 * 1024 * 1024)
    throw Error('Choose spatial files up to 64 MiB in total.');
  return Promise.all(
    input.map(async (f) => ({
      name: f.name,
      bytes: new Uint8Array(await f.arrayBuffer()),
    }))
  );
}
