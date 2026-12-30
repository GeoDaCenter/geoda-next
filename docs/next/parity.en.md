# Guerry parity and initial capacity tests

[Documentation](README.en.md) · [简体中文](parity.md)

[Workspace screenshot](results/workspace.png) · [24 checkpoints](results/guerry-parity.json) · [Web capacity](results/web-capacity.json) · [Native windows](results/desktop-24.json)

This comparison predates the dedicated browser worker. Run `npm run test:parity` on a configured Mac with Chrome and the Rust Wasm target. Set `CHROME_BIN` if Chrome is outside the default location. Follow the [foreground requirements](../../README.md#tests-and-benchmarks) for full verification.

## Check the results

Both hosts exercised GeoJSON and Shapefile inputs. Each view initiated selections in the other three, giving 12 directed links. The test used 85 observations and 125 polygon parts.

| Action | Expected result in the recorded run |
|---|---|
| Click Paris | Key 75 |
| Brush scatter, then select the third histogram bin | 19 rows, then 12 |
| Sort Litercy ascending and select three | Keys 19, 03 and 18. Slope 9078.5. Undo restores 19. |
| Classify Litercy by quintile | Boundaries 23, 31, 43, 54. Counts 18, 19, 15, 16, 17. |
| Four natural-break classes of Crm_prs | Boundaries 13945, 19602, 26747. Counts 21, 27, 21, 16. |
| Set X to Wealth and Y to Infants, then replay the brush | Keys 29, 30, 42, 56, 79, 81, 82 |

The [desktop replay](../../tools/link.mts) checks actual native window identifiers, React events and Metal textures. The [browser replay](../../tests/integration/browser.ts) checks Wasm, controls and WebGPU textures in an isolated profile. The [comparison](../../tests/integration/compare.cjs) checks keys, revisions, bins, classifications, colors and three fits. Independent two-pass OLS uses tolerance 1e-9 × max(1, |reference|). Undefined fits return null.

[Negative tests](../../tests/integration/compare.test.cjs) alter keys and coefficients or remove a step. Even matching errors on both platforms must fail. A later locked-screen rerun used occluded diagnostics. Those readbacks cannot establish foreground visibility. See [M2](continuous.en.md) for the subsequent input and recovery study.
