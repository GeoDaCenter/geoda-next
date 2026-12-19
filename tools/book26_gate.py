"""Density, aggregation sensitivity and reproducible t-SNE comparisons."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit26', 'web-visit26', 'density30', 'scale26', 'sne31']
IMAGES=[k+'26' for k in ['heat30', 'dbscan30', 'hdbscan30', 'tsne', 'areas', 'districts']]

REF=ROOT/'tests/reference'
def density(r):
    a,u=r['density30'],r['native-visit26']
    ref=read(REF/'density30-legacy.json')
    check(a['rows']==261 and a['sha256']==ref['sha256']==digest(ROOT/'assets/demo/ItalyBanks.geojson')
          and a['nativeWasmIdentical'] and a['revision']==ref['revision'],'input')
    heat=u['heat30']
    check(a['heat']['peak']==heat['peak']==60 and heat['keys']==['181'] and
          abs(a['heat']['bandwidth']-ref['bandwidth']*1000)<1e-6 and
          abs(heat['bandwidth']-a['heat']['bandwidth'])<1e-5,'kernel')
    for label,case in ref['cases'].items():
        for method,t in case['metrics'].items():
            c=a['cases'][label+'_'+method]
            check(c['sizes']==t['sizes'] and c['noise']==t['noise'] and c['cppExactLabels'] and
                  abs(t['fit']-c['fit'])<1e-10 and sum(c['sizes'])+c['noise']==261, label)
            if method=='hdbscan':
                check(c['legacyScoresVerified'],'GLOSH and membership')
    db=u['dbscan30']
    h=u['hdbscan30']
    for value,k in [(db['mainland'],'default_dbscan'),(db['compact'],'fifty_dbscan'),
                    (db['border'],'border_dbscan'),(db['star'],'fifty_star'),
                    (db['recut'],'seventy_star'),(h['geographic'],'fifty_hdbscan'),(h['mds'],'mds_hdbscan')]:
        c=a['cases'][k]
        check(value['sizes']==c['sizes'] and value['noise']==c['noise'] and
              abs(value['fit']-c['fit'])<.00000051,'UI '+k)
    keys=[str(f['id']) for f in features('ItalyBanks')]
    for view,case,method in [(db,'seventy','star'),(h,'mds','hdbscan')]:
        check(view['keys']==sorted(key for key,g in zip(keys,ref['cases'][case][method]) if g==1)
              and view['selected']==len(view['keys']),'first cluster keys')
    check(len(a['cases'])==12 and h['branchSize']==20 and h['geographic']['noise']==78 and
          len(h['geographic']['sizes'])==6 and a['printedHdbscan']==dict(clusters=7,noise=69,fit=.97,matched=False),
          'expose printed discrepancy')
    return dict(cases=12,peak=60,linked=[1,151,20,54],printed=a['printedHdbscan'],computed=h['geographic'])

def smacof(r):
    a,u=r['density30'],r['native-visit26']['hdbscan30']
    check(a['selected']==54 and a['cases']['mds_hdbscan']['sizes']==u['mds']['sizes']==[54,13,8]
          and a['saved']==['CL','HDB_CORE','HDB_PVAL','HDB_OUT','V1s','V2s']
          and len(set(u['keys']))==54,'MDS')
    return u['mds']

def scale(r):
    a,u=r['scale26'],r['native-visit26']
    data=features('ChicagoCCA')
    fields=['2000_POP','2010_POP','TOT_POP']
    groups=[[f for f in data if f['properties']['districtno']==i] for i in range(1,10)]
    totals=lambda g:[sum(f['properties'][k] for f in g) for k in fields]
    table=[[i,len(g),*totals(g)] for i,g in enumerate(groups,1)]
    check(table==u['rows'] and u['members']==sorted(str(f['id']) for f in groups[0])
          and a['derived'] and a['hosts']==['native','wasm'],'district membership')
    for k,rows in [('areas',[totals([f]) for f in data]),('districts',[t[2:] for t in table])]:
        n=len(rows)
        mx,my=[sum(row[i] for row in rows)/n for i in [0,2]]
        xy=sum((x-mx)*(y-my) for x,_,y in rows)
        xx=sum((x-mx)**2 for x,_,y in rows)
        yy=sum((y-my)**2 for x,_,y in rows)
        exp=dict(n=n,slope=xy/xx,intercept=my-mx*xy/xx,r2=xy**2/xx/yy)
        check(all(abs(a[k][name]-v)<max(1,abs(v))*1e-12 for name,v in exp.items()) and
              same(a[k],u[k]),k)
    return dict(derived=True,areas=u['areas'],districts=u['districts'])

def sne(r):
    a,u=r['sne31'],r['native-visit26']['tsne']
    ref=read(REF/'sne18-legacy.json')
    check(a['fixture']==ref['fixture']==r['density30']['sha256'] and a['nativeWasmIdentical']
          and a['cppExactBankCases']==len(a['cases'])==len(ref['cases'])==4,'bank replay')
    for c,src in zip(a['cases'],ref['cases']):
        check(all(c[k]==src[k] for k in ['firstSHA256','pointsSHA256','options']) and
              c['legacySelfNeighbors']==src['selfNeighborSlots'] and c['kl']==src['metrics']['kl'],'bank points')
    check(u['ids']==[25,89] and u['keys']==['185','75'] and u['kl']==a['cases'][0]['kl'],'tied neighbors')
    high=a['highRate']
    check(high['fixture']==digest(ROOT/'assets/demo/CountyPanel.geojson') and high['rows']==6170 and
          high['options']['learningRate']==200 and [p['legacyVp'] for p in high['panelRuns']]==[False,True] and
          all(p['pointsSHA256']=='2cf2831e427327d6b8f145ca68fc8478852c68678a821df31ef8c9d6c933cdb8'
          and p['kl']==1.779003200485416 and p['selected']==3063 for p in high['panelRuns']),'high rate panel')
    return dict(legacyVp=True,linked=u['keys'],kl=[c['kl'] for c in a['cases']],highRate=high['rows'])

CASES=[
    ('1/20','20.2.1 20.2.1.1 20.3.3 20.3.3.1 20.3.3.2 20.3.3.3 20.4.2 20.4.2.1 20.5.3 20.5.4 20.5.5 20.5.5.1 20.5.5.2',density),
    ('1/21','21',scale),
    ('2/3','3.5.4',smacof),
    ('2/4','4.3.2.1 4.4 4.4.2 4.4.2.1 4.4.2.2 4.4.2.3 4.5.1',sne)
]
CHANGES=[
    ('density30',['printedHdbscan','matched'],True,density),
    ('native-visit26',['dbscan30','keys',0],'0',density),
    ('native-visit26',['heat30','peak'],59,density),
    ('native-visit26',['areas','slope'],.81,scale),
    ('native-visit26',['rows',2,2],0,scale),
    ('density30',['selected'],261,smacof),
    ('sne31',['highRate','panelRuns',0,'pointsSHA256'],'mismatch',sne),
    ('sne31',['cases',2,'legacySelfNeighbors'],[],sne),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit26',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book26.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book26.json'),'changed book26 evidence')
