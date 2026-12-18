"""Independent exact normal equations for the Chicago OLS entry check."""
import csv
from fractions import Fraction
from pathlib import Path
import json
import math
import sys
import hashlib

folder = Path(sys.argv[1])
if json.loads((folder / "m4.json").read_bytes()).get("passed") is not True:
    raise ValueError("M4 acceptance required")
source = Path("tests/reference/chicago.csv")
with source.open() as fp:
    rows = list(csv.DictReader(fp))
n = len(rows)
if n != 77 or len({r['ogc_fid'] for r in rows}) != n:
    raise ValueError("Invalid Chicago data")
x = [[Fraction(1), Fraction(r['unemprt']), Fraction(r['lt_high'])] for r in rows]
y = [Fraction(r['medinc']) for r in rows]
cols = list(zip(*x))


def dot(u, v):
    return sum(a*b for a, b in zip(u, v))


# Exact elimination on [X'X | I | X'y]. Production uses QR instead.
aug = [[dot(u,v) for v in cols] + [Fraction(j == i) for j in range(3)] + [dot(u,y)]
       for i,u in enumerate(cols)]
for i in range(3):
    a = [v/aug[i][i] for v in aug[i]]
    aug = [a if j == i else [b-row[i]*v for b,v in zip(row,a)] for j,row in enumerate(aug)]
beta = [row[-1] for row in aug]
sse = sum((v-dot(u,beta))**2 for u,v in zip(x,y))
se = [math.sqrt(row[3+i]*sse/(n-3)) for i,row in enumerate(aug)]
r2 = 1-sse/sum((v-sum(y)/n)**2 for v in y)
ref = dict(n=n,beta=list(map(float,beta)),se=se,sse=float(sse),r2=float(r2))
result = dict(stage="M5", sample="Chicago Community Areas", sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
              reference=ref, model="medinc ~ 1 + unemprt + lt_high")
for host in ("native", "web"):
    actual = json.loads((folder / (host+"-ols.json")).read_bytes())
    for key,target in ref.items():
        vals = actual[key]
        if not isinstance(target,list):
            vals,target = [vals],[target]
        if len(vals)!=len(target) or not all(math.isclose(a,b,rel_tol=1e-10,abs_tol=1e-10) for a,b in zip(vals,target)):
            raise ValueError(f"{host} {key}: {vals} vs {target}")
    result[host]=actual
result["passed"]=True
(folder/"m5-start.json").write_text(json.dumps(result,indent=2)+"\n")
print("PASS M5 Chicago OLS vs exact arithmetic",ref)
