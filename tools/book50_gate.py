"""Verify UI writes of all 9,690 local results at original table precision."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit50', 'web-visit50', 'lisa27']
IMAGES=[k+'50' for k in ['compare-p_PHA10', 'compare-p_PHA20', 'compare-p_DIS20', 'save-ebLocal', 'save-getisStar']]

from book46_gate import originals,categories

def local(r):
    x,other=originals(r)
    more=read(ROOT/'tests/reference/lisa50-legacy.json')
    raw=features('Oaxaca')
    legacy=read(ROOT/'tests/reference/moran24-legacy.json')
    a=r['lisa27']['cpp50']
    check(more['fixture']==legacy['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and
          more['revision']==a['revision'] and a['comparisons']==6840 and 0<=a['maxError']<1e-12,'C++ extension')
    old=more['cases']
    check(all(c['keys']==x['keys'] and c['permutations']==99999 and c['ranges']==6 for c in old.values()),'ID alignment')
    changed=[f['properties']['p_PHA20']-f['properties']['p_PHA10'] for f in raw]
    extra={'diffLocal':changed,'ebLocal':legacy['cases']['eb']['rate']}
    names={'diffLocal':['LISA_I','LISA_CL','LISA_P','DIFF_VAL2'],
           'ebLocal':['LISA_I_2','LISA_CL_2','LISA_P_2','LISA_EB'],
           'gearyLocal':['Geary_I','Geary_CL','Geary_P'],
           'getis':['G','C_ID','PP_VAL'],'getisStar':['G_STR','C_ID_2','PP_VAL_2']}
    u=r['native-visit50']['saved']
    check(set(u)==set(names),'methods')
    err=0
    for key,fields in names.items():
        result=(old if key in old else other)[key]
        c=categories(result)
        o=u[key]
        check(o['counts']==[c.count(i) for i in range(1+max(c))] and
              o['keys']==sorted(k for k,q in zip(x['keys'],c) if q==1),'linked map '+key)
        check(o['names']==fields and len(o['rows'])==570,key+' output columns')
        for i,row in enumerate(o['rows']):
            check(len(row)==1+len(fields) and row[0]==x['keys'][i] and
                  row[2]==c[i] and row[3]==result['p'][i],key+' categories')
            err=max(err,abs(result['local'][i]-row[1]))
            if key in extra:
                err=max(err,abs(extra[key][i]-row[4]))
        check(err<1e-12,key+' values')
    linked={}
    for kind,field,ref,col,n in [
      ('diffLocal','p_PHA10',x,2,36),
      ('diffLocal','p_PHA20',old['year20'],1,9),
      ('ebLocal','p_DIS20',old['crude'],0,4)]:
        table=u[kind][field]
        pairs=list(zip(categories(old[kind]),categories(ref)))
        counts=[[sum((i==5 or l==i) and (j==5 or m==j) for l,m in pairs)
                 for j in range(6)] for i in range(6)]
        slots=[i for i,pair in enumerate(pairs) if pair==(1,col)]
        check(len(slots)==n and table==dict(counts=counts,marks=slots,
              keys=sorted(x['keys'][i] for i in slots)),field+' comparisons')
        linked[field]=counts[1]
    check(linked['p_DIS20']==[4,46,0,0,0,50] and categories(old['crude']).count(1)==47,'EB vs crude rate')
    return dict(assigned=570*sum(len(fields) for fields in names.values()),fields=names,
                maxError=err,highHighByReference=linked,legacy=a)

CASES=[('1/17','17.2.2 17.2.2.2 17.2.3 17.2.3.2 17.3.1.1 17.4.1.1',local)]
CHANGES=[('native-visit50',['saved',*path],bad,local) for path,bad in [
    (['diffLocal','p_PHA10','marks',0],-1),
    (['diffLocal','rows',0,4],0),
    (['ebLocal','rows',569,4],-110),
    (['ebLocal','names',0],'LISA_I'),
    (['ebLocal','p_DIS20','counts',1,0],3),
    (['gearyLocal','rows',1,2],8),
    (['getis','rows',500,3],-1),
    (['getisStar','rows',45,0],'missing'),
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit50',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book50.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book50.json'),'changed book50 evidence')
