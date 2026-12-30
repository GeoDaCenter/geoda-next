"""Compile GeoDa's selection, MoveSelectedToTop and ENUMERATE loops, without wx."""
from datetime import datetime
from hashlib import sha256
import json
import subprocess
import tempfile
from rates import original,REV,ROOT


def generate():
    raw=(ROOT/'assets/demo/Carjackings.geojson').read_bytes()
    rows=json.loads(raw)['features']
    query=original('DialogTools/RangeSelectionDlg.cpp').decode().replace('\r','')
    g=original('DataViewer/TableBase.cpp').decode().replace('\r','')
    special=original('DialogTools/FieldNewCalcSpecialDlg.cpp').decode().replace('\r','')
    select=query.split('void RangeSelectionDlg::OnSelRangeClick(',1)[1]
    setup=select[select.index('if (new_select)'):select.index('std::vector<bool> cur_sel')]
    update=select[select.index('bool update_flag = false;'):select.index('if (update_flag)')]
    partition=g.split('void TableBase::MoveSelectedToTop()',1)[1].split('sorting_col = -1;')[0].split('{',1)[1]
    special=special.split('case enumerate:',1)[1]
    rank=special[special.index('std::vector<double> data(n_rows'):special.index('table_int->SetColData')]
    code="""
#include <algorithm>
#include <iostream>
#include <numeric>
#include <set>
#include <vector>
int main(){
    int n;
    std::cin>>n;
    int rows=n,n_rows=n;
    std::vector<int> row_order(n),id(n),month(n),day(n);
    for(int i=0;i<n;i++)std::cin>>id[i]>>month[i]>>day[i];
    std::iota(row_order.begin(),row_order.end(),0);
    auto descending=[&](){std::sort(row_order.begin(),row_order.end(),[&](int i,int j){return id[i]>id[j];});};
    std::vector<bool> hs(n);
    auto range=[&](std::vector<bool>& h,const std::vector<int>& col,int v,bool new_select,bool sub_select){
        bool no_hl=true,append_select=!sub_select;
        """+setup+"""
        std::vector<bool> cur_sel(n);
        for(int i=0;i<n;i++)cur_sel[i]=col[i]==v;
        """+update+"""
        for(int i=0;i<n;i++)if(h[i])std::cout<<id[i]<<" ";
        std::cout<<"\\n";
    };
    auto top=[&](){"""+partition+"""
    };
    auto enumerate=[&](){"""+rank+"""
        for(auto v:data)std::cout<<v<<" ";
        std::cout<<"\\n";
    };
    range(hs,month,11,true,false);
    descending();top();enumerate();
    descending();enumerate();
    auto intersection=hs;
    range(intersection,day,21,false,true);
    range(hs,month,12,false,false);
}
"""
    records=[(f['id'],datetime.strptime(f['properties']['Date'],'%m/%d/%Y %I:%M:%S %p')) for f in rows]
    inputs=str(len(rows))+'\n'+'\n'.join(f'{key} {t.month} {t.day}' for key,t in records)
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(['clang++','-std=c++17','-x','c++','-','-o','table'],cwd=folder,text=True,input=code,check=True)
        output=subprocess.check_output(['./table'],cwd=folder,text=True,input=inputs).splitlines()
    assert list(map(lambda s:len(s.split()),output))==[207,1412,1412,16,356]
    signatures={name:sha256(' '.join(s.split()).encode()).hexdigest() for name,s in
                zip(['november','top','sorted','day','union'],output)}
    return dict(revision=REV,fixture=sha256(raw).hexdigest(),source=sha256(code.encode()).hexdigest(),signatures=signatures)


if __name__=='__main__':print(json.dumps(generate(),indent=2))
