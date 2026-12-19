"""Compile GeoDa's LineChartView export loops and original OLS in a temporary executable."""
from hashlib import sha256
from pathlib import Path
import json
import shlex
import subprocess
import tempfile
from legacy import root, old, build, digest
from rates import REV, original


def branch(text):
    """Keep the period-major loop, using the same variable names in the tiny driver."""
    begin=text.rindex('int idx = 0;')
    i=begin+text[begin:].index('{')
    level=0
    for j in range(i,len(text)):
        level+=int(text[j]=='{')-int(text[j]=='}')
        if level==0:return text[begin:j+1]
    raise ValueError(text[:60])


def generate(tmp):
    src=original('Explore/LineChartView.cpp').decode()
    source=src.split('void LineChartFrame::SaveDataAndResults(')[1].split('void LineChartFrame::OnSaveDummyTable(')[0]
    loops=source.split('if (compare_regimes) {')[1].split('} // end if (compare_r_and_t)')[0]
    space,rest=loops.split('} else if (compare_time_periods) {')
    time,did=rest.split('} else if (compare_r_and_t) {')
    columns=['STID','PERIOD','TIME','SPACE','INTERACT','OLS_PREDIC','OLS_RESIDU']
    for name in columns:
        assert f'("{name}", 18,' in source
    assert 'classicalRegression(NULL, n, y, n, x, nX, m_DR,' in src
    assert subprocess.check_output(['git','-C',old,'rev-parse','HEAD'],text=True).strip()==REV
    sample=root/'assets/demo/Oaxaca.geojson'
    rows=[f['properties'] for f in json.loads(sample.read_bytes())['features']]
    fixture=tmp/'oaxaca.txt'
    with fixture.open('w') as f:
        for row in rows:print(int(row['ALTID']>=1807),row['p_PHA00'],row['p_PHA10'],row['p_PHA20'],file=f)
    bridge=r"""
#include <wx/wx.h>
#include <iostream>
#include <fstream>
#include <iomanip>
#include <vector>
#include "ShpFile.h"
#include "ShapeOperations/GalWeight.h"
#include "Regression/DiagnosticReport.h"
using std::vector;
bool classicalRegression(GalElement*,int,double*,int,double**,int,DiagnosticReport*,bool,bool,wxGauge*,bool);
struct Choice{int value; int GetSelection(){return value;}};
extern "C" int geoda_reference(int argc,char**argv){
    wxLog::EnableLogging(false);
    std::cout<<std::setprecision(17);
    std::ifstream file(argv[1]);
    const int n_obs=570, n_ts=3, idx_var=0;
    int hs[n_obs]={},undefs[n_obs]={};
    vector<vector<double>> Y(3,vector<double>(n_obs));
    for(int j=0;j<n_obs;j++)file>>hs[j]>>Y[0][j]>>Y[1][j]>>Y[2][j];
    int tm_strs[]={2000,2010,2020};
    Choice a{0},b{1}; auto choice_group1=&a,choice_group2=&b;
    for(int mode=0; mode<5; mode++){
        bool tms_subset0[]={mode!=1&&mode!=4,false,mode==1||mode==4};
        bool tms_subset1[]={mode==4,false,mode==2||mode==3};
        vector<vector<double>> var_stack_array(1);
        vector<int> dummy_time_stack,dummy_select_stack,period_stack,id_stack,newids,interaction_stack;
        if(mode<2){
            var_stack_array[0].resize(n_obs);
            dummy_select_stack.resize(n_obs);
            id_stack.resize(n_obs); period_stack.resize(n_obs);
            """+branch(space)+r"""
        }else if(mode==2){
            var_stack_array[0].resize(n_obs*2);
            dummy_time_stack.resize(n_obs*2);
            id_stack.resize(n_obs*2); period_stack.resize(n_obs*2);
            """+branch(time)+r"""
        }else{
            """+branch(did)+r"""
        }
        int n=newids.size(),p=mode<3?2:4;
        vector<double> ones(n,1.),s(dummy_select_stack.begin(),dummy_select_stack.end()),
          t(dummy_time_stack.begin(),dummy_time_stack.end()),d(interaction_stack.begin(),interaction_stack.end());
        double* X[]={ones.data(),mode==2?t.data():s.data(),t.data(),d.data()};
        DiagnosticReport report(n,p,true,true,1);
        if(!classicalRegression(nullptr,n,var_stack_array[0].data(),n,X,p,&report,true,true,nullptr,true))return 1;
        std::cout<<"summary "<<mode<<" "<<n<<" "<<report.GetRSS()<<" "<<report.GetR2()<<" "<<report.GetFtest();
        for(int i=0;i<p;i++)std::cout<<" "<<report.GetCoefficient(i)<<" "<<report.GetStdError(i);
        std::cout<<"\n";
        for(int j=0;j<n;j++){
            std::cout<<"panel "<<mode<<" "<<newids[j]<<" "<<id_stack[j]<<" "<<period_stack[j];
            if(!dummy_time_stack.empty())std::cout<<" "<<dummy_time_stack[j];
            if(!dummy_select_stack.empty())std::cout<<" "<<dummy_select_stack[j];
            if(!interaction_stack.empty())std::cout<<" "<<interaction_stack[j];
            std::cout<<"\n";
        }
        delete[] report.GetResidual();
        delete[] report.GetYHAT();
        report.release_Var();
    }
    return 0;
}
"""
    cpp=tmp/'panel.cpp'
    cpp.write_text(bridge)
    entries=json.loads((build/'compile_commands.json').read_text())
    command=shlex.split(next(c['command'] for c in entries if c['file'].endswith('/Regression/smile2.cpp')))
    obj=tmp/'panel.o'
    subprocess.run([*command[:command.index('-o')],'-c',cpp,'-o',obj],cwd=build,check=True)
    lines=subprocess.check_output(['ninja','-C',str(build),'-t','commands','geoda'],text=True)
    link=shlex.split(lines.splitlines()[-1].split('&&')[1])
    exe=tmp/'panel'
    link[link.index('-o')+1]=str(exe)
    subprocess.run([*link,obj,'-Wl,-e,_geoda_reference'],cwd=build,check=True)
    output=subprocess.check_output([exe,fixture],text=True,cwd=tmp,timeout=60).splitlines()
    cases={}
    for m,name in enumerate(['before','after','time','did','reverse']):
        prefix=f'panel {m} '
        payload=[line[len(prefix):] for line in output if line.startswith(prefix)]
        # Hash the exported integers, independent of any formatting in the solver.
        assert payload[0].startswith('1 0 '),payload[:3]
        summary=next(line for line in output if line.startswith(f'summary {m} ')).split()
        n=int(summary[2])
        assert n==len(payload)==(570 if m<2 else 1140)
        rss,r2,f,*terms=map(float,summary[3:])
        cases[name]=dict(n=n,panels=sha256(('\n'.join(payload)+'\n').encode()).hexdigest(),
                         rss=rss,r2=r2,f=f,beta=terms[::2],se=terms[1::2])
    return dict(cases=cases,columns=columns,fixture=digest(sample),revision=REV,source=sha256(src.encode()).hexdigest())


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        print(json.dumps(generate(Path(folder)),allow_nan=False,indent=2))
