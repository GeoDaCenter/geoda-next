"use strict";
(() => {
  // apps/shared/guards.ts
  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  var oneOf = (value, values) => values.some((item) => item === value);

  // apps/shared/errorMessage.ts
  function errorMessage(error) {
    if (error instanceof Error) return error.message;
    if (error && typeof error === "object" && "message" in error) return String(error.message);
    return String(error);
  }

  // apps/sql/vector-export.ts
  async function encodeVector(g, input, format) {
    const targets = {
      tab: ["MapInfo File"],
      mif: ["MapInfo File", "-dsco", "FORMAT=MIF"],
      gdb: ["OpenFileGDB"],
      sqlite: ["SQLite", "-lco", "FORMAT=WKB", "-lco", "LAUNDER=NO"]
    };
    if (!oneOf(format, ["tab", "mif", "gdb", "sqlite"])) throw Error("Choose a supported GIS export format.");
    const src = (await g.open(input)).datasets[0];
    if (src?.info?.driverShortName !== "GPKG") throw Error("Missing GeoPackage input.");
    const expected = src.info.layers[0];
    if (!expected) {
      await g.close(src);
      throw Error("Missing GeoPackage layer.");
    }
    try {
      await g.ogr2ogr(src, ["-f", ...targets[format], "-nln", "features"], "features");
    } catch (e) {
      if (!isRecord(e) || !oneOf(e.no, [6, 502]) || typeof e.message !== "string" || !/^(Normalized\/laundered field name:|Field name .*contains invalid characters)/.test(e.message))
        throw Error(errorMessage(e));
    } finally {
      await g.close(src);
    }
    const output = (await g.open("/output/features." + format)).datasets[0];
    if (!output) throw Error("Could not read the exported dataset.");
    try {
      const layer = output.info?.layers[0];
      if (format === "sqlite" && expected.fields.some((f, i) => f.name !== layer?.fields[i]?.name))
        throw Error("SQLite field names changed.");
      if (!layer || layer.featureCount !== expected.featureCount || layer.fields.length !== expected.fields.length)
        throw Error("Exported row or field count changed.");
    } finally {
      await g.close(output);
    }
    const parts = {};
    let total = 0;
    for (const { path, size } of await g.getOutputFiles()) {
      if (!/^\/output\/features\.(?:gdb\/[a-z0-9_.]+|tab|map|dat|id|ind|mif|mid|sqlite)$/i.test(path)) continue;
      if ((total += size) > 96 * 1024 * 1024) throw Error("Export exceeds 96 MiB.");
      parts[path.slice(8)] = await g.getFileBytes(path);
    }
    const required = { mif: ["mif", "mid"], tab: ["tab", "dat", "map", "id"], sqlite: ["sqlite"], gdb: ["gdb/a00000001.gdbtable"] };
    if (required[format].some((ext) => !parts["features." + ext]?.length)) throw Error("Missing companion file.");
    return parts;
  }

  // apps/sql/vector-export-web.ts
  Object.assign(self, { encodeVector });
})();
