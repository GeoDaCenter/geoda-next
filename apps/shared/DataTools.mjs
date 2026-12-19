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
  // A derived feature can cover many source rows. Never infer membership
  // from its new feature ID or its position in a sorted result.
  if (layer && result.members) {
    const { name, geojson, members, preview, sourceKeys } = result;
    if (!Array.isArray(members) || members.length !== result.rows || result.linked ||
        preview.length !== Math.min(100, result.rows)) throw Error('Incomplete feature memberships.');
    const keyed = sqlResult({
      columns: ['__geoda_ids', 'Geometry'],
      rows: preview.map(({ label }, i) => [members[i], label]),
      keys: sourceKeys,
    }, count);
    keyed.rows = preview.map(({ key, label, group }, i) => {
      const ids = members[i];
      if (!Array.isArray(ids) || (ids.length && !keyed.links[i]) ||
          (ids.length !== (keyed.links[i]?.length ?? 0))) throw Error('Invalid feature membership.');
      return [group !== undefined ? group ?? 'NULL' : key ?? '#' + (i + 1), label];
    });
    return { ...keyed, count: result.rows, apply: { name, geojson, linked: false, members } };
  }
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

export const vectorFiles = '.geojson,.json,.gpkg,.fgb,.gml,.shp,.shx,.dbf,.prj,.cpg,.kml';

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
