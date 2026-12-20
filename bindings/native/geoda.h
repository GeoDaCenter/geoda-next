#ifndef GEODA_NEXT_BREAKS_V1_H
#define GEODA_NEXT_BREAKS_V1_H
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
enum geoda_break_method {
  GEODA_QUANTILE=1, GEODA_NATURAL=2, GEODA_HINGE15=3, GEODA_HINGE30=4,
  GEODA_PERCENTILE=5, GEODA_STDDEV=6, GEODA_EQUAL=7
};
/* Caller owns all storage. Input has n doubles, NaN is missing. k is 2..256
   for quantile, natural and equal, and 6 for the remaining methods.
   length is the output capacity on entry and the actual cut count on success.
   Failures leave out unchanged. length becomes -1 for invalid arguments,
   -2 for no data, -3 for a short buffer, -4 for range, -5 for internal error. */
void geoda_breaks_v1(const int32_t *method, const int32_t *k, const double *input,
                     const int32_t *n, double *out, int32_t *length);
#ifdef __cplusplus
}
#endif
#endif
