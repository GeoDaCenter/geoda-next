# GeoDa sample previews

[Documentation](../../docs/next/README.en.md) · [Teaching Preview](../../docs/next/teaching-preview.en.md)

The twelve 220 × 161 PNGs are screenshots of the GeoDa Next WebGPU map
viewport. Each uses the matching `assets/demo/<id>.geojson`, the Rust/Wasm
worker's initial classification and camera, and the light theme. The renderer
fits the full extent at its original aspect ratio. Dense point layers use
a smaller viewport so their smaller dots remain visible at thumbnail size.
The capture reads the completed GPU frame and downsamples it without drawing
any additional geometry or labels.

The picker retains the order in `apps/shared/classic-samples.json` and the
existing filenames derived from the layer names. Desktop and Web bundle
the PNGs locally. Textbook filters retain their own order.

## Reproducing the captures

With the WebAssembly target already built, run the following at the repo root.

```sh
node_modules/.bin/electron tools/sample-previews.mts
node_modules/.bin/electron tools/sample-previews.mts --write
node tools/sample-index.mts
python3 -B tools/prepare.py
```

The first command writes a preview set to a temporary folder. The second
updates the bundled images, image checksums and `previews.json`. The manifest
pairs each source and PNG digest with the field, method, geometry, feature
count and capture dimensions. The capture uses a new hidden Electron window,
a temporary profile and a local in-memory resource handler.

## Legacy data copies

The three layers below come from the same directory's `samples.sqlite`.
Their GeoJSON copies preserve row order, original properties, and the
`ogc_fid` as the feature ID.

- **Baltimore Home Sales** has 211 local grid points and no declared CRS.
  The display coordinates are `[(x - 900) / 1000, (y - 540) / 1000]`.
  Use the unchanged x and y attributes for planar measurements. Do not use
  the display coordinates for basemap alignment or geographic distances.
- **Boston Home Sales** has 506 points. Geometry uses the layer's lon and
  lat attributes. The original x and y attributes remain available.
- **NYC Data** has 55 polygon features. GDAL transformed the layer's New
  York Long Island coordinates to WGS 84 for GeoJSON.

After a catalog edit, regenerate the additional metadata with
`node tools/sample-index.mts --write`. The preview test in
`tests/integration/scenarios/sample-catalog.cjs` checks the rendered images on both hosts.
