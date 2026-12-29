# Volume II · Clustering review

[Documentation](README.en.md) · [简体中文](volume2-audit.md)

The original review through batch 139 covered the book’s 209 numbered entries across 12 chapters. Use the chapter links for English exercise instructions, answers, caveats and report IDs. The [replication notes](volume2-notes.en.md) explain discrepancies that affect interpretation.

## Reading the evidence

A printed answer is limited by the book’s precision. A classic reference covers the specified build and computation. Independent formulas provide a separate numerical check. Matching native and Wasm results demonstrates internal consistency. Compare groups as sets of keys so that a label permutation alone cannot cause a failure.

| Chapter | Exercise | What could change the answer |
|---|---|---|
| [1 · Data](textbook.en.md#v2-c1) | Verify Chicago’s 77 areas and 261 unique ItalyBanks IDs. | Sample version, selected year and field types. |
| [2 · PCA](textbook.en.md#v2-c2) | Standardize ten 2013 bank indicators. Compare SVD, eigenvalues, scores, loadings and mapped components. | Axis signs, eigenvalue cutoff, precision of printed loadings and spatial significance settings. |
| [3 · MDS](textbook.en.md#v2-c3) | Compare classical coordinates and SMACOF with Euclidean and Manhattan distances. Inspect six nearest neighbors. | Tied distances, normalization and denominator for neighborhood overlap. |
| [4 · t-SNE](textbook.en.md#v2-c4) | Compare perplexity, theta, learning rate, neighbor retention and cost. | Initialization, random draws, search order and compiler settings. |
| [5 · Hierarchical](textbook.en.md#v2-c5) | Cut the tree and inspect memberships and sensitivity. | Linkage method, standardization and equal-distance edges. |
| [6 · K Means](textbook.en.md#v2-c6) | Follow the seven-point relocation example, then use Chicago SDOH. Inspect the elbow and saved categories. | Initial centers, transformations, restart count and minimum size. |
| [7 · Medians and medoids](textbook.en.md#v2-c7) | Compare iteration history and PAM swaps. | A medoid must be an observed case. Compare distances using the same metric. |
| [8 · Spectral](textbook.en.md#v2-c8) | Compare two spiral groups using kNN, mutual and Gaussian affinities. | Connectivity and repeated eigenvalues can change the embedding. |
| [9 · Spatial information](textbook.en.md#v2-c9) | Use Ceará to compare coordinates, weights and connectedness repair. | Projection, scale, centroid calculation and relative feature weight. |
| [10 · Constrained trees](textbook.en.md#v2-c10) | Compare SCHC, SKATER and REDCAP in Ceará and Arizona. | Region lower bounds and the remaining feasible tree cuts. |
| [11 · Regional partitioning](textbook.en.md#v2-c11) | Compare AZP, tabu, annealing and max-p. Check every region’s population, contiguity and objective. | Initialization, serial compatibility, candidate order and feasibility. |
| [12 · Validation](textbook.en.md#v2-c12) | Compare pairs of partitions using ARI, information distance, paths and connected components. | The denominator, permutation of labels and identity of the input partition. |

Review differences in §§2.5, 3.5 and 9.2 first because they affect the answers students see. For §§4, 8 and 11 retain separate default and compatibility results. Verify report export and reopening, browser SQL summaries, gap statistics and constrained denominators independently of the classroom example.
