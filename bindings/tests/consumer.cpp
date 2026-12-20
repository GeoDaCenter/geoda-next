#include <cassert>
#include <cmath>
#include <string>
#include "gda_data.h"

int main() {
    const std::vector<double> x = {5,4,1,3,2};
    assert(gda_quantilebreaks(2, x, {})[0]==3);
    assert(gda_quantilebreaks(2, x, {true,false,false,false,false})[0]==2.5);
    assert(gda_naturalbreaks(2, {1,1,2,9,10}, {})[0]==9);
    assert(gda_hinge15breaks(x, {})[0]==-1);
    assert(gda_hinge30breaks(x, {})[4]==10);
    assert(gda_percentilebreaks(x, {})[2]==3);
    assert(std::abs(gda_stddevbreaks(x, {})[3]-3-std::sqrt(2.5))<1e-12);
}
