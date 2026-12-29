# Shared classification backend

[Documentation](../docs/next/README.en.md) · [Rust core](../crates/core/README.md)

GeoDa Next's Desktop core and Wasm engine link [geoda-statistics](../crates/statistics/src/lib.rs).
The optional [native library](native/src/lib.rs) links the same Rust code. It
owns no session, GUI, files or global data. Python, R and C++ callers supply
one column at a time and own their output memory. The C entry point is
versioned and listed in [geoda.h](native/geoda.h).

Build with `bash tools/cargo.sh build --release --locked -p geoda-bindings`.
The examples below use macOS. On Linux use `libgeoda_bindings.so`.

```python
from bindings.python.geoda_next import GeoDaBreaks
geo = GeoDaBreaks("target/release/libgeoda_bindings.dylib")
geo.quantile_breaks(4, [1, 2, 3, 4])  # (1.5, 2.5, 3.5)
```

```r
source("bindings/R/geoda_next.R")
geo <- geoda_breaks("target/release/libgeoda_bindings.dylib")
geo$quantile_breaks(4, data.frame(x=1:4))  # 1.5 2.5 3.5
```

Both use the existing language-specific argument order. Python accepts
`undefs` and returns tuples. R reads the first numeric column of a data frame.
The adapters are local prototypes. Installing these files does not update
the published packages.

| Function | Treatment |
|---|---|
| quantile_breaks | Interpolate centered ranks. Keep tied cut points. |
| hinge15_breaks, hinge30_breaks | Include the middle item in both halves for an odd sample. |
| percentile_breaks | Use the 1st, 10th, 50th, 90th and 99th percentiles. |
| stddev_breaks | Sample standard deviation with Bessel correction. |
| natural_breaks | Deterministic weighted Fisher–Jenks. Each cut gives the first value of the upper interval. The legacy random search can return different cuts. |
| equal_breaks | Additional API for equal intervals. |

Missing values (None, NA, NaN or a true mask entry) are excluded. Infinity
and an empty usable column are errors. Some historical C++ functions sort
the entire vector despite receiving an undefined mask. The compatibility
tests therefore compare finite columns independently and check the new
missing-data contract using explicit cases. A map can collapse a constant
column to a single class even when the raw quantiles coincide.

## Verification

After preparing the demo data, run `npm run test:bindings` with Node, Python
and R available. The test executes actual native and Wasm map recipes on
Guerry, Oaxaca, Ceará and Italy Banks. It checks every returned cut in both
languages. `NYC_GEOJSON` can point to the original nyc.geojson from the
[NYC sample](https://geodacenter.github.io/data-and-lab/nyc/). This adds the
three custom household size legends in [Workbook 3c](https://geodacenter.github.io/workbook/3c_spacetime/lab3c.html).

Set `GEODA_LEGACY=1` to also compare the five deterministic operations with
an installed rgeoda and pygeoda. Choose the interpreter with `PYTHON`.
Optional positional arguments are include directories containing the original
gda_data.h for a C++ consumer test. For example,

```sh
GEODA_LEGACY=1 npm run test:bindings -- ../pygeoda/libgeoda ../rgeoda/src/libgeoda
```

## Adoption in the language packages

1. Pin the same statistics and ABI version for each release. Build one
   static library for each target from this source. Keep the public Python
   and R signatures and their existing vector conversion code.
2. For the SWIG and Rcpp paths, build [the C++ adapter](cpp/gda_breaks.cpp)
   against each package's gda_data.h. Exclude just the six corresponding
   definitions in gda_data.cpp when enabling this backend. Link exactly one
   implementation per symbol. Route invalid arguments through the host's
   exception handling before enabling this switch for published wheels or R
   packages. Keep legacy methods available until numerical policy is agreed.
3. Verify wheel, source package and installed R package builds separately on
   macOS, Linux and Windows. No production packaging changes are included here.
4. Next share row-keyed weights and spatial lags, then global and local
   statistics, permutation seeds, clustering and regression. Compare isolates,
   missing observations, index bases and tie rules on fixed fixtures before
   switching each public function. Keep file parsing, language type conversion,
   plotting, and project editing outside the numeric kernels.
