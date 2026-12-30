const fs=require('node:fs');
const assert=require('node:assert/strict');
const {connection}=require('../../apps/shared/database-reader.mts');
async function verify(){
  const sql=connection({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'},true);
  try{
    for(const mode of process.argv.slice(2)){
      const dir='runs/phase342/';
      const report=JSON.parse(fs.readFileSync(dir+mode+'.json'));
      const rows=await sql`select districtno,"AGG_COUNT" as n,"2000_POP" as a,"2010_POP" as b,"TOT_POP" as c
        from public.${sql('Totals_'+mode)} order by districtno`;
      const [{n}]=await sql`select count(*) as n from information_schema.columns
        where table_schema='public' and table_name=${'Totals_'+mode} and column_name='geometry'`;
      assert.equal(Number(n),0);
      assert.equal(rows.length,9);
      rows.forEach((r,i)=>{
        assert.deepEqual([r.districtno,r.n,r.a,r.b,r.c].map(Number),report.reference[i]);
      });
      for(const [file,data] of Object.entries(report.files)){
        fs.writeFileSync(dir+mode+'-'+file,Buffer.from(data,'base64'));
      }
      console.log('PASS',mode,'9 grouped rows without geometry and all three sums');
    }
  }finally{await sql.end()}
}
verify().catch(e=>{console.error(e);process.exitCode=1});
