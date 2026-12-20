// Shared recipes for the Sample Data menus, Web links and DuckDB fixtures.
const {checkedViews}=require('./view-state.cjs');
const examples=[
  {id:'local-moran',label:'Oaxaca · Local Moran (Fig. 16.2)',file:'Oaxaca-Local-Moran.gda'},
  {id:'conditional-moran',label:'Oaxaca · Conditional Cluster Map (Fig. 16.15)',file:'Oaxaca-Conditional-Moran.gda',
    options:{horizontalField:'p_PIND10',hm:'geojenks',hk:2,significance:false}}
];
const find=id=>examples.find(item=>item.id===id);
const sample='Oaxaca';
function views(example){
  return checkedViews([{kind:'lisa26',fields:['p_PHA10'],
    options:{weights:'',seed:123456789,ranges:6,permutations:999,threshold:.05,...example.options},
    rect:{x:24,y:134,width:1090,height:688}}]);
}
module.exports={examples,find,sample,views};
