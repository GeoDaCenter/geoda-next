const labels=require('./category18.json');
const maps=require('./statmaps19.json');
const {Rates}=require('./commands.json');
const variableClasses=['geoquantile','geojenks','geoequal'];
const counts=Array.from({length:9},(_,i)=>i+2);
function classification(method){
  const id='map-'+method,label=labels[method];
  if(variableClasses.includes(method))return {id,label,children:counts.map(k=>({
    id:id+'-'+k,label:String(k),kind:'mapView',facet:{method,k}
  }))};
  return {id,label,kind:'mapView',facet:{method}};
}
const plain={id:'map-themeless',label:'Themeless Map',kind:'mapView',facet:{method:'themeless'}};
const first=['geoquantile','percentile','box15','box30','stddev','unique'].map(classification);
const last=['geojenks','geoequal'].map(classification);
const types=[plain,...first,...last];
const study=kind=>({id:kind,label:maps[kind],kind});
const rates={id:'maps',label:'Rates-Calculated Map',children:Object.entries(Rates)
  .filter(([id])=>id!=='change').map(([kind,label])=>({id:'map-'+kind,kind,label:kind==='rate'?'Raw Rate':label}))};
const menu=[plain,...first,study('colocation'),...last,
  {id:'map-custom',label:'Custom Breaks',children:[
    {id:'map-custom-new',label:'Create New Custom',kind:'categories',facet:'new'},
    {id:'map-custom-edit',label:'Category Editor',kind:'categories',facet:'edit'}]},
  rates,...require('./toolbarMenus.json').legacy.Map,study('cartogram'),study('movie'),
  {id:'map-categories-save',label:'Save Categories',kind:'categories',facet:'save'},
  {id:'heat30',kind:'heat30',label:'Heat Map'},study('compare')];
function menuFor(profiles=[]){
  return menu.map(item=>item.id!=='map-custom'?item:{...item,children:[
    ...item.children,...profiles.map(({title},i)=>({id:'map-profile-'+i,label:title,
      kind:'mapView',facet:{method:'custom:'+title}}))
  ]});
}
module.exports={menu,menuFor,types,variableClasses,counts};
