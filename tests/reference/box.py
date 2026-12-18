"""Run the original HingeStats and six class branches on the same sample."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
REV = json.loads((ROOT/'tests/reference/guerry-legacy.json').read_bytes())['revision']
FILES = ('GenUtils.cpp', 'Explore/CatClassification.cpp')
source = {name: subprocess.check_output(['git','-C',ROOT.parent/'geoda','show',REV+':'+name]) for name in FILES}
stats = source[FILES[0]].decode().split('const std::vector<bool>& data_undef)\n{\n    num_obs = (int)data.size();')
if len(stats)!=2:
    raise ValueError('HingeStats overload changed')
stats = 'num_obs = (int)data.size();'+stats[1].split('min_IQR_ind = -1;',1)[0]
classes = source[FILES[1]].decode()
start = classes.index('int cat_num = 0;\n\t\t\t\tif (val < extreme_lower)')
end = classes.index('cat_data.AppendIdToCategory(t, cat_num, ind);',start)
driver = """
#include <algorithm>
#include <cmath>
#include <iostream>
#include <string>
#include <vector>
using namespace std;
struct HingeStats {
  int num_obs;
  bool is_even_num_obs;
  double Q1,Q2,Q3,Q1_ind,Q2_ind,Q3_ind,min_val,max_val,IQR;
  double extreme_lower_val_15,extreme_lower_val_30,extreme_upper_val_15,extreme_upper_val_30;
  void compute(vector<pair<double,int>> data,vector<bool> data_undef) {
""" + stats + """
  }
};
int main(){
  HingeStats hinge_stats[1]; int t=0; string k; double x;
  vector<pair<double,int>> data; vector<string> keys;
  while(cin>>k>>x){data.push_back({x,keys.size()});keys.push_back(k);}
  sort(data.begin(),data.end());
  hinge_stats[0].compute(data,vector<bool>(data.size(),false));
  for(int m:{15,30}) {
    auto a=hinge_stats[0];
    double extreme_lower=m==15?a.extreme_lower_val_15:a.extreme_lower_val_30;
    double extreme_upper=m==15?a.extreme_upper_val_15:a.extreme_upper_val_30;
    cout<<extreme_lower<<" "<<a.Q1<<" "<<a.Q2<<" "<<a.Q3<<" "<<extreme_upper<<endl;
    for(auto obs:data) {
      auto val=obs.first;
""" + classes[start:end] + """
      cout<<keys[obs.second]<<" "<<cat_num<<endl;
    }
  }
}
"""
fixture = (ROOT/'assets/demo/Guerry.geojson').read_bytes()
rows = [f['properties'] for f in json.loads(fixture)['features']]
raw = ''.join(f"{r['CODE_DE']} {r['Donatns']}\n" for r in rows)
with tempfile.TemporaryDirectory() as work:
    exe = Path(work)/'box'
    subprocess.run(['c++','-std=c++17','-x','c++','-','-o',exe],input=driver.encode(),check=True)
    lines = subprocess.check_output([exe],input=raw.encode()).decode().splitlines()
cases = {}
for index, key in enumerate(('1.5','3')):
    offset = index*(len(rows)+1)
    ids = {k:int(c) for k,c in [s.split() for s in lines[offset+1:offset+len(rows)+1]]}
    if len(ids)!=len(rows):
        raise ValueError('Missing observations')
    cases[key] = dict(breaks=list(map(int,lines[offset].split())),classes=ids)
print(json.dumps(dict(revision=REV,files={k:sha256(v).hexdigest() for k,v in source.items()},
    method='HingeStats and six Box Map branches extracted from GeoDa C++ on Guerry Donatns',
    fixture=sha256(fixture).hexdigest(),cases=cases),indent=2,sort_keys=True))
