const {DuckDBInstance}=require('@duckdb/node-api');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const format=require('../shared/project-db.cjs');

async function using(file,readOnly,use){
  const db=await DuckDBInstance.create(':memory:',{threads:'1'});
  let conn;
  try{
    conn=await db.connect();
    const run=async sql=>(await conn.runAndReadAll(sql)).getRowsJS();
    await format.restrict(run,[file,file+'.wal']);
    await run('ATTACH '+format.literal(file)+' AS gda (TYPE DUCKDB'+(readOnly?', READ_ONLY':'')+')');
    return await use(run);
  }finally{
    conn?.closeSync();
    db.closeSync();
  }
}

// Only the private staging copy is attached. Never replay a sidecar WAL or
// open a project-supplied filename. Rename after a full readback succeeds.
const destination=require('./project-target.cjs');
async function project({source,target,save,views,expected=null}){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'workspace-'));
  const file=path.join(dir,'project.duckdb');
  try{
    const stat=await fs.stat(source);
    if(!stat.isFile()||stat.size>format.maxFile)throw Error('Choose a project file up to 512 MiB.');
    if(save){
      const text=format.attachViews(await fs.readFile(source,'utf8'),views);
      await using(file,false,run=>format.write(run,text));
      if((await fs.stat(file)).size>format.maxFile)throw Error('Database exceeds 512 MiB.');
      if(await using(file,true,format.read)!==text)throw Error('Database round trip changed project data.');
      const tmp=path.join(path.dirname(target),'.geoda-'+crypto.randomUUID()+'.tmp');
      await fs.copyFile(file,tmp,fs.constants.COPYFILE_EXCL);
      try{
        const handle=await fs.open(tmp,'r+');
        try{await handle.sync()}finally{await handle.close()}
        destination.publish(tmp,target,expected);
      }finally{await fs.rm(tmp,{force:true})}
    }else{
      await fs.copyFile(source,file);
      const handle=await fs.open(file,'r');
      try{format.header((await handle.read(Buffer.alloc(16))).buffer)}finally{await handle.close()}
      const opened=format.detachViews(await using(file,true,format.read));
      await fs.writeFile(target,opened.text,{flag:'wx',mode:0o600});
      return opened.views;
    }
    return true;
  }finally{await fs.rm(dir,{recursive:true,force:true})}
}
module.exports={project};
