const fs=require('node:fs');
const assert=require('node:assert/strict');
const {connection}=require('../../apps/shared/database-reader.cjs');
async function verify(){
  const sql=connection({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'},true);
  try{
    for(const mode of process.argv.slice(2)){
      const report=JSON.parse(fs.readFileSync('runs/phase333/'+mode+'.json'));
      const rows=await sql`select geoda_id, "Date" as day, public.st_srid(geometry) as srid,
        public.st_x(public.st_transform(geometry,4326)) as lon,public.st_y(public.st_transform(geometry,4326)) as lat
        from public.${sql('November_'+mode)}`;
      assert.equal(rows.length,207);
      assert.deepEqual(rows.map(r=>r.geoda_id).sort(),report.keys.sort());
      assert(rows.every(r=>r.day.startsWith('11/')&&r.srid===32616&&r.lon>-88&&r.lon<-87&&r.lat>41&&r.lat<43));
      console.log('PASS',mode,rows.length,'November keys, dates, projected SRID and position');
    }
  }finally{await sql.end()}
}
verify().catch(e=>{console.error(e);process.exitCode=1});
