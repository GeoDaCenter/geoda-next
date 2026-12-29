"""I §1.2.1. Open an exercise using a section number and resume without resetting the layer."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit126', 'web-visit126']
IMAGES=[k+'126' for k in ['sections']]


def lookup(r):
    item=r['native-visit126']
    guides=read(ROOT/'apps/shared/textbook.json')
    translations=read(ROOT/'apps/shared/textbook.en.json')['lessons']
    def card(value):
        choices=[v for v in guides if v[0]==value['chapter'] and value['title'] in (v[2],translations[v[2]][0])]
        check(len(choices)==1 and choices[0][8]['sections']==value['numbers'],'chapter and sections')
    card(item['pick'])
    check('7.4.1.2' in item['pick']['numbers'] and item['pick']['chapter']=='1/7','exact section')
    path=item['track']
    check(path['again']==item['pick'] and path['next']['chapter']=='1/8'
          and path['prev']['chapter']=='1/7','return, next and previous chapters')
    card(path['next'])
    card(path['prev'])
    check(item['ids']==[item['key']]==item['after']==[str(features('Oaxaca')[0]['id'])],'first record remains selected')
    return dict(section='7.4.1.2',rows=570,linked=item['key'])

CASES=[('1/1','1.2.1 1.3',lookup)]
CHANGES=[('native-visit126',k,v,lookup) for k,v in [
    (['pick','numbers',0],'7.4.1.20'),(['track','again','title'],'bad'),(['track','next','chapter'],'2/8'),
    (['track','prev','title'],'bad'),(['key'],'bad'),(['after',0],'bad')
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit126',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book126.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book126.json'),'changed book126 evidence')
