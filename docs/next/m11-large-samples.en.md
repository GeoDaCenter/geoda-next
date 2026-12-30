# M11 · Larger samples and reference differences

[Documentation](README.en.md) · [简体中文](m11-large-samples.md)

Run `npm run test:advanced11` for [13 additional experiments](results/m11/m11.json). The [earlier 18 cases](results/m11/m10.json) were also checked.

| Chapter | Exercise | Check |
|---|---|---|
| I.21 | Guerry → [Inference Settings](results/m11/fdr-inference.png) | Compare 999 and 9,999 permutations for Litercy and MainCty. Compare FDR with unadjusted results. |
| II.4 | US Homicides, 1980 and 1990 → [t-SNE](results/m11/panel-tsne.png) | Use hr, ue and rd. Compare learning rates 12 and 200. Include year in row identity. |
| II.7 | Chicago → [K Medoids](results/m11/medoids-pam.png) | Compare three and four groups, BUILD initialization and Fast Swap. Locate each medoid in the table. |
| II.8 | Populated Places → [Spectral](results/m11/places-spectral.png) | Compare kNN 16, mutual 32 and 128 and Gaussian σ 0.75. Inspect sizes and normalized cut. |
| II.11 | Chicago → [AZP](results/m11/medoids-azp.png) | Supply initial regions and check connectivity. Repeat on [US counties](results/m11/counties-azp.png). |

## Scope of the measurements

The 6,170-row county panel at learning rate 200 and 500 iterations differed from the classic result by up to 7.69848 in point distance and 45 IDs in a half-plane selection. Geometry-sensitive comparisons require the later [M12 tests](m12-brushing-and-clustering.en.md). A similar quality metric alone cannot establish identical coordinates.

The [spectral scaling test](results/m11/spectral-scale.json) used 100,000 synthetic points and kNN 16. It produced groups of 35,923, 34,498 and 29,579. Real-data runs covered 1,251 places, 3,085 counties for AZP and 77 areas for FastPAM. Dense and sparse methods have different limits.

The [invalid run](results/m11/supplement.json) recorded a change in Chrome visibility. The [replacement run](results/m11/performance.json) delivered all 10,800 inputs per host. See the [M12 entry test](results/m11/m12-start.json).
