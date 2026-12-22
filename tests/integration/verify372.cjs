const assert=require('node:assert/strict');
const fs=require('node:fs');
const {connection}=require('../../apps/shared/database-reader.cjs');
async function verify(){
  const sql=connection({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'},true);
  try{
    for(const mode of process.argv.slice(2)){
      const name='SpaceTime_'+mode;
      const report=JSON.parse(fs.readFileSync('runs/phase372/'+mode+'.json'));
      assert.ok(report.status.includes(name));
      const rows=await sql`SELECT * FROM public.${sql(name)} ORDER BY "STID"`;
      assert.equal(rows.length,1710);
      rows.forEach((r,i)=>{
        const j=Math.floor(i/570);
        assert.equal(Number(r.STID),i+1);
        assert.equal(Number(r.SELECT),Number(i%570===0));
        assert.equal(r.TIME,String(2000+j*10));
        for(let k=0;k<3;k++)assert.equal(r['T_'+(2000+10*k)],Number(k===j));
        if(j===1)assert.equal(r.Cars,null);
        if(i===0||i===1140)assert.equal(r.Cars,report.first[j/2]);
      });
      console.log('PASS PostgreSQL',name,rows.length);
    }
  }finally{await sql.end()}
}
verify().catch(e=>{console.error(e);process.exitCode=1});
