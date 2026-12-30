# M2 · Continuous brushing, memory and recovery

[Documentation](README.en.md) · [简体中文](continuous.md)

[Results](results/m2.json) · [Interactive timeline](timeline.html) · [Restored project](results/m3-restored.json)

The [sampler](../../tools/sustained.py) replayed 3,600 scheduled inputs in 60 seconds on 100,000 synthetic points. Three paired runs alternated the starting host on the same Apple M2 Max. Each host displayed a map, scatter plot, histogram and table. Six warmups and import were excluded.

| Median across rounds | Desktop | Web |
|---|---:|---:|
| P50 latency in ms | 6.835 | 8.867 |
| P95 latency in ms | 7.508 | 10.000 |
| Active process footprint in MiB | 414.46 | 593.97 |
| Final selected rows | 81,689 | 81,689 |

Latency runs from scheduled input to the later of GPU queue completion and table update. A coalesced input waits for the next complete update. Physical mouse and display latency were outside scope. The browser figure includes Chrome. Subtracting the paired blank profile gave a median increase of 437.21 MiB. This figure includes more than Wasm allocations.

Each update checked the count and an ordered 32-bit fingerprint. Final checks compared all slots, eight bins and three OLS fits. The selected slope was 0.2248041990477553. See [Guerry parity](parity.en.md) for the separate real-data checks.

## Recover a session

The [web worker](../../apps/web/worker.ts) computes hits and results. The [client queue](../../apps/web/client.ts) coalesces pending previews while preserving end, cancel and file changes. On worker restart, restore confirmed state and discard unfinished drags and old history. The tests also exercised lost devices, a missing WebGPU adapter and native device recreation.

Use `npm run test:continuous` for a paired development run. The original three-pair criteria required P95 ≤ 50 ms on desktop and ≤ 33 ms on web, with final confirmation within 100 ms. For capacity testing see [M6](m6-teaching-preview.en.md) and [M8](m8-rendering.en.md).
