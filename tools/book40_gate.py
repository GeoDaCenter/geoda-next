"""Vol I §8.3. Variable dialogs and dimensionality."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit40', 'web-visit40']
IMAGES=[k+'40' for k in ['bubble-variables', 'cube-variables']]

from chart_figures import CASES,CHANGES

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit40',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book40.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book40.json'),'changed book40 evidence')
