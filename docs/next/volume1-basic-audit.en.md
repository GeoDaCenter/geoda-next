# Volume I · Data, maps and exploration

[Documentation](README.en.md) · [简体中文](volume1-basic-audit.md)

The original review of chapters 1–7 used archived batches 17–112. The chapter links below open the current English exercises, expected values, section numbers and reports. Distinguish a value printed in the book from an independent calculation, a classic source comparison and a successful round trip.

## What to verify

| Chapter | Exercise and expected result | Check separately |
|---|---|---|
| [1 · Orientation](textbook.en.md#v1-c1) | Open Chicago CCA Profiles, find 77 rows and follow Douglas, key 35, through other windows. | [Toolbar order](results/book31/book31.json) and [sample fingerprints](results/book17/book17.json) cover different claims. |
| [2 · Tables](textbook.en.md#v1-c2) | Filter 1,412 carjackings to 207 November records. Check sorted keys, calculated fields, joins and undo. | To reread a file choose **Import Encoded CSV**. To repair existing text use **Encode** and inspect the preview. |
| [3 · Geometry](textbook.en.md#v1-c3) | Dissolve 77 Chicago areas into nine districts. Check 2020 population totals against 2,708,500. | Preserve original units and CRS. Compare geometry and membership independently. |
| [4 · Thematic maps](textbook.en.md#v1-c4) | For Ceará housing use five natural-break classes. Classic GeoDa gives 13/41/69/55/6. Exact Jenks gives 9/36/66/67/6. | Keep the six highest records selected through zoom and export. Record which classifier was used. |
| [5 · Categorical maps](textbook.en.md#v1-c5) | Compare `zika_d` and `mic_d` on two maps. Both equal one for 17 municipalities. Try the cartogram and movie. | Check tied thresholds, cumulative selection and paused restoration. |
| [6 · Rates](textbook.en.md#v1-c6) | Compare raw and smoothed rates with the same events and population. | Distinguish rate values, class IDs and the weights used for smoothing. |
| [7 · Exploration](textbook.en.md#v1-c7) | Open Oaxaca’s seven-bin histogram and select a bar. Compare selected and remaining fits in a scatter plot. | Check ties, missing values and the actual IDs after sorting. |

The seven initial samples contained 1,412 carjackings, 184 Ceará municipalities, 570 Oaxaca municipalities, 261 banks, 77 community areas, 791 Chicago SDOH records and 300 spiral points. A matching count can hide a changed key. Use the [section catalog](../../tests/lessons/sections.json) and the linked report's `checks` to see which cases were exercised. Continue to [chapters 8–20](volume1-advanced-audit.en.md).
