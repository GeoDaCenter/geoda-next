# Verification criteria and performance budgets

[Documentation](README.en.md) · [简体中文](verification.md)

These criteria come from the initial design. See [current commands](../../README.md#tests-and-benchmarks) and milestone reports for actual coverage.

The [historical baseline](benchmarks.json) contains 2,280 timed brushes across four prototypes on an M2 Max with 96 GiB of memory. Each plot used 570 × 398 physical pixels. The fourth prototype waited for queue completion and spaced inputs by at least 33.3 ms.

| Fourth prototype | Samples | Queue P50 / P95 in ms | Active median / peak in MiB |
|---|---:|---:|---:|
| 24 scatter plots, short | 120 | 13.94 / 17.40 | 383 / 387 |
| 24 scatter plots, sustained | 360 | 14.62 / 18.89 | 383 / 386 |
| 12 maps and 12 scatter plots | 120 | 14.18 / 17.43 | 380 / 383 |

## G0 References and build

Record revisions, local changes, input order and hashes, compiler, dependencies, binaries, OS, GPU, resolution and scale. Mark missing evidence as unknown. Launch without classic GeoDa. Use hand calculations for small fixtures and independent Guerry and Chicago references. Keep sensitive data local.

## G1 Interface and cross-platform builds

Run native, Wasm and browser builds. Test schema generation, malformed and oversized messages, stale epochs, invalid handles, duplicate requests, disconnects, resubscription and unsupported versions. Ensure unsubscribing stops events and the renderer can call only exposed host methods.

## G2 Linked views and pixels

Use [selection vectors](contracts/selection.test.ts) and test empty, constant, missing and duplicate inputs. On Guerry compare all 12 directed links among four views by key and pixel after sorting, filtering, scaling and undo. Test shrink, reverse, toggle, cancellation, late results and source closure. Retain full masks or lossless deltas. Record the first wrong key, bin, time and transform.

## G3 Performance and capacity

| Proposed load | Initial target |
|---|---|
| 100,000 points, 24 native windows | Queue P50 ≤ 17 ms, P95 ≤ 22 ms. Active median ≤ 460 MiB, peak ≤ 520 MiB. Review paired P95 or memory increases above 15%. |
| Desktop, 60 seconds at 60 Hz | Correct final state, P95 ≤ 50 ms to last active queue, convergence within 100 ms. |
| Web, 4, 12 and 24 viewports | P95 ≤ 33 ms at four. Exploratory target ≤ 50 ms at 24. Record pixels, scale, browser, adapter and worker count. |
| 100 window cycles and 30 minutes of interaction | No leaked windows or subscriptions. Median memory after the last ten closures ≤ 110% of the first ten. |
| 10,000 to one million points, polygons by vertex count, 1/5/20 layers | Profile startup, dragging, panning, labels, peak memory and first failure. |

Use [benchmark.py](../../tools/benchmark.py) with fixed inputs. Check window IDs, visibility and surfaces. Run serially with six warmups, alternating order for short 60-step and long 360-step runs. Aim for three pairs. P95 uses sorted rank ceil(0.95n). Keep failures and rerun invalid pairs in full.

Use monotonic clocks. Report queue completion, GPU time and display presentation separately. Capture pixels outside timed runs. Sample macOS process-tree footprint every 50 ms excluding WindowServer. Record the last eight pre-warmup samples, active median and peak, and median 2.5–3 seconds after stopping. Measure a blank browser separately. Preserve the manifest, input, timings, masks, process roles and checks. Missing frames, processes or samples, device loss or occlusion invalidate a strict run.

## G4 Interaction and recovery

Test resizing, keyboard focus, screen readers, minimize, tab suspension and display changes. Inject device loss, timeouts, unavailable assets, offline operation, worker failure and process exit separately. Repeat recovery three times. Report the last revision, pending work, elapsed time, leaks and visible error.

## G5 Projects, spatial data and maps

Round-trip desktop → web → desktop. Check keys, nulls, schema, time, CRS, topology, order, breaks, weights, camera and provenance. Include holes, dateline crossings, malformed inputs and unknown CRS. Preview lossy fields. Test denied writes, full disks, moved files, interrupted transfers and archive limits. Preserve original hashes on failure.

## G6 Scientific reproducibility

Compare bin members exactly. For ordinary floating-point summaries start with absolute error ≤ 1e-10 or relative error ≤ 1e-8. Document ill-conditioned cases. Check every weights edge, diagonal, direction and normalization. For Moran and LISA fix permutations, tails, missing values and neighbor order. Compare exceedance counts, lags, p-values and labels.

For Chicago lag and error models align coefficients, standard errors, likelihood and variance by name. The historical comparison used relative tolerance 1e-6 and absolute tolerance 1e-8. See [current regression criteria](regression-acceptance.md). Compare cluster memberships and objectives after accounting for label permutations, ties and eigenvector signs. Investigate discrepancies before changing tolerances.

## G7 Migration completeness

Map each classic command to an owner, input, result, test status and fallback. Compare menus, scripts and dialogs. Preview writes and preserve the previous table on failure. Disclose unsupported features and prevent silent partial saves.

## G8 Release and continuous integration

The plan calls for Rust, TypeScript, Wasm, schema and fixture checks on changes and separate hardware tests for graphics and recovery. Verify signatures, clean installs, offline startup, upgrades, rollback, permissions, crash-log privacy and licenses per platform. Switch cached web assets as one build. Data loss, wrong row identities and numerical errors block release. See the narrower [Teaching Preview scope](teaching-preview.en.md).
