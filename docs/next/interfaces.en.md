# Interfaces and linked selection

[Documentation](README.en.md) · [简体中文](interfaces.md)

The [protocol draft](contracts/protocol.ts) and [selection examples](contracts/selection.test.ts) specify observable behavior for the original design. Check the [core](../../crates/core/src) and host adapters before using a particular wire format.

## Identity and ownership

| Identifier | Lifetime and invariants |
|---|---|
| Session, dataset, epoch | A project opening starts a session. Rebuilding row order or structure invalidates old slots and outstanding commands. |
| RowKey and RowSlot | A key is unique, nonempty and stable within its dataset. Persist an assigned key when the source lacks one. Slots are dense indices within an epoch. Sorting changes the display order. |
| Column, time, layer, view | Separate IDs from names. Track validity, units, time, CRS, geometry offsets and any explicit relation between row domains. |
| Data, selection and order revisions | Advance independently. Tag pages, sort maps and asynchronous results. The draft represents 64-bit counters as decimal strings across JavaScript boundaries. |
| Weights, result and job | Record input order, normalization, islands, method version, seed and missing-value rules. Check the input signature again before publishing a job. |

The data reader supplies immutable snapshots and versioned pages. A view transforms a brush into a deduplicated set of hits. The selection reducer applies the requested operation. A renderer may consume a delta only when its starting revision matches. Otherwise it needs a fresh snapshot. Table actions carry keys. Cross-dataset links require explicit rules for duplicate and unmatched rows.

## One gesture, one undo step

1. **Begin** validates scope, source, base revision and transform. Save the initial mask S₀. A competing writer for this dataset receives a busy response.
2. **Move** accepts increasing sequence numbers and recomputes from S₀ and the current hit set H. Replace yields H, add yields S₀ ∪ H, subtract yields S₀ − H and toggle yields S₀ △ H. Shrinking a rectangle removes transient hits. The final histogram bin includes the maximum.
3. **Preview** publishes one immutable revision to active views when the mask changes. Coalesce intermediate moves. Mark hidden views for refresh. A subscriber paints the new selection without sending it back as another command.
4. **End** evaluates the final position even if an intermediate event was skipped. Always send a final notification. Create one undo record for a changed selection. Cancellation, invalid transforms, loss of focus or closing the source restore S₀ without adding history.
5. **Clear**, **invert** and **undo** are separate transactions. Invert targets the full row domain. Track visible and total counts separately. Rows with invalid geometry remain selectable from the table.

## From input to display

Normalize coordinates once for the current scale and viewport. Tag hit testing, asynchronous summaries, GPU uploads and completion callbacks with the relevant versions. Discard late results. Keep one pending redraw per active target and preserve the final frame. Measure queue completion separately from display presentation.

Use bounded messages and validate capability, request ID, size and schema before dispatch. Limit file reads to approved handles. Deliver progress and cancellation outside the UI thread. On disconnect, abandon outstanding work, negotiate again and fetch current snapshots. Save durable data and analysis settings separately from transient gestures and one-time commands.

```sh
node_modules/.bin/tsc --strict --noEmit --target es2020 --module esnext --moduleResolution bundler docs/next/contracts/*.ts
node --experimental-strip-types docs/next/contracts/selection.test.ts
```

For cross-platform tests see [verification](verification.en.md) and [Guerry results](parity.en.md).
