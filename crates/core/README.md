# GeoDa plot core

[Documentation](../../docs/next/README.en.md) · [Architecture](../../docs/next/architecture.en.md)

The native application and the WebAssembly worker use the same Rust code.
Start with [Data::study and Spec](src/study.rs) to trace a study request.
For edits to a layer or a saved project, start with [project.rs](src/project.rs).

A **slot** is a row's position in the source dataset. Sorting a table changes the
display order. Selections, weights and analysis outputs still refer to source
slots. When a calculation skips missing values, follow the mapping back to those
slots before interpreting its output.

## Find a calculation

| Task | Entry points |
| --- | --- |
| Import data or edit columns | [Dataset](src/dataset.rs), [column edits](src/dataset/column_edits.rs), [time groups](src/time_groups.rs) |
| Create shapes or compare maps | [Shape tools](src/dataset/shape_tools.rs), [planar geometry](src/dataset/planar_geometry.rs), [map comparison](src/dataset/statistical_maps/comparison.rs) |
| Change the map or selection | [Classification profiles](src/classification_profiles.rs), [map style](src/theme/map_style.rs), [navigation](src/map_navigation.rs), [brushing](src/brushing.rs), [layer associations](src/layer_associations.rs) |
| Build or apply spatial weights | [Weights manager](src/weights_manager.rs), [distance search](src/distance_search.rs), [kernels and lags](src/spatial_calculations.rs) |
| Inspect spatial autocorrelation | [Global Moran](src/global_moran.rs), [inference](src/global_moran/inference.rs), [local statistics and maps](src/lisa.rs), [correlograms](src/distance_pairs.rs) |
| Compare distributions or relationships | [Distributions](src/distributions.rs), [mean comparisons](src/mean_comparison.rs), [scatter plots](src/scatter_plot.rs), [scatter matrix](src/scatter_matrix.rs), [multivariate plots](src/multivariate_plots.rs) |
| Cluster observations | [Clustering](src/cluster.rs), [density](src/cluster/density.rs), [regionalization](src/cluster/regionalization.rs), [partition validation](src/cluster/partition_validation.rs) |
| Trace an iterative method | [PAM swaps](src/lesson_cluster/pam/swap_steps.rs), [AZP annealing](src/azp/simulated_annealing.rs), [spectral eigenmodes](src/spectral/eigenmodes.rs), [t-SNE forces](src/tsne/repulsive_forces.rs) |

For example, follow a local Moran request from [the weights manager](src/weights_manager.rs)
to [the action handler](src/lisa/actions.rs), then inspect [the statistic](src/lisa/local_statistics.rs)
and [the permutation stream](src/lisa/permutations.rs). The order of draws matters
for reproducing results with a fixed seed.

## Run a focused check

Run these commands from the repository root. The first selects unit tests by
module path. The second runs a standalone [integration test](tests/local_statistics.rs).

```sh
cargo test --locked -p geoda-plot-core --lib lisa::
cargo test --locked -p geoda-plot-core --test local_statistics
```

### Cargo target changes

| Previous example | Current example | Inputs |
| --- | --- | --- |
| `arrow13` | [`arrow_axes`](examples/arrow_axes.rs) | GeoJSON path and optional IPC output path |
| `batch14` | [`arrow_batch_export`](examples/arrow_batch_export.rs) | GeoJSON path and required IPC output path |
| `themes18` | [`theme_commands`](examples/theme_commands.rs) | JSON command array on standard input |

Use the file stem in [tests](tests/) for a Cargo `--test` target. For example,
`--test weights22` is now `--test weights_manager`. Existing public Rust import
paths remain available through aliases in [lib.rs](src/lib.rs) and
[dataset.rs](src/dataset.rs). The saved project keys, command identifiers and
reference fixture names still use their original spelling.
