# Return a private set of functions with the same signatures as rgeoda.
# A DLL-specific lookup avoids resolving symbols from another loaded package.
geoda_breaks <- function(library) {
  dll <- dyn.load(normalizePath(library, mustWork = TRUE), local = TRUE)
  symbol <- getNativeSymbolInfo("geoda_breaks_v1", PACKAGE = dll)
  cuts <- function(method, k, df) {
    if (!is.data.frame(df) || !ncol(df) || !is.numeric(df[[1L]]) ||
        !nrow(df) || nrow(df) > .Machine$integer.max)
      stop("Expected a data.frame with a numeric first column")
    if (!is.numeric(k) || length(k) != 1L || !is.finite(k) ||
        k != floor(k) || k < 2L || k > 256L)
      stop("Expected 2 to 256 classes")
    result <- .C(symbol, as.integer(method), as.integer(k), as.double(df[[1L]]),
                 as.integer(nrow(df)), out = double(k - 1L),
                 count = as.integer(k - 1L), NAOK = TRUE)
    if (result$count < 0L)
      stop(sprintf("Cannot calculate breaks (GeoDa status %d)", result$count))
    result$out[seq_len(result$count)]
  }
  list(
    quantile_breaks = function(k, df) cuts(1L, k, df),
    natural_breaks = function(k, df) cuts(2L, k, df),
    hinge15_breaks = function(df) cuts(3L, 6L, df),
    hinge30_breaks = function(df) cuts(4L, 6L, df),
    percentile_breaks = function(df) cuts(5L, 6L, df),
    stddev_breaks = function(df) cuts(6L, 6L, df),
    equal_breaks = function(k, df) cuts(7L, k, df)
  )
}
