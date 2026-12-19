// An in-memory list scoped to this application session. Neither project
// snapshots nor UI metadata carry paths, file handles or imported bytes.
function recentFiles(uuid=()=>crypto.randomUUID()){
  let entries=[];
  function remember(source,project){
    const layer=project?.layers?.find(l=>l.active);
    if(!source?.key||!layer)return;
    const prior=entries.find(item=>item.source.key===source.key);
    const info={id:prior?.info.id||uuid(),name:source.name,rows:layer.rows,epsg:layer.epsg};
    const rest=entries.filter(e=>e!==prior);
    entries=[{source,info},...rest.slice(0,7)];
  }
  async function act(action,id,reopen){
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
function browserSource(files){
  if(!files?.length)return;
  const main=files.find(f=>/\.shp$/i.test(f.name))||files[0];
  return {key:main,name:main.name,files:Array.from(files)};
}

module.exports={recentFiles,browserSource};
