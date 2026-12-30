"""Use the original SQLite WKB and GeoDa's four C++ solvers. No windows.
The SQLite 4330 identifier is local, so read its WKT rather than an EPSG code.
"""
import hashlib,json,sqlite3,subprocess,tempfile,sys
from pathlib import Path
import numpy as np
from pyproj import Transformer
from shapely import from_wkb
from shapely.geometry import shape
from shapely.ops import transform
import spectral

axes=sys.argv[1:]==['--axes']
if sys.argv[1:] and not axes:
    raise SystemExit('Usage: coordinate_weights.py [--axes]')
root=spectral.ROOT
here=Path(__file__).resolve().parent
sample=root.parent/'geoda/BuildTools/CommonDistFiles/web_plugins/samples.sqlite'
features=(root/'assets/demo/Ceara.geojson').read_bytes()
rows=json.loads(features)['features']
with sqlite3.connect(sample.as_uri()+'?mode=ro',uri=True) as db:
    srid=db.execute("select srid from geometry_columns where f_table_name='ceara zika'").fetchone()[0]
    wkt=db.execute("select srtext from spatial_ref_sys where srid=?",(srid,)).fetchone()[0]
    xy={int(i):from_wkb(g).centroid.coords[0] for i,g in db.execute('select code7,geometry from [ceara zika]')}
assert 'Mercator_2SP' in wkt
raw=np.array([xy[int(f['id'])] for f in rows])
project=Transformer.from_crs(4326,wkt,always_xy=True)
reference=np.array([transform(project.transform,shape(f['geometry'])).centroid.coords[0] for f in rows])
assert np.max(abs(reference-raw))<1e-6
z=(raw-raw.mean(0))/raw.std(0,ddof=1)
ref=dict(revision=spectral.REVISION,sha256=hashlib.sha256(features).hexdigest(),srid=srid,wkt=wkt,points=raw.tolist(),cases={})

# Reuse spectral.cpp's ANN and build configuration. Supply coordinates already scaled.
cpp=(here/'spectral.cpp').read_text().replace('#include "Algorithms/spectral.h"','#include "Algorithms/spectral.h"\n#include "Algorithms/fastcluster.h"\n#include "Algorithms/pam.h"')
cpp=cpp.replace('for (auto &col : x) if (!GenUtils::StandardizeData(col)) return 2;','')
cpp=cpp.replace('    Spectral solver;',r'''
    if(affinity!="knn"){
        std::vector<int> labels(n),ok(cols,1);
        std::vector<int*> mask(n,ok.data());
        std::vector<double> weights(cols,1.),population(n,1.);
        if(affinity=="kmedians"){
            double err; int found;
            kcluster(k,n,cols,data.data(),mask.data(),weights.data(),0,starts,iters,'m','b',labels.data(),&err,&found,nullptr,0,seed,seed+starts);
        }else if(affinity=="kmeans"){
            double err; int found;
            kcluster(k,n,cols,data.data(),mask.data(),weights.data(),0,starts,iters,'b','e',labels.data(),&err,&found,population.data(),0,seed,seed+starts);
        }else if(affinity=="pam"){
            RawDistMatrix dist(distancematrix(n,cols,data.data(),mask.data(),weights.data(),'b',0));
            LAB lab(&dist,seed); FastPAM model(n,&dist,&lab,k,0,1); model.run();
            std::cout<<"medoids"; for(auto m:model.getMedoids())std::cout<<" "<<m;
            std::cout<<"\n";
            return 0;
        }else{
            std::vector<double> delta;
            for(int i=0;i<n;i++)for(int j=i+1;j<n;j++){
                double d=0; for(int c=0;c<cols;c++) d+=(x[c][i]-x[c][j])*(x[c][i]-x[c][j]);
                delta.push_back(d);
            }
            fastcluster::auto_array_ptr<t_index> members; members.init(n,1);
            fastcluster::cluster_result tree(n-1);
            fastcluster::NN_chain_core<fastcluster::METHOD_METR_WARD,t_index>(n,delta.data(),members,tree);
            std::stable_sort(tree[0],tree[n-1]); fastcluster::union_find nodes(n);
            for(int m=0;m<n-k;m++)nodes.Union(nodes.Find(tree[m]->node1),nodes.Find(tree[m]->node2));
            for(int i=0;i<n;i++)labels[i]=nodes.Find(i);
        }
        std::cout<<"labels";for(auto v:labels)std::cout<<" "<<v;
        std::cout<<"\n";
        return 0;
    }
    Spectral solver;''')
fits=[('raw',raw),('zscore',z)]
methods=['kmeans','pam','ward','spectral']
if axes:
    names='mobility environ housing sanitation infra gdpcap'.split()
    a=np.array([[r['properties'][n] for n in names] for r in rows])
    a=(a-a.mean(0))/a.std(0,ddof=1)
    fits=[('attributes',a),('x',np.column_stack([a,z[:,0]])),('y',np.column_stack([a,z[:,1]])),('xy',np.column_stack([a,z]))]
    ref['fields']=names
    methods.append('kmedians')
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    driver=folder/'driver.cpp'
    driver.write_text(cpp)
    exe=spectral.compile_legacy(folder,driver)
    for scale,points in fits:
        for key in methods:
            seed=123456789 if key=='pam' else 1
            mode='knn' if key=='spectral' else key
            data=folder/'rows.txt'
            data.write_text(' '.join(map(str,[len(rows),points.shape[1],12,mode,8,1,150,1000,seed,*points.flat])))
            text=subprocess.check_output([exe,data],cwd=tmp,text=True)
            line=next(s for s in text.splitlines() if s.startswith(('medoids ','labels ')))
            ids=np.array(list(map(int,line.split()[1:])))
            if key=='pam':
                assert len(ids)==12
                ids=np.argmin(np.abs(points[:,None,:]-points[ids][None,:,:]).sum(2),axis=1)
            groups=sorted([np.flatnonzero(ids==label) for label in np.unique(ids)],key=lambda v:(-len(v),v[0]))
            assert len(ids)==184 and len(groups)==12
            labels=np.zeros(len(rows),int)
            for i,g in enumerate(groups,1):labels[g]=i
            def ratio(a):
                within=sum(np.sum((a[g]-a[g].mean(0))**2) for g in groups)
                return 1-within/np.sum((a-a.mean(0))**2)
            ref['cases'][key+'_'+scale]=dict(labels=labels.tolist(),ratio=ratio(points),rawRatio=ratio(raw),sizes=list(map(len,groups)))
            if axes:ref['cases'][key+'_'+scale].update(attributeRatio=ratio(a))
            print(key,scale,ratio(points),len(groups[0]))
(here/('features127-legacy.json' if axes else 'coordinates99-legacy.json')).write_text(json.dumps(ref,separators=(',',':'))+'\n')
