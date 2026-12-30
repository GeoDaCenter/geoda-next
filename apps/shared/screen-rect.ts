import {isInteger,isRecord} from './guards.ts';
export type Bounds = {x: number;y: number;width: number;height: number};
export type Placement = Partial<Bounds> & {
  closed?: boolean; screenOffset?: number[]; scatterStyle?: Record<string,unknown>;
  outline?: Record<string,unknown>; mapGraph?: Record<string,unknown>;
};
type Screen = {bounds: Bounds;workArea: Bounds};
const validOffset=(n: unknown): n is number=>isInteger(n)&&Math.abs(n)<=65536;
// Screen offsets are in logical pixels relative to the toolbar display.
// Do not put machine-specific display IDs, names or absolute origins in projects.
export function displayHint(rect: unknown): {screenOffset?: [number,number]}{
  const offset=isRecord(rect)&&rect.screenOffset;
  return Array.isArray(offset)&&offset.length===2&&
    validOffset(offset[0])&&validOffset(offset[1])&&offset.some(Boolean)
    ?{screenOffset:[offset[0],offset[1]]}:{};
}
export function localRect(bounds: Bounds,display: Screen,home: Screen){
  const {x,y,width,height}=bounds;
  const offset=[display.bounds.x-home.bounds.x,display.bounds.y-home.bounds.y];
  return {x:x-display.workArea.x,y:y-display.workArea.y,width,height,...displayHint({screenOffset:offset})};
}
export function resolveScreen<T extends Screen>(rect: unknown,home: T,displays: readonly T[]){
  const offset=displayHint(rect).screenOffset;
  if(!offset)return home;
  return displays.find(d=>d.bounds.x===home.bounds.x+offset[0]&&d.bounds.y===home.bounds.y+offset[1])??home;
}
// Keep layout metadata separate from a linked map's saved options.
export function geometry(rect?: Partial<Bounds>|null){
  if(!rect)return;
  const {x,y,width,height}=rect;
  return {x,y,width,height,...displayHint(rect)};
}
export function otherAreas(home: Screen,displays: readonly Screen[]){
  return displays.flatMap(d=>{
    const {screenOffset}=localRect(d.workArea,d,home);
    return screenOffset?[{...d.workArea,screenOffset}]:[];
  });
}
