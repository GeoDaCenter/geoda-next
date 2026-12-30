"""Rebuild the Oaxaca PCP reference with GeoDa's actual sample statistics."""
import hashlib
import json
import subprocess
import tempfile
from rates import original, REV, ROOT


def generate():
    raw=(ROOT/'assets/demo/Oaxaca.geojson').read_bytes()
    rows=[r['properties'] for r in json.loads(raw)['features']]
    fields=['peduc_20','pserv_20','pepov_20','pss_20']
    view=original('Explore/PCPNewView.cpp').decode()
    source=original('GenUtils.cpp').decode()
    assert 'sd_with_bessel' in view
    def extract(name):
        start=source.index('SampleStatistics::'+name+'(const std::vector<double>& data'+(',' if name=='CalcMinMax' else ')'))
        return source[start:source.index('\n}',start)+2].replace('SampleStatistics::','')
    code="""
#include <cmath>
#include <vector>
#include <iostream>
#include <iomanip>
struct Sample {
    int sample_size;
    double min,max,mean,var_without_bessel,sd_without_bessel,var_with_bessel,sd_with_bessel;
    void """+extract('CalcMinMax')+"""
    double """+extract('CalcMean')+"""
    void """+extract('CalculateFromSample')+"""
};
int main(){
    Sample sample;
    std::vector<double> column;
    for(double value;std::cin>>value;) column.push_back(value);
    sample.CalculateFromSample(column);
    std::cout<<std::setprecision(17)<<sample.min<<" "<<sample.max<<" "<<sample.mean<<" "<<sample.sd_with_bessel;
}
"""
    axes={}
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(['clang++','-std=c++17','-ffp-contract=off','-x','c++','-','-o','pcp'],
                       cwd=folder,text=True,input=code,check=True)
        for field in fields:
            values=[v[field] for v in rows]
            assert len(values)==570 and None not in values
            terms=subprocess.check_output(['./pcp'],cwd=folder,text=True,input=' '.join(map(str,values)))
            axes[field]=list(map(float,terms.split()))
    return dict(revision=REV,fixture=hashlib.sha256(raw).hexdigest(),
                source=hashlib.sha256(code.encode()).hexdigest(),axes=axes)


if __name__=='__main__':
    print(json.dumps(generate(),indent=2,allow_nan=False))
