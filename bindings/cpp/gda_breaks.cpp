// Optional replacement for the six gda_data.cpp break functions. Compile
// against the consuming libgeoda's own headers and link geoda_bindings.
#include <algorithm>
#include <limits>
#include <stdexcept>
#include <string>
#include <vector>
#include "gda_data.h"
#include "../native/geoda.h"

namespace {
using Values = std::vector<double>;
using Mask = std::vector<bool>;

Values cuts(int32_t method, int32_t k, const Values& data, const Mask& mask) {
    if (k < 2 || k > 256 || data.empty() || data.size() > INT32_MAX ||
        (!mask.empty() && mask.size() != data.size()))
        throw std::invalid_argument("Invalid class count, column or missing mask");
    const int32_t n = static_cast<int32_t>(data.size());
    int32_t length = k - 1;
    Values missing, result(length);
    if (!mask.empty()) {
        missing = data;
        for (int32_t i = 0; i < n; ++i)
            if (mask[i]) missing[i] = std::numeric_limits<double>::quiet_NaN();
    }
    geoda_breaks_v1(&method, &k, (mask.empty() ? data : missing).data(),
                    &n, result.data(), &length);
    if (length < 0)
        throw std::invalid_argument("Cannot calculate breaks (GeoDa status " +
                                    std::to_string(length) + ")");
    result.resize(length);
    return result;
}
}

Values gda_quantilebreaks(int k, const Values& data, const Mask& mask) {
    return cuts(GEODA_QUANTILE, k, data, mask);
}
Values gda_naturalbreaks(int k, const Values& data, const Mask& mask) {
    return cuts(GEODA_NATURAL, k, data, mask);
}
Values gda_hinge15breaks(const Values& data, const Mask& mask) {
    return cuts(GEODA_HINGE15, 6, data, mask);
}
Values gda_hinge30breaks(const Values& data, const Mask& mask) {
    return cuts(GEODA_HINGE30, 6, data, mask);
}
Values gda_percentilebreaks(const Values& data, const Mask& mask) {
    return cuts(GEODA_PERCENTILE, 6, data, mask);
}
Values gda_stddevbreaks(const Values& data, const Mask& mask) {
    return cuts(GEODA_STDDEV, 6, data, mask);
}
