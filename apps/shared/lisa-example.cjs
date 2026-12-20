// One recipe for the two Sample Data menus, Web link and DuckDB fixture.
const {checkedViews}=require('./view-state.cjs');
const id='local-moran';
const label='Oaxaca · Local Moran (Fig. 16.2)';
const sample='Oaxaca';
function views(){
  return checkedViews([{kind:'lisa26',fields:['p_PHA10'],
    options:{weights:'',seed:123456789,ranges:6,permutations:999,threshold:.05},
    rect:{x:24,y:134,width:1090,height:688}}]);
}
module.exports={id,label,sample,views};
