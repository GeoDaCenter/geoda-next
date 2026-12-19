// One rule for Table > Merge and both DBF writers. The format allows ten
// bytes, so limit suggestions to ASCII. Reserve suffixes case-insensitively.
function dbfNames(names){
  const used=new Set();
  return names.map(name=>{
    const base=name.replace(/[^A-Za-z0-9_]/g,'_').replace(/^(?=\d)/,'_')||'_';
    let key=base.slice(0,10);
    for(let j=1;used.has(key.toLowerCase());j++) {
      const suffix='_'+j;
      key=base.slice(0,10-suffix.length)+suffix;
    }
    used.add(key.toLowerCase());
    return key;
  });
}

function dbfSuggestions(main,fields){
  const source=main.columns.filter(c=>!['geometry','__geoda_id'].includes(c.name)).map(c=>c.name);
  const names=[...source,...fields.map(f=>f.field.trim())];
  // File > Save As places a synthetic project key before all user fields.
  const used=new Set(names.map(n=>n.toLowerCase()));
  let id='geoda_id';
  while(used.has(id))id='_'+id;
  return dbfNames([id,...names]).slice(source.length+1);
}
function unfit(main,fields){
  const aliases=dbfSuggestions(main,fields);
  return fields.some(({field},i)=>aliases[i]!==field.trim());
}
module.exports={dbfNames,dbfSuggestions,unfit};
