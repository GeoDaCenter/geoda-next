"""Regenerate the §8.3 bubble radius fixture from the pinned GeoDa sources."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
from rates import original, REV, ROOT


def generate():
    raw = (ROOT / 'assets/demo/Oaxaca.geojson').read_bytes()
    z = [f['properties']['pepov_20'] for f in json.loads(raw)['features']]
    source = original('Explore/ScatterNewPlotView.cpp').decode()
    utils = original('GenUtils.cpp').decode()
    start = source.index('const double pi =', source.index('selectable_shps_type = circles;'))
    constants = source[start:source.index('wxRealPoint pt;', start)]
    start = source.index('double z = (Z[i] - statsZ.mean)', start)
    expression = source[start:source.index('pt.x =', start)]
    start = utils.index('void SampleStatistics::CalculateFromSample(const std::vector<double>& data)\n')
    function = utils[start:utils.index('\n}',start)+2].replace('SampleStatistics::','')
    code = """
#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <numeric>
#include <vector>
struct Sample {
    int sample_size;
    double min, max, mean, var_without_bessel, sd_without_bessel, var_with_bessel, sd_with_bessel;
    static void CalcMinMax(const std::vector<double>& d, double& a, double& b) {
        auto p = std::minmax_element(d.begin(), d.end());
        a = *p.first; b = *p.second;
    }
    static double CalcMean(const std::vector<double>& d) {
        return std::accumulate(d.begin(),d.end(),0.) / d.size();
    }
""" + function + """
};
int main() {
    std::vector<double> Z;
    for(double v;std::cin>>v;) Z.push_back(v);
    Sample statsZ;
    statsZ.CalculateFromSample(Z);
""" + constants + """
    for(size_t i=0;i<Z.size();i++) {
""" + expression + """
        std::cout<<std::setprecision(17)<<r<<" ";
    }
}
"""
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(['clang++','-std=c++17','-ffp-contract=off','-x','c++','-','-o','radius'],
                       input=code, cwd=temp, text=True, check=True)
        radii = subprocess.check_output(['./radius'],cwd=temp,input=' '.join(map(str,z)),text=True)
    values = list(map(float,radii.split()))
    assert len(values)==len(z)==570
    return dict(revision=REV,fixture=hashlib.sha256(raw).hexdigest(),
                source=hashlib.sha256(code.encode()).hexdigest(),field='pepov_20',radii=values)


if __name__=='__main__':
    print(json.dumps(generate(),indent=2,allow_nan=False))
