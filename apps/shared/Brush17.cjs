// Menu identifiers are shared by Electron's native popup and Web's popup.
// Picking a shape affects only the initiating plot, never all open maps.
const {rateTools} = require('./rates19.cjs');
const shapes = {rectangle:'Rectangle',circle:'Circle',line:'Line'};
const mapTools = Object.fromEntries(Object.entries(require('./geometry18.json'))
  .map(([id,{label}])=>[id,[label,id==='centers'?'mean':'display']]));
function popupTemplate({shape,map,background,pointLayer},choose) {
  return [
    {label:'Selection Shape',submenu:Object.entries(shapes).map(([id,label])=>({
      id:'brush-'+id,label,type:'radio',checked:shape===id,click:()=>choose(id),
    }))},
    {label:'Invert Selection',click:()=>choose('invert')},
    {label:'Save Selection',click:()=>choose('indicator')},
    ...(map?[
      {type:'separator'},
      {label:'Change Current Map Type',click:()=>choose('mapType')},
      ...(pointLayer?[{label:'Heat Map',click:()=>choose('heat30')}]:[]),
      {label:'Connectivity',submenu:[{label:'Show Selection and Neighbors',click:()=>choose('connectivity')}]},
      {label:'Rates',submenu:Object.entries(rateTools).map(([id,label])=>({
        id:'rates-'+id,label,click:()=>choose(id),
      }))},
      {label:'Legend Options…',click:()=>choose('legendOptions')},
      {label:'Save Categories',click:()=>choose('saveCategories')},
      {label:'Custom Breaks',click:()=>choose('editCategories')},
      {type:'separator'},
      ...Object.entries(mapTools).map(([id,[label]])=>({label,click:()=>choose(id)})),
      {type:'separator'},
      {label:'Basemap',type:'checkbox',checked:!!background,click:()=>choose('background')},
    ]:[]),
  ];
}
module.exports={shapes,mapTools,rateTools,popupTemplate};
