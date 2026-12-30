"""Generate Chapter 19 C++ references without opening a GeoDa project.

Run python3 -B tests/reference/local_join_counts.py runs/lisa29/ref [--full].
--full computes the 99,999-draw reference and records the Queen graph.
The two methods
which normally access a wx Project run on in-memory, complete data.
"""
from pathlib import Path
import json
import subprocess
import sys
import legacy

legacy.require_source('Explore/MLJCCoordinator.cpp')
tmp=Path(sys.argv[1]).resolve()
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
file=legacy.root/'assets/demo/ChicagoSDOH.geojson'
rows=json.loads(file.read_bytes())['features']
assert len(rows)==791
src=(legacy.old/'Explore/MLJCCoordinator.cpp').read_text()
a=src.index('// local join count\n',src.index('void JCCoordinator::CalcMultiLocalJoinCount('))
inputs=src[a:src.index('\n\t}\n}',a)]
a=src.index('void JCCoordinator::CalcPseudoP_range(')
permutation=src[a:src.index('\n}',a)+2].replace('JCCoordinator::','')
wrapper=r'''
struct JoinReference {
    int num_obs=791,num_vars,permutations;
    std::vector<bool> undef_tms[1]={std::vector<bool>(791,false)};
    struct Time {int time=0,time_min=0,time_max=0;};
    std::vector<Time> var_info;
    std::vector<std::vector<std::vector<double>>> data_vecs;
    int combined[791],*zz_vecs[1]={combined};
    double local[791]={},*local_jc_vecs[1]={local};
    double p[791]={},*sig_local_jc_vecs[1]={p};
    GalWeight* Gal_vecs[1];
    void calc(){
        int t=0;
        GalElement* W=Gal_vecs[t]->gal;
        auto& undefs=undef_tms[t];
''' + inputs + '\n}\n' + permutation + '\n};\n'
driver=Path(__file__).with_name('legacy.cpp.in').read_text()
driver=legacy.once(driver,'n!=85','n!=791')
driver=legacy.once(driver,'struct Global {',wrapper+'\nstruct Global {')
driver=driver[:driver.index('    a.CalcPseudoP_range')] +r'''
    std::vector<std::vector<double>> columns(6,std::vector<double>(n));
    for(auto& column:columns)for(double& x:column)src>>x;
    auto poverty=columns[3];
    if(!src)return 10;
    // The upper quintile is the open-closed interval (P80, +infinity).
    for(int i=3;i<6;i++){
        auto sorted=columns[i];
        std::sort(sorted.begin(),sorted.end());
        double p80=Gda::percentile(80.,sorted);
        for(double& x:columns[i])x=x>p80;
    }
    std::ofstream out(argv[7]);
    out<<std::setprecision(17);
    std::vector<std::vector<int>> models={{0},{1},{0,1},{1,0},{1,2},{3},{3,4,5}};
    for(auto fields:models){
        if(reps>999 && fields!=std::vector<int>{3})continue;
        JoinReference job;
        job.permutations=reps;
        job.num_vars=fields.size();
        job.var_info.resize(fields.size());
        job.Gal_vecs[0]=a.Gal_vecs[0];
        for(int f:fields)job.data_vecs.push_back({columns[f]});
        std::fill_n(job.combined,n,1);
        job.calc();
        for(int r=0,first=0;r<6;r++){
            int len=n/6+(r<n%6);
            job.CalcPseudoP_range(0,first,first+len-1,seed+first);
            first+=len;
        }
        for(int i=0;i<n;i++)out<<keys[i]<<" "<<job.local[i]<<" "<<job.p[i]<<"\n";
    }
    if(reps>999){
        LisaCoordinator h(wxString::FromUTF8("sdoh_k6.gal"),n,poverty,{},0,reps,true,true);
        for(int r=0,first=0;r<6;r++){
            int len=n/6+(r<n%6);
            h.CalcPseudoP_range(first,first+len-1,seed+first);
            first+=len;
        }
        for(int i=0;i<n;i++)out<<keys[i]<<" "<<h.GetClusterIndicators(0)[i]<<" "<<h.GetLocalSignificanceValues(0)[i]<<"\n";
    }
    out.close();
    delete[] w;
    return 0;
}
'''
full='--full' in sys.argv
if full:
    driver=legacy.once(driver,'if(reps>999 && fields!=std::vector<int>{3})continue;','')
    driver=legacy.once(driver,'if(reps>999){','if(false){')
exe=legacy.compile_reference(driver)
source=tmp/'chicago.txt'
with source.open('w') as f:
    print(len(rows),file=f)
    for row in rows:
        g=row['geometry']
        parts=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        rings=[ring for part in parts for ring in part]
        print(row['properties']['OBJECTID'],row['properties']['Hisp'],len(rings),file=f)
        for ring in rings:
            print(len(ring),file=f)
            for a,b in ring:print(a,b,file=f)
    for field in ['Hisp','Blk','CAR','ChldPvt14','EP_CROWD','EP_UNINSUR']:
        print(*(r['properties'][field] for r in rows),file=f)
target=tmp/'lisa.txt'
seed=123456789
perms=99999 if full else 999
subprocess.run([exe,source,'queen',str(perms),str(seed),'0.05',tmp/'chicago.gal',target],cwd=tmp,timeout=80,check=True)
sources=['Explore/MLJCCoordinator.cpp','Explore/LisaCoordinator.cpp','Explore/AbstractCoordinator.cpp','GenUtils.cpp','ShapeOperations/PolysToContigWeights.cpp','ShapeOperations/GalWeight.cpp']
out=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={f:legacy.digest(legacy.old/f) for f in sources},fixture=legacy.digest(file),seed=seed,permutations=perms,ranges=6,cases={})
lines=[line.split() for line in target.read_text().splitlines()]
for j,name in enumerate(['hisp','blk','hispBlk','blkHisp','blkCar','top','mixed']):
    case=lines[j*791:(j+1)*791]
    assert [r[0] for r in case]==[str(f['properties']['OBJECTID']) for f in rows]
    local=list(map(int,(r[1] for r in case)))
    p=[float(r[2]) if count else None for r,count in zip(case,local)]
    out['cases'][name]=dict(local=local,p=p)
    print(name,sum(v is not None and v<=.05 for v in p))
if full:
    gal=(tmp/'chicago.gal').read_text().splitlines()
    assert int(gal[0])==len(rows)
    out['queen']=[]
    for i in range(len(rows)):
        slot,degree=map(int,gal[2*i+1].split())
        neighbors=sorted(int(j)-1 for j in gal[2*i+2].split())
        assert slot==i+1 and len(neighbors)==degree
        out['queen'].append(neighbors)
    Path(__file__).with_name('lisa88-legacy.json').write_text(json.dumps(out,allow_nan=False)+'\n')
    sys.exit(0)
# Recheck the cross-map claim of Figure 19.6. Reuse the independent, PROJ-based
# six nearest neighbors from Figure 18.3, including identical source row order.
graph=json.loads(Path(__file__).with_name('lisa28-legacy.json').read_bytes())
assert graph['fixture']==out['fixture'] and graph['keys']==[r['id'] for r in rows]
with (tmp/'sdoh_k6.gal').open('w') as f:
    print(len(rows),file=f)
    for i,neighbors in enumerate(graph['spatial']):
        print(i+1,len(neighbors),file=f)
        print(*(j+1 for j in neighbors),file=f)
subprocess.run([exe,source,'queen','99999',str(seed),'0.05',tmp/'chicago.gal',target],cwd=tmp,timeout=120,check=True)
lines=[line.split() for line in target.read_text().splitlines()]
assert len(lines)==2*len(rows)
top=[float(r[2]) if int(r[1]) else None for r in lines[:791]]
hh=[i for i,r in enumerate(lines[791:]) if int(r[1])==1 and float(r[2])<=.01]
out['figure19_6']=dict(permutations=99999,top=top,hh=hh,epsg=graph['epsg'])
print('Figure 19.6',len(hh),[sum(top[i] is not None and top[i]<=cut for i in hh) for cut in [.05,.01,.00001]])
Path(__file__).with_name('lisa29-legacy.json').write_text(json.dumps(out,allow_nan=False)+'\n')
