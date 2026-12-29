"""Illustrative data for GeoDa Vol I, Figs 13.2, 13.5, 13.6.
The book supplies 10 x 10, N(0,1) and rho=±.9. The innovations are not
published. Our sample specifies the seed and row-standardized rook W.
Recreate with python3 tools/grid39.py > assets/demo/SpatialGrid.geojson.
"""
from math import cos, log, pi, sqrt
from random import Random
import json

def grid():
    rng=Random(123456789)
    e=[sqrt(-2*log(1-rng.random()))*cos(2*pi*rng.random()) for _ in range(100)]
    def neighbors(i):
        return [j for j in range(100) if abs(i//10-j//10)+abs(i%10-j%10)==1]
    rows=[neighbors(i) for i in range(100)]
    def neighbor_total(values,row):
        # Preserve the original left-to-right additions. Python 3.12 changed
        # float sum(), which can change the last saved decimal after iteration.
        total=0.0
        for j in row:
            total+=values[j]
        return total
    def sar(rho):
        x=e[:]
        for _ in range(400):
            y=[v+rho*neighbor_total(x,row)/len(row) for v,row in zip(e,rows)]
            if max(abs(a-b) for a,b in zip(x,y))<1e-14:
                return y
            x=y
        raise ValueError('SAR did not converge')
    pos,neg=sar(.9),sar(-.9)
    items=[]
    for i in range(100):
        y,x=divmod(i,10)
        ring=[[x,y],[x+1,y],[x+1,y+1],[x,y+1],[x,y]]
        items.append(dict(type='Feature',id=str(i+1),geometry=dict(type='Polygon',coordinates=[ring]),
            properties=dict(IID=round(e[i],12),POSITIVE=round(pos[i],12),NEGATIVE=round(neg[i],12),CELL=i+1)))
    return dict(type='FeatureCollection',name='SpatialGrid',features=items)

if __name__=='__main__':
    print(json.dumps(grid(),separators=(',',':')))
