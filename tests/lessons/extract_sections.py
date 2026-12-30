"""Read only chapter numbers and links from two local copies of the official tables of contents."""
from pathlib import Path
import json
import re
import sys

def extract(folder):
    result={}
    for volume, (entries,chapters) in enumerate([(489,21),(209,12)],1):
        raw=(folder/(str(volume)+'.html')).read_text()
        items=re.findall(r'<li class="chapter" data-level="([\d.]+)" data-path="[^"]+"><a href="([^"]+)"',raw)
        if len(items)!=entries or len(dict(items))!=entries or len({url for _,url in items})!=entries:
            raise ValueError('Review changed contents of volume '+str(volume))
        if [int(n) for n,_ in items if '.' not in n]!=list(range(1,chapters+1)):
            raise ValueError('Chapter order changed')
        for label,url in items:
            if ':' in url or url.startswith('/') or '..' in url:
                raise ValueError('Unexpected chapter URL')
            result[f'{volume}/{label}']=url
    return result

if __name__=='__main__':
    result=extract(Path(sys.argv[1]))
    Path('tests/lessons/sections.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
