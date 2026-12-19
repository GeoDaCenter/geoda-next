// Menu identifiers are shared by Electron's native popup and Web's popup.
// Picking a shape affects only the initiating plot, never all open maps.
const shapes = {rectangle:'Rectangle',circle:'Circle',line:'Line'};
const mapTools = {
  centers:['Shape Centers','mean'],
  thiessen:['Thiessen Polygons','display'],
  tree:['Minimum Spanning Tree','display'],
};
function popupTemplate({shape,map,background},choose) {
  return [
    {label:'Selection Shape',submenu:Object.entries(shapes).map(([id,label])=>({
      id:'brush-'+id,label,type:'radio',checked:shape===id,click:()=>choose(id),
    }))},
    {label:'Invert Selection',click:()=>choose('invert')},
    {label:'Save Selection',click:()=>choose('indicator')},
    ...(map?[
      {type:'separator'},
      ...Object.entries(mapTools).map(([id,[label]])=>({label,click:()=>choose(id)})),
      {type:'separator'},
      {label:'Basemap',type:'checkbox',checked:!!background,click:()=>choose('background')},
    ]:[]),
  ];
}
module.exports={shapes,mapTools,popupTemplate};
