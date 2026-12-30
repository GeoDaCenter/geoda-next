// An in-memory list scoped to this application session. Neither project
// snapshots nor UI metadata carry paths, file handles or imported bytes.
type BrowserSource={key: File; name: string; files: File[]};
type RecentLayer={active?: boolean; rows?: number; epsg?: number};
type RecentEntry<T>={source: T; info: {id: string; name: string; rows: number|undefined; epsg: number|undefined}};
export function recentFiles<T extends {name: string; key: string|File}=BrowserSource>(uuid: ()=>string=()=>crypto.randomUUID()){
  let entries: RecentEntry<T>[]=[];
  function remember(source: T|null|undefined,project: {layers: RecentLayer[]}){
    const layer=project?.layers?.find(l=>l.active);
    if(!source?.key||!layer)return;
    const prior=entries.find(item=>item.source.key===source.key);
    const info={id:prior?.info.id||uuid(),name:source.name,rows:layer.rows,epsg:layer.epsg};
    const rest=entries.filter(e=>e!==prior);
    entries=[{source,info},...rest.slice(0,7)];
  }
  async function act(action: string,id: string|undefined,reopen: (source: T)=>Promise<void>){
    if(action==='clear')entries=[];
    else if(action==='forget'||action==='open'){
      const entry=entries.find(e=>e.info.id===id);
      if(!entry)throw Error('File no longer in Recent. Choose it again from File.');
      if(action==='forget')entries=entries.filter(e=>e!==entry);
      else await reopen(entry.source);
    }else if(action!=='list')throw Error('Unknown Recent action.');
    return entries.map(e=>({...e.info}));
  }
  return {remember,act};
}

// Keep the original File objects, including sidecars. Browser name/size/date
// cannot establish file identity across separate selections of different paths.
export function browserSource(files: File[]): BrowserSource | undefined{
  if(!files?.length)return;
  const main=files.find(f=>/\.shp$/i.test(f.name))||files[0]!;
  return {key:main,name:main.name,files:Array.from(files)};
}
