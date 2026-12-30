# M10 · Advanced classroom experiments

[Documentation](README.en.md) · [简体中文](m10-advanced-exercises.md)

Use `npm run test:advanced` for the 18 focused examples. The [report](results/m10/m10.json) compares both hosts and classic calculations. See [performance results](results/m10/performance.json) separately.

## Volume I, chapter 6

Open SIDS NC. Compare `sid74/bir74` and `sid79/bir79` using excess risk, [empirical Bayes](results/m10/eb.png), spatial rate and [spatial empirical Bayes](results/m10/spatialeb.png). In each of the eight cases, selecting the first group highlighted 25 rows. Maximum absolute error against the recorded reference was zero. Check [desktop](results/m10/native-rates.json) and [web](results/m10/web-rates.json) for row-level results.

## Volume II, chapters 4, 8 and 11

| Chicago exercise | Settings and checks |
|---|---|
| [t-SNE](results/m10/tsne.png) | Use perplexity 5, theta 0, learning rate 8, 400 iterations and seed 12345. Both KL values rounded to 0.183045. At perplexity 15 and learning rate 200 the trajectories diverged. |
| [Spectral](results/m10/spectral.png) | Compare kNN 8, Gaussian σ 0.75 and mutual 14. Group sizes were 37/27/13, 27/25/13/12 and 60/17. All 77 memberships matched per case. |
| [AZP](results/m10/azp.png) | With Queen and seed 12345 the four regions had 34/18/17/8 members. Within-group sum of squares fell from 107.10308 to 95.24380. Compare Rook, tabu search and simulated annealing. |

The three t-SNE, three spectral and four AZP runs complete the 18 cases. Preserve seeds and stopping conditions. [M11](m11-large-samples.en.md) revisited larger inputs and [M12](m12-brushing-and-clustering.en.md) tested exact coordinate reproduction on specific fixtures.
