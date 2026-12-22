// Menu identifiers are shared by Electron's native popup and Web's popup.
// Picking a shape affects only the initiating plot, never all open maps.
const {rateTools} = require('./rates19.cjs');
const shapes = {rectangle:'Rectangle',circle:'Circle',line:'Line'};
const mapTools = Object.fromEntries(Object.entries(require('./geometry18.json'))
  .map(([id,{label}])=>[id,[label,id==='centers'?'mean':'display']]));
function popupTemplate({shape,map,overview,canUndo,profiles=[],mapStyle,pointLayer,activeWeights,neighbors},choose,language='en') {
  const items=[
    {label:'Selection Shape',submenu:Object.entries(shapes).map(([id,label])=>({
      id:'brush-'+id,label,type:'radio',checked:shape===id,click:()=>choose(id),
    }))},
    ...(overview?[{label:'Overview Variables…',click:()=>choose('overviewVariables')}]:[]),
    {label:'Undo Selection',enabled:!!canUndo,click:()=>choose('undo')},
    {label:'Invert Selection',click:()=>choose('invert')},
    {label:'Clear Selection',click:()=>choose('clear')},
    {label:'Save Selection',click:()=>choose('indicator')},
    ...(map?[
      {type:'separator'},
      {label:'Change Current Map Type',click:()=>choose('mapType')},
      ...(pointLayer?[{label:'Heat Map',click:()=>choose('heat30')}]:[]),
      {label:'Connectivity',submenu:[
        {id:'brush-neighbors',type:'checkbox',label:'Show Selection and Neighbors',enabled:!!activeWeights,
          checked:!!neighbors,click:()=>choose('neighbors')},
        ...(neighbors?[{id:'brush-neighbor-colors',label:'Change Fill and Outline Colors of Neighbors…',
          click:()=>choose('neighborColors')}]:[]),
        {id:'brush-connectivity',label:'Connectivity Map…',click:()=>choose('connectivity')},
      ]},
      {label:'Rates',submenu:Object.entries(rateTools).map(([id,label])=>({
        id:'rates-'+id,label,click:()=>choose(id),
      }))},
      {label:'Show Status Bar',type:'checkbox',checked:!mapStyle?.hide_status,click:()=>choose('statusBar')},
      {label:'Color',submenu:[
        {id:'map-outlines',label:'Outlines Visible',type:'checkbox',checked:mapStyle?.outlines!==false,click:()=>choose('outlineVisible')},
        {id:'map-boundary-option',label:'Show Map Boundary',type:'checkbox',checked:!!mapStyle?.boundary,
          enabled:mapStyle?.outlines===false,click:()=>choose('mapBoundary')},
        {id:'map-color',label:'Fill, Outline and Background Colors…',click:()=>choose('legendOptions')},
      ]},
      {label:'Layers & style…',click:()=>choose('layers')},
      {label:'Legend Options…',click:()=>choose('legendOptions')},
      {label:'Save Categories',click:()=>choose('saveCategories')},
      {label:'Custom Breaks',submenu:[
        {id:'brush-create-custom',label:'Create New Custom',click:()=>choose('newCategories')},
        {id:'brush-category-editor',label:'Category Editor',click:()=>choose('editCategories')},
        ...profiles.map(({title},i)=>({id:'brush-custom-'+i,label:title,click:()=>choose('custom:'+title)})),
      ]},
      {type:'separator'},
      ...Object.entries(mapTools).map(([id,[label]])=>({label,click:()=>choose(id)})),
      {type:'separator'},
      {label:'Basemap…',click:()=>choose('baseOptions')},
      {label:'Copy Image to Clipboard',click:()=>choose('copyImage')},
      {label:'Save Image As…',click:()=>choose('saveImage')},
    ]:[]),
  ];
  if(language==='zh'){
    const maps=require('./maps.zh.json'),plots=require('./plots.zh.json');
    const translate=item=>{
      // User-defined category names remain verbatim in every language.
      if(item.label&&!item.id?.startsWith('brush-custom-'))
        item.label=Object.hasOwn(plots,item.label)?plots[item.label]:Object.hasOwn(maps,item.label)?maps[item.label]:item.label;
      item.submenu?.forEach(translate);
    };
    items.forEach(translate);
  }
  return items;
}
module.exports={shapes,mapTools,rateTools,popupTemplate};
