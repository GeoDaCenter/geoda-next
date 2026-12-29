# M1 · Four linked desktop views

[Documentation](README.en.md) · [简体中文](guerry.md)

Use the [desktop quick start](../../README.md#explore-the-desktop-app) and choose **Open → Sample Data → Guerry**. The [sample](../../assets/demo/Guerry.geojson) has 85 observations, 26 columns and 125 polygon parts. Check its digest against the [asset manifest](../../assets/checksums.txt).

1. Open **Table**, a histogram of `Litercy` and a scatter plot with `Litercy` on X and `Crm_prs` on Y.
2. Select Paris on the map. Locate key `75` in the table and the corresponding highlights in both plots.
3. Clear the selection. Sort `Litercy` ascending. Select the first three records. Expect keys `19`, `03`, `18` and a fitted slope of 9078.5 for those rows.
4. Drag a rectangle across the scatter plot, shrink it and release. Undo once and check that the initial selection returns.

## What the first prototype tested

[Import](../../crates/core/src/dataset.rs) preferred CODE_DE, then feature ID, then a generated key. Duplicate keys failed the import. Multipart geometry used one key. The [table](../../crates/core/src/table.rs) sorted an index with missing values last. The [native session](../../hosts/native/src/session.rs) rejected late writes by epoch and revision. The [map](../../hosts/native/src/polygon.rs) used projected rings and a row-index texture.

M1 covered WGS84 points and polygons with a limited local basemap. Later [project support](projects.en.md) expanded those formats. Use `npm run test:wasm` for the computation path in Node and `npm run test:link` for native windows and GPU readbacks. See [cross-platform results](parity.en.md) for Chrome.
