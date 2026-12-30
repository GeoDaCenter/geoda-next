# Chapter exercises and answer checks

[Documentation](README.en.md) · [简体中文](lessons.md)

Open **Help → Classroom Exercises** on desktop or **Sample Data → Classroom Exercises** on the web. Choose English and search by chapter, method or sample. Try the steps before expanding the answer. The [current index](textbook.en.md) covers 21 chapters of [Volume I](https://lanselin.github.io/introbook_vol1/) and 12 of [Volume II](https://lanselin.github.io/introbook_vol2/).

## Three problems for discussion

- **I.9** Align SIDS NC observations by FIPS. Divide deaths by births and multiply by 1,000 in each period. Of 100 counties, 47 increase, four tie and 49 decrease. Why does the pooled rate differ from the mean county rate?
- **I.20** Use the synthetic double spiral with radius 0.16 and a four-point minimum including the observation itself. Connecting only core points gives groups of 131 and 138 and leaves 31 unassigned. What changes if border points join?
- **II.12** Compare three Chicago groups from Ward and K Means. Of 2,926 unordered pairs, 40 disagree. The adjusted Rand index is 0.97063667. Relabel one partition and verify that the score stays fixed.

## Reproduce the original baseline

The [catalog](../../tests/lessons/catalog.json) records data, instructions, expected values and limits. At M7, 11 chapters used UI evidence, three used [Rust examples](../../crates/core/examples/lessons.rs) and 19 used [supplemental calculations](../../tests/lessons/lab.py). Each check covers a specific exercise. Later [M9](m9-chapter-walkthroughs.en.md), [M10](m10-advanced-exercises.en.md), [M11](m11-large-samples.en.md) and [M12](m12-brushing-and-clustering.en.md) extended that coverage.

For the original check, set `GEODA_RESULTS` to one complete integration run containing the verification, M3–M5, teaching and both model reports. Use an unused output filename.

```sh
python3 tests/lessons/check.py "$GEODA_RESULTS"
node tools/classroom.mts runs/verified-lessons.html "$GEODA_RESULTS/lessons.json"
```

Compare the [measured values](results/m7/lessons.json) and [navigation checks](results/m7/guide.json). For all archived textbook batches use `npm run test:book:replay`.
