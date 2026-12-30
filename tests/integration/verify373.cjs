const assert=require('node:assert/strict');
const fs=require('node:fs');
const {connection}=require('../../apps/shared/database-reader.mts');
async function verify(){
  const sql=connection({host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'},true);
  try{
    const data=JSON.parse(fs.readFileSync('assets/demo/Oaxaca.geojson')).features.map(f=>f.properties);
    const group=p=>Number(p.ALTID>=1807&&p.ALTID<=2616);
    const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
    for(const mode of process.argv.slice(2)){
      for(const kind of ['Dummy','Fit']){
        const rows=await sql`SELECT * FROM public.${sql(kind+'_'+mode)} ORDER BY "STID"`;
        assert.equal(rows.length,1140);
        assert.equal(Object.keys(rows[0]).length,kind==='Fit'?9:7);
        for(const [period,field] of ['p_PHA00','p_PHA20'].entries()){
          const means=[0,1].map(g=>{
            const people=data.filter(p=>group(p)===g);
            return people.reduce((s,p)=>s+p[field],0)/people.length;
          });
          data.forEach((p,i)=>{
            const j=period*570+i,g=group(p),r=rows[j];
            assert.deepEqual([Number(r.STID),r.KEY,r.PERIOD,r.TIME,r.SPACE,r.INTERACT],
              [j+1,String(p.ID),String(2000+period*20),period,g,period*g]);
            close(r.p_PHA,p[field]);
            if(kind==='Fit'){close(r.OLS_PREDIC,means[g]);close(r.OLS_RESIDU,p[field]-means[g])}
          });
        }
        console.log('PASS PostgreSQL',kind,mode,rows.length);
      }
    }
  }finally{await sql.end()}
}
verify().catch(e=>{console.error(e);process.exitCode=1});
