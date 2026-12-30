"""Read the exported category with the original GeoDa C++ project reader.
The driver is test-only. Neither application links the original build.
Usage: python3 -B tests/reference/legacy_classifications.py [exported.gda ...]
"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import shlex
import subprocess
import sys
import xml.etree.ElementTree as ET
import legacy
from legacy import old,build,root

driver=r'''
#include <fstream>
#include <boost/property_tree/xml_parser.hpp>
#include "DataViewer/CustomClassifPtree.h"
extern "C" int geoda_reference(int argc,char** argv){
    using namespace boost::property_tree;
    ptree tree;
    read_xml(argv[1],tree);
    ptree& layer=tree.get_child("project.layers.layer");
    CustomClassifPtree c(layer,"");
    if(c.GetCatClassifList().empty())return 2;
    layer.erase("custom_classifications");
    c.WritePtree(layer,"");
    write_xml(argv[2],tree);
    std::ofstream file(argv[3]);
    for(auto scheme: {CatClassification::sequential_color_scheme,CatClassification::diverging_color_scheme,
                      CatClassification::qualitative_color_scheme}){
        for(int k=2;k<=10;k++){
            std::vector<wxColour> colors(k);
            CatClassification::PickColorSet(colors,scheme,k,false);
            for(auto& color:colors)file<<int(color.Red())<<' '<<int(color.Green())<<' '<<int(color.Blue())<<' ';
            file<<'\n';
        }
    }
    return 0;
}
'''

def sample():
    # Construct only the input. The fixture below is the C++ writer's output.
    return '''<project><title>Ceara</title><layers><layer>
    <datasource><type>GeoJSON</type><path>Ceara.geojson</path></datasource>
    <layername>Ceara</layername><title>Ceara</title>
    <custom_classifications><classification_definition>
    <title>IBEU &amp; Services</title><type>custom</type><num_cats>5</num_cats>
    <automatic_labels>false</automatic_labels><assoc_db_fld_name>sanitation</assoc_db_fld_name>
    <uniform_dist_min>0</uniform_dist_min><uniform_dist_max>1</uniform_dist_max>
    <breaks><break>0.4</break><break>0.6</break><break>0.8</break><break>0.9</break></breaks>
    <names><name>Very low</name><name>Low</name><name>Moderate</name><name>High</name><name>Very high</name></names>
    <color_scheme>sequential</color_scheme>
    </classification_definition></custom_classifications></layer></layers></project>'''

def verify(path):
    doc=ET.parse(path).getroot()
    items=doc.findall('layers/layer/custom_classifications/classification_definition')
    assert items
    return [verify_one(c) for c in items]

def verify_one(c):
    assert c.findtext('type')=='custom' and c.findtext('num_cats')=='5'
    assert [float(el.text) for el in c.findall('breaks/break')]==[.4,.6,.8,.9]
    assert c.findtext('automatic_labels')=='false'
    assert [el.text for el in c.findall('names/name')]==['Very low','Low','Moderate','High','Very high']
    return c

def main(t):
    legacy.require_source('DataViewer/CustomClassifPtree.cpp')
    entries=json.loads((build/'compile_commands.json').read_bytes())
    cmd=shlex.split(next(c for c in entries if c['file'].endswith('/DataViewer/CustomClassifPtree.cpp'))['command'])
    link=shlex.split(subprocess.check_output(['ninja','-C',str(build),'-t','commands','geoda'],
        text=True).splitlines()[-1].split('&&')[1])
    src=t/'driver.cpp'
    src.write_text(driver)
    subprocess.run([*cmd[:cmd.index('-o')],'-I'+str(old),'-c',src,'-o',t/'driver.o'],cwd=build,check=True)
    link[link.index('-o')+1]=t/'classic'
    subprocess.run([*link,t/'driver.o','-Wl,-e,_geoda_reference'],cwd=build,check=True)
    (t/'in.gda').write_text(sample())
    for project in [t/'in.gda',*map(Path,sys.argv[1:])]:
        subprocess.run([t/'classic',project.resolve(),t/'out.gda',t/'colors'],cwd=t,check=True,timeout=30)
        restored=verify(t/'out.gda')
        if project!=t/'in.gda':
            inputs=verify(project)
            assert len(inputs)==len(restored)
            def palette(d):
                return [[int(v.text) for v in el] for el in d.findall('colors/color')]
            for c,source in zip(restored,inputs):
                for key in ['title','assoc_db_fld_name','color_scheme']:
                    assert c.findtext(key)==source.findtext(key)
                assert len(palette(c))==5 and palette(source)==palette(c)
            print('PASS C++ project classifications',project.name,len(inputs))
            continue
        assert len(restored)==1
        colors={}
        with (t/'colors').open() as f:
            for scheme in ['sequential','diverging','qualitative']:
                colors[scheme]={}
                for k in range(2,11):
                    rgb=list(map(int,next(f).split()))
                    assert len(rgb)==k*3
                    colors[scheme][str(k)]=['#%02x%02x%02x'%tuple(rgb[i:i+3]) for i in range(0,len(rgb),3)]
        data=dict(revision=subprocess.check_output(['git','-C',old,'rev-parse','HEAD'],text=True).strip(),
                  files={s:legacy.digest(old/s) for s in ['DataViewer/CustomClassifPtree.cpp','Explore/CatClassification.cpp']},
                  fixture=legacy.digest(root/'assets/demo/Ceara.geojson'),xml=(t/'out.gda').read_text(),colors=colors)
        target=Path(__file__).with_name('legacy-classifications.json')
        if len(sys.argv)>1:
            assert data==json.loads(target.read_text())
        else:
            target.write_text(json.dumps(data,indent=2)+'\n')
        print('PASS 27 GeoDa palettes and a five-class IBEU definition')

with TemporaryDirectory() as temp:
    main(Path(temp))
