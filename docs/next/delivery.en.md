# Delivery plan and migration

[Documentation](README.en.md) · [简体中文](delivery.md)

The [interactive board](board.en.html) describes the M0–M6 design proposal. Filter by stage and owner to see dependencies and deliverables. For current build commands see the [project home](../../README.md).

## Reproduce a comparison

Keep classic GeoDa and GeoDa Next in sibling checkouts. Build Next independently using its own lockfiles. Store fixtures, screenshots and measurements in separate run directories. Compare behavior and numbers against classic GeoDa and performance against the fourth rendering prototype.

1. Record commits, uncommitted source changes, input order, file and binary hashes, build flags, toolchains, GPU and scale. A commit alone cannot reproduce a modified prototype.
2. Review the [import manifest](../import.json) for paths, assets and licenses. Exclude old binaries, caches, projects and credentials.
3. Build in a clean copy without classic GeoDa. Run the same read-only fixtures through each host. Compare row keys, output values and visible behavior. Preserve the first failing action.
4. Pair performance runs on the same machine. Keep historical measurements separate. See [verification](verification.en.md) for sampling and invalid runs.

The [reference script](reference.py) records selected working files. The original local overlay contained 64 NativeRendering files and four edited classic files. Verify it only if you have the archive. Choose an unused path for a new snapshot.

```sh
python3 docs/next/reference.py ../geoda ../geoda/build/next-reference/4052f761-overlay.zip --verify
python3 docs/next/reference.py ../geoda runs/new-overlay.zip
```

## Responsibilities and handoff

The lead owns contracts, hosts, independent reference tests and acceptance. A owns data and statistics, B owns rendering and picking, and C owns interaction. The [plan](work.json) assigns directories and prerequisites. [English labels](work.en.json) use the same IDs.

Freeze expected outputs first. A supplies a five-row fixture with missing values and duplicate IDs. B supplies boundary and pixel tests. C exercises empty, disconnected and incompatible sessions. Verify all four selection sources on Guerry and measure capacity with Points. Continue to files, weights, models and packaging with evidence from the preceding stage.

Record changed paths, interface versions, fixtures, commands, results, remaining risks and rollback steps. Repeat affected host checks when contracts change. Review release, switching defaults and retirement of old workflows separately.
