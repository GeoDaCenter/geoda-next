args <- commandArgs(TRUE)
source("bindings/R/geoda_next.R")
api <- geoda_breaks(args[1])
legacy <- nzchar(Sys.getenv("GEODA_LEGACY"))
cases <- readLines(args[2])
older <- 0
for (line in cases) {
  row <- strsplit(line, "\t")[[1L]]
  method <- paste0(row[2], "_breaks")
  values <- scan(text = row[4], sep = ",", quiet = TRUE)
  expected <- scan(text = row[5], sep = ",", quiet = TRUE)
  input <- list(df = data.frame(x = values))
  if (row[2] %in% c("quantile", "natural", "equal")) input$k <- as.integer(row[3])
  actual <- do.call(api[[method]], input)
  close <- function(a,b,tol) length(a) == length(b) && all(abs(a-b) <= tol * pmax(1,abs(b)))
  if (!close(actual, expected, 2e-15)) stop(row[1], " inconsistent with the map")
  if (legacy && !(row[2] %in% c("natural", "equal")) && !anyNA(values)) {
    reference <- do.call(getExportedValue("rgeoda", method), input)
    if (!close(actual, reference, 2e-10)) stop(row[1], " inconsistent with rgeoda")
    older <- older + 1
  }
}
stopifnot(identical(api$quantile_breaks(2, data.frame(x=c(1,NA,NaN,3))), 2),
          length(api$natural_breaks(4, data.frame(x=c(2,2,2)))) == 0L,
          identical(api$natural_breaks(3, data.frame(x=c(1,1,2,3,20,21,23,92,94))), c(20,92)))
for (bad in list(1:5, data.frame(x="value"), data.frame(x=NA_real_), data.frame(x=Inf)))
  stopifnot(inherits(try(api$quantile_breaks(2, bad), silent=TRUE), "try-error"))
cat("PASS R", length(cases), "map classifications,", older, "rgeoda comparisons\n")
