# M6 · Teaching compatibility and the local candidate

[Documentation](README.en.md) · [简体中文](m6-teaching-preview.md)

[Teaching checks](results/teaching.json) · [Window timings](results/multi.json) · [Candidate report](results/m6.json)

M6 compared the [Chicago workflows](models.en.md) with the [classic interface inventory](../../tests/reference/legacy-ui.json). The [spatial model](results/ml-scale.json) and [cluster](results/cluster-scale.json) runs measured 100,000-row calculations separately from interaction latency.

## Read the window test

Three paired runs on the M2 Max used 100,000 [seeded points](../../tools/points.py), six warmups and 60 seconds of brushing at 60 Hz. The first host alternated. Each host received 10,800 scheduled inputs across the three rounds.

| Host | Delivered / coalesced | Median round P95 | Median active memory | Peak |
|---|---:|---:|---:|---:|
| Desktop | 9,974 / 826 | 40.019 ms | 563.91 MiB | 588.19 MiB |
| Web | 10,800 / 0 | 17.633 ms | 903.23 MiB | 1,079.43 MiB |

Queue and table completion measure application work. See [M2](continuous.en.md) for the timing method and [M7](m7-classroom.en.md) for the paired layout comparison.

## Candidate checks

Review the [Mac package](results/mac.json), [offline recovery](results/offline.json) and [pilot script](results/pilot.json) independently. These were local trials. Consult the [Teaching Preview](teaching-preview.en.md) for distribution limits.

A planned foreground run uses `GEODA_ALLOW_24_WINDOWS=1 npm run test:m6`. To repeat just the three window pairs use `GEODA_ALLOW_24_WINDOWS=1 npm run test:multi`. Check the [display requirements](../../README.md#tests-and-benchmarks) first.
