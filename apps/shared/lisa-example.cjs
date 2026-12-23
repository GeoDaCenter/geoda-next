// Shared recipes for the Sample Data menus, Web links and DuckDB fixtures.
const {checkedViews}=require('./view-state.cjs');
const chicago={sample:'ChicagoSDOH',fields:['ChldPvt14','EP_CROWD','EP_UNINSUR']};
const knn={neighborCount:6,metric:'euclidean',epsg:3435};
const examples=[
  {id:'local-moran',label:'Oaxaca · Local Moran (Fig. 16.2)',file:'Oaxaca-Local-Moran.gda',
    options:{cluster:true,significance:true}},
  {id:'conditional-moran',label:'Oaxaca · Conditional Cluster Map (Fig. 16.15)',file:'Oaxaca-Conditional-Moran.gda',
    options:{horizontalField:'p_PIND10',hm:'geojenks',hk:2,significance:false}},
  {id:'compare-moran',label:'Oaxaca · Compare Local Statistics (Ch. 17)',file:'Oaxaca-Compare-Moran.gda',
    options:{compareKind:'medianLocal',compareMap:'significance'}},
  {id:'compare-rates',label:'Oaxaca · Raw and EB Rates (Fig. 17.10)',file:'Oaxaca-Compare-Rates.gda',
    field:'p_DIS20',options:{compareKind:'ebLocal',compareField:'DIS20',compareSecond:'PTOT20'}},
  {id:'bivariate-moran',sample:'ChicagoSDOH',label:'Chicago · Bivariate Local Moran (Fig. 18.5)',
    file:'Chicago-Bivariate-Moran.gda',kind:'localBi',fields:['ChldPvt14','EP_CROWD'],
    options:{compareKind:'reverse',weights:'@knn',...knn,threshold:.01}},
  {...chicago,id:'geary-multi',label:'Chicago · Multivariate Local Geary (Fig. 18.11)',kind:'gearyMulti',
    file:'Chicago-Multivariate-Geary.gda',options:{weights:'@knn',...knn,threshold:.01,scatter:true,significance:false}},
  {...chicago,id:'neighbor-match',label:'Chicago · Local Neighbor Match (Fig. 18.15)',kind:'neighborMatch',
    file:'Chicago-Neighbor-Match.gda',options:{...knn,threshold:.001}}
];
const find=id=>examples.find(item=>item.id===id);
const sample=item=>item.sample??'Oaxaca';
function views(example){
  return checkedViews([{kind:example.kind??'lisa26',fields:example.fields??[example.field??'p_PHA10'],
    options:{weights:'',seed:123456789,ranges:6,permutations:999,threshold:.05,...example.options},
    rect:{x:24,y:134,width:1090,height:688}}]);
}
module.exports={examples,find,sample,views};
