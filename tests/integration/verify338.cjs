const fs=require('node:fs');
const assert=require('node:assert/strict');
const {connection}=require('../../apps/shared/database-reader.cjs');
async function verify(){
  const sql=connection({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'},true);
  try{
    for(const mode of process.argv.slice(2)){
      const dir='runs/phase338/';
      const report=JSON.parse(fs.readFileSync(dir+mode+'.json'));
      const rows=await sql`select "POLY_ID" as id,"COL" as x,"ROW" as y,public.st_srid(geometry) as srid,
        public.st_area(geometry) as area,public.st_xmin(geometry) as leftx,public.st_ymax(geometry) as topy
        from public.${sql('Mesh_'+mode)} order by "POLY_ID"`;
      assert.equal(rows.length,6);
      rows.forEach((r,i)=>{
        assert.equal(r.srid,3857);
        assert.equal(r.id,i+1);
        assert.equal(r.x,i%3+1);
        assert.equal(r.y,Math.floor(i/3)+1);
        assert(Math.abs(r.area-1e6)<0.01&&Math.abs(r.leftx-1000*(r.x-1))<1e-6&&Math.abs(r.topy-1000*(3-r.y))<1e-6);
      });
      for(const [file,data] of Object.entries(report.files)){
        if(file.endsWith('_points.csv'))assert.equal(data,1412);
        else fs.writeFileSync(dir+mode+'-'+file,Buffer.from(data,'base64'));
      }
      console.log('PASS',mode,'6 generated PostGIS polygons and projected bounds');
    }
  }finally{await sql.end()}
}
verify().catch(e=>{console.error(e);process.exitCode=1});
