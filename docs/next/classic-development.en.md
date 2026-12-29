# Developing against classic GeoDa

[Documentation](README.en.md) · [简体中文](classic-development.md)

Choose a complete task a student can perform with the original book. Record each comparison in the [interface audit](classic-ui-audit.en.md). Keep sample-specific variables and answers in fixtures, examples and tests.

## From exercise to regression test

1. Pick a [workbook entry](cheatsheet-plan.en.md) or [textbook exercise](textbook.en.md). Record the figure, data version, inputs, weights and expected output. Identify which figures show separate windows and which show conditional panels.
2. Perform the operation on a copy of the same dataset in classic GeoDa. Check the layer, fields and row count, toolbar order, tooltip, menu and context menu. Observe empty state, defaults, enablement, confirmation, cancellation and reopening. Label source-only and screenshot-only observations.
3. Write the expected state change first. Starting a movie with two existing maps should add one controller and zero maps. Assert counts, focus, parent availability, keys, values and unchanged state.
4. Prioritize incorrect selections, calculations and lost work. Share commands, state and controls where possible. Update both native hit regions and rendering for changes to native maps. Keep statistical decisions in Rust.
5. Repeat the controls on both hosts. Check native window identity and drawing, browser sizing, popups and hidden panels. Use [automation](map-tools.en.md) to inspect actual fields, class counts and keys. Verify rejection of stale writes.
6. Check ties, nulls, isolates, membership and numerical tolerances against independent references. Record seeds and permutation rules. Save a [project](projects.en.md), close and reopen. Restore state without replaying exports, edits or animations.
7. Record what the test actually observed. Separate opening, interaction, numerical agreement and recovery. Keep a failing control for each fix and repeat affected paths.

## Interaction conventions

Keep project and launch commands on the main toolbar. Put variables, palettes, legends and local options in their own windows. Ordinary maps can be arranged side by side. Conditional maps use panels. Closing one window preserves the others. A spatial layer opens its table on demand. A table-only source shows it immediately.

## Review template

| Item | Record |
|---|---|
| Source | Audit number, chapter, figure, build, sample, fields and parameters |
| Expected change | Starting windows, camera and selection, expected new windows and preserved state |
| Classic evidence | Direct operation, observation or source reference |
| Next behavior | Defaults, output, cancellation, recovery and intentional differences |
| Checks | Desktop, web, MCP, WebMCP, independent calculation and reopening, each with pass, fail or untested |
| Follow-up | Missing branches, impact, test commands, screenshots and evidence paths |

For packages also test empty startup, independent charts, every listed teaching project, cross-host saving and failed offline updates.
