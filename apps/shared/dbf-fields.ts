type Table = {columns: {name: string}[]};
type Fields = {field: string}[];
// One rule for Table > Merge and both DBF writers. The format allows ten
// bytes, so limit suggestions to ASCII. Reserve suffixes case-insensitively.
function dbfNames(names: string[]){
  const used=new Set<string>();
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

function projectId(names: string[]){
  const used=new Set(names.map(n=>n.toLowerCase()));
  let id='geoda_id';
  while(used.has(id))id='_'+id;
  return id;
}

function suggestedNames(names: string[]){
  return dbfNames([projectId(names),...names]).slice(1);
}

// The first column is the generated feature ID. It participates in
// collision checks but cannot be renamed by a client.
function outputNames(names: string[],aliases: [string,string][]=[]){
  const all=[projectId(names),...names];
  const suggested=dbfNames(all);
  const changes=new Map<string,string>();
  for(const [field,value] of aliases){
    if(!names.includes(field)||changes.has(field))throw Error('Choose existing fields only once.');
    if(typeof value!=='string'||!/^[A-Za-z_][A-Za-z0-9_]{0,9}$/.test(value))
      throw Object.assign(Error('Use 1–10 letters, digits or underscores. Do not start with a digit.'),{fields:[field]});
    changes.set(field,value);
  }
  const out=all.map((name,i)=>changes.get(name)??suggested[i]!);
  const seen=new Set<string>(),duplicates=new Set<string>();
  for(const value of out){
    const key=value.toLowerCase();
    if(seen.has(key))duplicates.add(key);
    seen.add(key);
  }
  if(duplicates.size)throw Object.assign(Error('Duplicate field name'),{
    fields:names.filter((_,i)=>duplicates.has(out[i+1]!.toLowerCase()))
  });
  return out;
}

function dbfSuggestions(main: Table,fields: Fields){
  const source=main.columns.filter(c=>!['geometry','__geoda_id'].includes(c.name)).map(c=>c.name);
  const names=[...source,...fields.map(f=>f.field.trim())];
  return suggestedNames(names).slice(source.length);
}
function unfit(main: Table,fields: Fields){
  const aliases=dbfSuggestions(main,fields);
  return fields.some(({field},i)=>aliases[i]!==field.trim());
}
export {dbfNames,projectId,suggestedNames,outputNames,dbfSuggestions,unfit};
