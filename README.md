# GeoDa Next

**[Open GeoDa Next online](https://geodacenter.github.io/geoda-next/)** · [English documentation](docs/next/README.en.md) · [简体中文](docs/next/README.md) · [Classroom exercises](docs/next/textbook.en.md)

GeoDa Next is a desktop and web application for exploring spatial data. Select features on a map and follow the same records through tables, histograms, scatter plots, and spatial analyses. Save a project on one platform and reopen it on the other.

The **[GeoDa Next 0.1 Teaching Preview](docs/next/teaching-preview.en.md)** runs in the browser and as a desktop app on Apple Silicon Macs. See the [Chinese guide](docs/next/teaching-preview.md) or the [implementation plan and screenshots organized by GeoDa Cheat Sheet](docs/next/cheatsheet-plan.en.md).

![GeoDa Next desktop toolbar](docs/next/results/chicago-toolbar.png)

The toolbar keeps the 25 buttons and groupings from classic GeoDa. **Classic HD** is the default icon set. Choose **Original PNG** or **Modern** in Preferences to switch styles. Each analysis window has its own variable picker and shares the active layer’s selection. You can edit values and convert column types directly in the table.

You can open **Preferences** before loading data. Press **⌘,** on macOS or **Ctrl+,** on Windows and Linux. On the web, use **File → Preferences** or the button on the welcome screen. Choose **System → Language** and click **Apply** to switch between English, 简体中文, Español, Français, Русский and Português. The desktop and web apps remember the choice in each local profile. The four new translations combine classic GeoDa terminology with edited offline machine translations. The textbook is available in English and Chinese.

Run `node --test tests/integration/languages.test.mjs` after changing UI labels. The four new catalogs in `apps/shared` cover the union of the Chinese map and plot keys and the offline classroom controls. Keep parameter names and mathematical notation intact.

## Build from a clean checkout

For the desktop build, use an Apple Silicon Mac with Xcode Command Line Tools, stable Rust and Cargo, Node.js 24, npm, and Python 3.10 or later.

```sh
npm ci
npm run build
npm test
npm start
```

The first build downloads the pinned npm and Rust dependencies. Electron may install its runtime on first launch. You can build GeoDa Next without the original GeoDa repository or separate installations of wxWidgets, GDAL, Dawn, or deck.gl.

`npm run build` generates and verifies the sample data, bundles the React interface, and compiles the Rust application in release mode. Rerun it after changing the source. The build scripts use `.local/rust/bin` and `.local/cargo` when present. Otherwise, they use the system Rust toolchain and the default Cargo cache. Git excludes the toolchain, generated Points dataset, build output, and user settings.

The desktop build packages DuckDB Native for macOS arm64. If the extension cache is missing or fails verification, the build downloads pinned DuckDB extensions. SQL and spatial tools work offline after the build.

## Explore the desktop app

Double-click [GeoDa Next.command](GeoDa%20Next.command) or run `npm start` from the repository root. The app opens an empty workspace. Choose **Open → Sample Data** and select [Guerry](assets/demo/Guerry.geojson).

1. Open **Table** and select Paris on the map. The selected row should have key `75`. Use the scroll wheel to zoom and **Base Map** to change the background.
2. Open a histogram, choose `Litercy`, and click a bar to see the linked selection. Press Esc to cancel a drag or clear the selection.
3. Click the **Litercy** column header to sort in ascending order. Click the first row, then Shift-click the third. The row keys should be `19`, `03`, and `18`. Shift selects a range on the current page, ⌘ toggles a row, ⌘ + Shift adds a range, and Option removes rows from the selection.
4. Open **Scatter Plot** and choose X and Y independently. In **Map**, choose a classification method and variable. Double-click a legend item on the main map to change its color. Click once to select the class. Invert the selection in the table to see how many records are selected in each class.
5. Save and close the project. Use **Open** to load a GeoPackage, FlatGeobuf, GeoJSON, Shapefile, CSV, TSV, or GeoDa Next project (`.gda` or `.gdan`). For Shapefiles, keep the matching `.dbf` beside the `.shp`. The app also reads matching `.prj` and `.cpg` files when present. A failed import leaves the current workspace intact.
6. Use **+ Layer** to overlay data, switch the active layer, reorder layers, and adjust opacity. Each layer keeps its own selection and thematic settings. **Save** writes a single [DuckDB project file](docs/next/projects.en.md) (`.gda`). Reopening it on either platform restores the active layer, data, weights, time step, map settings, and table settings. To import a classic GeoDa XML project, choose **Open → File**, drop the project or browse for it, then supply the GeoJSON and weights files when prompted.
7. Open **Spatial**, choose the variable, weights, permutation count, and random seed, then click **Run Moran & LISA**. The Moran scatter plot, cluster map, and significance map share the selection with other views of the same layer. See [spatial analysis instructions and limitations](docs/next/spatial.en.md).
8. Choose **File → Sample Data → Chicago Community Areas** for a classroom example. Select a model under **Regression → Regression**, or open individual windows from **Explore** and **Clusters**. On the web, **Sample Data** is in the top toolbar.

## Run the web app

[Open GeoDa Next online](https://geodacenter.github.io/geoda-next/) in Chrome with WebGPU enabled. No installation is required. To try a sample, choose **Connect to Data Source → Sample Data → Guerry**.

The web app loads samples, exercises, and database tools as you use them. For offline work, choose **Download for offline use** on the start screen or in **File**. Keep the tab open and connected until **Ready for offline use** appears. Reopen the same address in the same browser profile. The download includes the app, samples, and exercises. Save your own projects separately. Online basemaps still require a connection.

Use **Open** for the same formats as on the desktop. For Shapefiles, select the matching `.shp` and `.dbf` together. You can include `.prj` and `.cpg` in the same selection. A local worker processes the files. When you save, the browser downloads a DuckDB `.gda` file containing the data for every layer.

Both platforms support scroll-wheel zoom, linked selections on the active layer, offline basemaps, and four online MapLibre themes. See [map controls, colors, MCP, and WebMCP](docs/next/map-tools.en.md).

CSV files need a header and at least one numeric column. Coordinates are optional. Supported coordinate systems include WGS84, Web Mercator, and WGS84 UTM zones. See [format limits and test results](docs/next/projects.en.md).

### Run locally

Install the `wasm32-unknown-unknown` Rust target and run `npm ci`. Start the server with `npm run web`, then open the [local workspace](http://127.0.0.1:4173/). To build the static site separately, run `npm run build:web` and serve `dist/web/` over localhost or HTTPS.

## Classroom exercises

Open the offline workbook from **Help → Classroom Exercises** on the desktop or **Sample Data → Classroom Exercises** on the web. Find exercises by volume, chapter, or method. Expand the results to check your work. Each card identifies the steps tested on both platforms. See [advanced exercises and limitations](docs/next/m12-brushing-and-clustering.en.md).

- **Clustering and brushing.** With Chicago open, choose t-SNE, Spectral, AZP, or max-p from **Clusters**. Drag to draw a selection rectangle, release, then drag inside it to brush continuously. Right-click to dismiss the rectangle or press Esc during a drag to restore the previous selection.
- **Rate maps.** With SIDS open, choose **Map → Rates-Calculated Map** to compare four rate maps. The [33-chapter workbook](docs/next/textbook.en.md) includes measured values, parameters, and results from classic GeoDa.
- **Data management.** Use **Table → Calculator** to preview and add calculated fields. **Spatial Join** writes match counts and summaries to the active layer. **Data Manager** lets you inspect layers, import spatial tables, and manage temporary relations. Projects can store query layers and their selections. See the [classroom walkthrough and limitations](docs/next/m14-data-management.en.md).
- **SQL.** In **Table → SQL Editor**, select **Neighbors** and run the query. Guerry should return 420 directed neighbor pairs. Click a result row to highlight the corresponding features in maps and charts. The selection persists when you return to the attribute table. See [spatial files, SQL templates, join keys, and limitations](docs/next/m13-spatial-sql.en.md).

## Package and verify the teaching preview

Run `npm run package:teaching` on an Apple Silicon Mac. Each run creates a separate `dist/teaching-*/` directory containing an ad hoc signed desktop app, a web site, `Chicago.gda`, classroom guides, and a manifest. The ZIP archive next to the directory is for local transfer. The preview has not been notarized or publicly released.

By default, packaging requires unobstructed windows. On a locked Mac, run `npm run package:teaching -- --occluded`. This mode still checks native window IDs, display state, and linked selections, but windows may be covered. The manifest records `requiresUnoccludedWindows` as `false`. A passing run in this mode cannot establish foreground visibility.

`npm run test:teaching` runs the build and teaching checks. It launches Electron and Chrome to check the workbook, offline recovery, color schemes, AI map tools, and project round trips between platforms. It checks the workbook against archived M12 answer pages. It skips the 24-window benchmark, a full rerun of every textbook section, and the complete M15 stability suite.

The [feature comparison and preview checklist](docs/next/classic-ui-audit.en.md) records evidence and known differences. Run `node tools/teaching-audit.mts` to check the toolbar, Chinese tooltips, textbook index, and automation entry points. Pass a local preview directory as an argument to also check the MCP tools, project lists in both guides, and file digests for the 18 projects and offline web assets.

To verify all 18 bundled projects, replace the example directory below with the one you just built. **Use only a package you built yourself.** This command executes code from the supplied directory.

```sh
node_modules/.bin/electron tests/integration/preview-projects.cjs dist/teaching-XXXXXXXX runs/preview-check
```

The script loads the packaged desktop resources in local Electron and opens the packaged site in Chrome. On each platform, it opens every project through **File → Open Project**, checks the active layer’s row and selection counts, inspects analysis and linked windows, then closes the project and verifies that the workspace is empty. It writes `desktop.json` and `web.json`. Append a project name such as `Oaxaca-Local-Moran` to investigate a single failure.

### Verify textbook examples

The [section-by-section index for both volumes](docs/next/textbook.en.md) lists classroom steps, datasets, differences from classic GeoDa, and reports. The first two commands below run without opening windows. See the [archive replay status](docs/next/overnight.en.md#archive-replay-status) for the latest results and how the tests handle older UI captures.

- `npm run test:book` regenerates numerical results and data files, then checks each section against archived desktop and web interactions and screenshots. The Python geometry checks use NumPy, SciPy, pyproj and Shapely. Make sure `python3` can import them before starting. The run directory’s `computed-lessons.json` records the sources and negative control counts for each batch.
- `npm run test:book:replay` reads the archives offline to verify documentation and existing results.
- `npm run test:book -- --ui` reopens each exercise window and records fresh interactions. Classroom verification skips the 24-window performance test.

## Architecture

On the desktop, Electron and React host the toolbar and attribute table. Rust uses winit and wgpu to manage separate map and chart windows. In the browser, a dedicated Web Worker runs Rust compiled to WebAssembly. The main thread handles the WebGPU canvas, input, and React table.

Both platforms share the Rust data model, selection transactions, geometry hit testing, classification, binning, and regression. They also share React variable pickers, legends, and tables.

| Path | Contents |
|---|---|
| [crates/core](crates/core) | Projects, imports, projections, vector tiles, selections, classification, statistics, and spatial weights |
| [hosts/native](hosts/native) | Rust application, winit, wgpu, WGSL shaders, and sample basemaps |
| [apps/desktop](apps/desktop) | Electron main process, preload scripts, React toolbar, and table |
| [apps/web](apps/web) | Browser workspace, WebGPU renderer, and WebAssembly adapter |
| [apps/shared](apps/shared) | Shared React table and thematic map controls |
| [apps/sql](apps/sql) | DuckDB integration, file readers and vector data conversion |
| [assets](assets) | Classic icons, offline vector tiles, rivers, place names, and checksums |
| [tests/integration](tests/integration) | Desktop and browser drivers, shared scenarios and contract tests |
| [tests/reference](tests/reference) | Independent calculations, fixture generators and expected results |
| [tools](tools) | Data generation, builds, window benchmarks, and selection comparisons |
| [docs/next](docs/next/README.en.md) | Design documents, draft interfaces, work packages, and verification plans |

### Finding a feature and its tests

For example, the [legacy project export dialog](apps/shared/LegacyProjectExport.tsx) calls the [XML serializer](apps/shared/legacy-project.ts). The [classification exchange panel](apps/shared/LegacyClassificationExchange.tsx) uses the same module to read and write custom breaks. The [export scenario](tests/integration/scenarios/legacy-project-export.cjs) exercises the dialog on both platforms.

Name modules after their purpose. Use PascalCase for React components and descriptive names such as [validate-standalone-gml.ts](apps/sql/validate-standalone-gml.ts) for file handlers. Keep milestone and exercise numbers out of application filenames.

The [scenario index](tests/integration/scenarios.json) maps existing command-line IDs to names. For example, `--book118` selects [the web driver](tests/integration/scenarios/legacy-project-export.web.ts) and `GEODA_BOOK118=1` selects [the desktop driver](tests/integration/scenarios/legacy-project-export.desktop.cjs). Keep these IDs stable so older commands and [archived reports](docs/next/results/book118/book118.json) remain usable.

### TypeScript

The desktop and web interfaces and browser integration tests use `.ts` and `.tsx`. See the [TypeScript guide](docs/next/typescript.md). Run `npm run typecheck` to check TypeScript sources in `apps/`, `tests/`, `bindings/` and `tools/`. The coverage check rejects new `.js` or `.jsx` files, omitted sources, disabled file checking, and weakened strict settings.

All migrated files use `strict`, including checks for implicit `any` and null values. Selected core modules, workers, Node scripts and Electron host modules also use `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.

Run `npm run lint` to check TypeScript, React, and Node.js sources with ESLint. CI treats warnings as failures. The compiler coverage check also rejects explicit `any` types, including index signatures. It checks for inferred `any` in exported application functions and values.

For a supported analysis, call `runModel(run, request)` from [modelResults.ts](apps/shared/modelResults.ts). The request determines the result type, including the difference between fitting and smoothing a scatter plot matrix. Add new response shapes alongside the request and check inference in [modelResults.ts](tests/integration/modelResults.ts) under the integration tests. Run `npm run test:models` to check the serialized Rust outputs against those contracts. This check also runs during `npm test`.

Use strict TypeScript for application code, Node tools and bindings. The coverage check rejects `.cjs` and `.mjs` sources in those directories. Use `.mts` for directly executed Node 24 modules. esbuild generates CommonJS for the Electron entry point and sandboxed preloads. Migrate individual JavaScript tests as you change them.

## Tests and benchmarks

For routine checks, run `npm test` or `npm run test:perf`. Neither launches 24 windows by default. Other GUI tests may open a few windows.

Run the 24-window stress test only during a planned foreground session. Set `GEODA_ALLOW_24_WINDOWS=1` for a single command, for example `GEODA_ALLOW_24_WINDOWS=1 npm run test:m15`. **Do not export this variable globally.** Without it, stress tests and dependent milestones exit early and do not count as passing. Full verification still opens windows to check their lifecycle even when it reuses six rounds of timings.

Keep the macOS desktop unlocked and the windows visible. The 24-window benchmark requires a primary display at 2× scale with at least 1728 × 1026 logical pixels of usable space. Tests open and close their own windows.

```sh
npm run verify                # Run M2–M5, then M6 project safety tests on success
npm run test:perf -- --plan   # Show the recommended test level for this change
npm run test:perf             # Run functional checks and recommend a performance test level
npm run test:advanced         # Rerun 18 advanced cases on both platforms
npm run test:advanced11       # Run 13 advanced UI experiments and compare with classic GeoDa
npm run test:replay           # Review archived M15 and textbook results without launching the app
npm run test:spatial          # Check M15 spatial operations using a few windows
npm run test:data             # Check M14 UI, calculations, and Arrow batches on both platforms
npm run test:m14              # Run full regression, then M15 regional merging
npm run test:sql              # Check SQL, GDAL, Arrow, and linking on both platforms with ogr2ogr and Chrome
npm run test:m13              # Run full verification, then check spatial lag in the packaged app and offline web app
npm run test:m12              # Run full verification, then the M13 Guerry max-p migration experiment
npm run test:advanced12       # Check brushing, regional constraints, and t-SNE without advancing milestones
npm run test:m11              # Run full verification, then the M12 constrained regionalization experiment
npm run test:m10              # Run full regression, compare platforms, and start M11
npm run test:m9               # Check 33 chapters on both platforms, run regression, then validate M10 parameters
npm run test:m8               # Review chapters, independent rendering, and historical results, then start M9 box plots
npm run test:m7               # Check chapters, GPU pixels, M6, and rendering without frame reuse, then start M8 six-plot tests
npm run test:m6               # Test the local macOS build, lessons, 100k rows, offline use, and three 24-window runs
npm run test:multi            # Run three 24-window endurance tests
npm run test:m5               # Run M3, M4, Chicago regression comparisons, clustering, and plots, then start M6
npm run test:m4               # Check seven views and three-way comparisons, then start Chicago OLS
npm run test:m3               # Check four views and two-way project exchange, then M4 weights and global Moran’s I
npm run test:m2               # Compare platforms, run three paired 60 Hz tests, and check 24 windows and recovery
npm run test:continuous       # Run one paired 60-second development test
npm run test:windows          # Test 1, 6, 12, and 24 native windows and 100 open/close cycles
npm run test:parity           # Compare desktop and web results and run prerequisite tests
npm run test:link             # Check four linked desktop views and GPU readbacks
npm run test:wasm             # Run standalone WebAssembly tests in Node.js
npm run smoke                 # Run a desktop smoke test with 100k points
npm run bench -- scatter map long
```

`npm run test:link` writes the four-view report to `runs/guerry-*/index.html` alongside the original images.

The 24-window benchmark replays 60 scatter plot selections, 60 alternating map and scatter plot selections, and 360 more scatter plot selections in a fixed order. Each group checks selected rows, window IDs, dimensions, actual draw counts, and React commits against the fourth historical version. Any hash mismatch fails the test. Results go to `runs/windows-*/summary.json`. The directory also contains a test user profile. Keep the full directory private.

The [historical comparison of four versions](docs/next/benchmarks.json) and the [migration benchmark](docs/migration-benchmark.json) are separate. The migration benchmark runs each scenario once, measures latency through GPU queue completion, and samples `phys_footprint` for the macOS application process tree. These measurements cannot establish mouse-to-screen latency or be compared directly with the historical two-run summaries.

## Development history

See the [architecture and roadmap](docs/next/README.en.md), [development board](docs/next/board.en.html), [feature and textbook coverage](docs/next/coverage.en.md), [prototype import manifest](docs/import.json), and [migration measurements](docs/migration-benchmark.json).

| Milestone | Reports and examples |
|---|---|
| M15 | [Development preview, textbook examples, and headless verification](docs/next/m15-spatial-operations.en.md) |
| M14 | [Data management, field calculations, spatial joins, and query layers](docs/next/m14-data-management.en.md) |
| M13 | [Arrow, SQL, and spatial joins](docs/next/m13-spatial-sql.en.md) |
| M12 | [Dynamic brushing, constrained regionalization, and t-SNE comparisons](docs/next/m12-brushing-and-clustering.en.md) |
| M11 | [Large datasets, differences from classic GeoDa, and chapter checks](docs/next/m11-large-samples.en.md) |
| M10 | [Advanced textbook exercises and comparisons with classic GeoDa](docs/next/m10-advanced-exercises.en.md) |
| M9 | [Classroom exercises on both platforms and box maps](docs/next/m9-chapter-walkthroughs.en.md) |
| M8 | [Independent rendering and performance comparisons](docs/next/m8-rendering.en.md) |
| M7 | [Chapter exercises, GPU charts, and linked views](docs/next/m7-classroom.en.md) |
| M6 | [Classroom compatibility and 24-window measurements](docs/next/m6-teaching-preview.en.md) |
| M5 | [Regression, advanced charts, clustering, and classroom exercises](docs/next/models.en.md) |
| M4 | [Spatial analysis and comparison with classic GeoDa](docs/next/spatial.en.md) and [multilayer projects and numerical verification](docs/next/projects.en.md) |
| Earlier work | [Continuous brushing with 100,000 rows](docs/next/continuous.en.md), [desktop and web parity](docs/next/parity.en.md), [four-view screenshot](docs/next/results/workspace.png), and [early desktop verification](docs/next/guerry.en.md) |

## Reference data and attribution

GeoDa Next includes its own Guerry sample and runs independently of the original GeoDa checkout. Only the [reference snapshot tool](docs/next/reference.py) needs the path to that checkout.

- GeoDa Next retains the original project’s [license](COPYING) and GeoDa copyright notices. The [source manifest](docs/import.json) lists the classic toolbar icons and maps original paths to their new locations.
- The sample basemap uses six fixed [MapLibre demo tiles](https://demotiles.maplibre.org/) with a [BSD 3-Clause notice](assets/demo/MapLibre-LICENSE). Rivers and place names come from [Natural Earth](https://www.naturalearthdata.com/) at 1:50m scale. The offline world basemap also uses Natural Earth’s [public-domain 1:110m land vectors](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/). It retains only the longitude and latitude coordinates of 127 polygons, rounded to four decimal places. The sample parser targets these fixed assets.
- Set `GEODA_FONT` to a font file to use it in preference to system fonts. Third-party dependencies retain their respective licenses. This repository is for local development.
