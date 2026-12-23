// Screen offsets are in logical pixels relative to the toolbar display.
// Do not put machine-specific display IDs, names or absolute origins in projects.
function displayHint(rect){
  const offset=rect?.screenOffset;
  return Array.isArray(offset)&&offset.length===2&&
    offset.every(n=>Number.isInteger(n)&&Math.abs(n)<=65536)&&offset.some(Boolean)
    ?{screenOffset:[...offset]}:{};
}
function localRect(bounds,display,home){
  const {x,y,width,height}=bounds;
  const offset=[display.bounds.x-home.bounds.x,display.bounds.y-home.bounds.y];
  return {x:x-display.workArea.x,y:y-display.workArea.y,width,height,...displayHint({screenOffset:offset})};
}
function resolveScreen(rect,home,displays){
  const offset=displayHint(rect).screenOffset;
  if(!offset)return home;
  return displays.find(d=>d.bounds.x===home.bounds.x+offset[0]&&d.bounds.y===home.bounds.y+offset[1])??home;
}
// Keep layout metadata separate from a linked map's saved options.
function geometry(rect){
  if(!rect)return;
  const {x,y,width,height}=rect;
  return {x,y,width,height,...displayHint(rect)};
}
function otherAreas(home,displays){
  return displays.flatMap(d=>{
    const {screenOffset}=localRect(d.workArea,d,home);
    return screenOffset?[{...d.workArea,screenOffset}]:[];
  });
}
module.exports={otherAreas,displayHint,localRect,resolveScreen,geometry};
