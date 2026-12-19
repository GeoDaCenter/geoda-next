"""Compile the original Table Calculator operations on the two Chicago fixtures."""
import datetime
import hashlib
import json
import re
import subprocess
import tempfile
from rates import original, REV, ROOT


def generate():
    base=ROOT/'assets/demo'
    datasets={name:(base/(name+'.geojson')).read_bytes() for name in ('ChicagoCCA','Carjackings')}
    data={name:json.loads(raw)['features'] for name,raw in datasets.items()}
    util=original('GenUtils.cpp').decode()
    univariate=original('DialogTools/FieldNewCalcUniDlg.cpp').decode()
    dates=original('DialogTools/FieldNewCalcDateTimeDlg.cpp').decode()
    methods=['DeviationFromMean','StandardizeData','MeanAbsoluteDeviation','RangeAdjust','RangeStandardize']
    calls=[]
    code="""
#include <vector>
#include <cmath>
#include <cfloat>
#include <iostream>
#include <iomanip>
namespace GenUtils {
"""
    for i,name in enumerate(methods):
        extra=', r_undefined' if i>1 else ''
        assert ('GenUtils::'+name+'(r_data'+extra+')') in univariate
        start=util.index(('bool ' if i==1 else 'void ')+'GenUtils::'+name+'(std::vector<double>& data'+(',' if extra else ')'))
        code+=util[start:util.index('\n}',start)+2].replace('GenUtils::'+name,name)+'\n'
        calls.append('r_data=data;GenUtils::'+name+'(r_data'+extra+'); for(double v:r_data)std::cout<<v<<" ";')
    code+="""
}
int main(){
    std::cout<<std::setprecision(17);
    int rows;
    std::cin>>rows;
    std::vector<bool> r_undefined(rows);
    std::vector<double> data(rows),r_data;
    for(auto& v:data)std::cin>>v;
""" + '\n'.join(calls)+"""
    {
        std::cin>>rows;
        std::vector<long long> data(rows),r_data(rows);
        for(auto& v:data)std::cin>>v;
"""
    parts=['Year','Month','Day','Hour','Minute','Second']
    for part in parts:
        body=dates.split('case get_'+part.lower()+'_op:')[1].split('break;')[0]
        assert re.search(r'r_data\[i\] = .*data\[i\]',body)
        code+=body+'\nfor(auto v:r_data)std::cout<<v<<" ";\n'
    code+='}}'
    incomes=[r['properties']['INCPERCAP'] for r in data['ChicagoCCA']]
    packed=[datetime.datetime.strptime(r['properties']['Date'],'%m/%d/%Y %I:%M:%S %p').strftime('%Y%m%d%H%M%S') for r in data['Carjackings']]
    assert len(incomes)==77 and len(packed)==1412
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(['clang++','-std=c++17','-ffp-contract=off','-x','c++','-','-o','calculator'],cwd=folder,text=True,input=code,check=True)
        result=subprocess.check_output(['./calculator'],cwd=folder,text=True,
            input=' '.join(map(str,[77,*incomes,1412,*packed]))).split()
    assert len(result)==77*5+1412*6
    return dict(revision=REV,fixtures={name:hashlib.sha256(raw).hexdigest() for name,raw in datasets.items()},
                source=hashlib.sha256(code.encode()).hexdigest(),
                income={op:list(map(float,result[i*77:i*77+77])) for i,op in enumerate(['center','z','mad','adjust','range'])},
                calendar={p:list(map(int,result[385+i*1412:385+(i+1)*1412])) for i,p in enumerate(parts)})


if __name__=='__main__':
    print(json.dumps(generate(),allow_nan=False,separators=(',',':')))
