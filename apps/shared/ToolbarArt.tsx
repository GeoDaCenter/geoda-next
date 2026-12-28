// Vector artwork for the main GeoDa toolbar. Keep the visual cues in
// rc/toolbar.xrc at their original positions, even at 24 CSS pixels.
import React from 'react';

const violet='#7437ab', blue='#279ac8', green='#70ae28', gold='#f39d13',
  ink='#425976', grid='#9bafc1', lilac='#efe6fb', sky='#dcf2ff', white='#fff';
const line=(d: string,stroke=ink,strokeWidth=1.55)=><path {...{d,stroke,strokeWidth}} fill="none"/>;
const dot=(cx: number,cy: number,r: number,fill=violet)=><circle {...{cx,cy,r,fill}}/>;
const box=(x: number,y: number,width: number,height: number,fill: string,rx=1)=><rect {...{x,y,width,height,rx,fill}}/>;
const axes=line('M3 3v18h18',grid);
const folder=<path fill="#156c9c" d="M2 6a2 2 0 0 1 2-2h5l2.5 2.5H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z"/>;
const points=<>{dot(6.5,12,1.45,gold)}{dot(10,17,1.45,gold)}{dot(11,6,1.45,gold)}
  {dot(16,13,1.45,gold)}{dot(19.5,8.5,1.45,gold)}{dot(17,18.5,1.1,gold)}</>;
const chart=<>{axes}{points}{line('M5.5 18 20 3.5',violet,2.2)}</>;
function matrixCell(x: number,y: number,letter=false){
  return <g transform={'translate('+x+','+y+')'}>
    {letter?line('M1 7V1l2.5 3.5L6 1v6',violet):<>
      {line('M1 7 7 1',violet,1.7)}{dot(2,2,1.2,gold)}{dot(6,6,1.2,gold)}</>}
  </g>;
}
function matrix(moran=false){
  return <>{line('M2 1.5v21h20M12 2v20M2 12h20',grid,1.3)}
    {matrixCell(3.5,2,moran)}{matrixCell(13.5,2)}{matrixCell(3.5,13.5)}{matrixCell(13.5,13.5)}</>;
}
const artwork={
  OPEN:<>{folder}{box(5,8,14,6,sky)}
    <path d="M1 11a1.5 1.5 0 0 1 1.5-1.6h19A1.5 1.5 0 0 1 23 11l-2 8a2 2 0 0 1-2 1.5H5A2 2 0 0 1 3 19Z" fill="#37add7"/></>,
  CLOSE:<>{folder}{box(2,8.5,20,12,blue,2)}{dot(12,14.5,5.4,'#173a54')}
    {line('M10 12.5l4 4m0-4-4 4',white,1.8)}</>,
  SAVE:<><path fill={violet} d="M4 2.5h13l4.5 4.6V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4.5a2 2 0 0 1 2-2Z"/>
    {box(6,2.5,10,7,white)}{box(12,3.5,2.6,4.6,violet,.4)}
    {box(5,12,13.5,7,white)}{line('M8 15.5h7.5',gold,2)}</>,
  TABLE:<><rect x="2" y="3" width="20" height="18" rx="2.5" fill="#f6fbff" stroke={ink} strokeWidth="1.5"/>
    {line('M2.8 13h18.4M2.8 17h18.4M8.5 9v11M15.5 9v11',grid,1.25)}
    <path fill={blue} d="M1.25 6A3.75 3.75 0 0 1 5 2.25h14A3.75 3.75 0 0 1 22.75 6v3H1.25Z"/></>,
  'tools-menu':<g transform="rotate(-43 12 12)">
    {box(10,6,4,18,'#eb8613',1.6)}{box(5,2,11,6,violet,1.2)}
    <path fill={violet} d="M14 2q6 0 7 7l-5-2h-2Z"/>{box(2,1.5,2,7,violet,.8)}</g>,
  weights22:line('M2.5 4 7 20l5-13.5L17 20l4.5-16',violet,3.6),
  MAP:<><path d="M2.5 3 21.5 7.5 18 21 1.5 16Z" fill={lilac} stroke={violet} strokeWidth="1.7"/>
    <path d="M8 4.5 15.5 6 14 12 6.5 10Z" fill={white}/>
    {line('M8 4.5 6.5 10l-4.5-1M6.5 10l13.5 3.5M15.5 6 14 12m-4-1-2 7',violet,1.55)}</>,
  cartogram:<>{dot(6,8,3.4,violet)}{dot(14.2,5,3.1,blue)}{dot(18.2,12.7,4.5,green)}
    {dot(9.4,17.2,4.5,gold)}{dot(3,15.3,1.7,green)}{dot(10.9,10.8,1.4,violet)}</>,
  movie:<>{dot(12,12,10,violet)}<path fill={white} d="M9 6.8 18 12l-9 5.2Z"/></>,
  categories:<>{box(2,2,15,4.2,blue)}{box(2,8.25,15,4.2,violet)}{box(2,14.5,15,4.2,green)}
    <path d="M14 11 23 16l-4 .9 3 4.5-2.8 1.6-3-4.6-2.2 3Z" fill={gold} stroke={white} strokeWidth="1"/></>,
  HISTOGRAM:<>{axes}{box(4.5,13,3.3,7,gold,.65)}{box(8.8,7,3.3,13,green,.65)}
    {box(13.1,3,3.3,17,violet,.65)}{box(17.4,10,3.3,10,blue,.65)}</>,
  box:<>{line('M6.5 6v15M4 6h5M4 21h5M17.5 2v16M15 2h5M15 18h5',ink,1.45)}
    {box(2,10,9,8,blue)}{box(13,5,9,9,gold)}{line('M2.5 14.5h8M13.5 9h8',white,1.6)}</>,
  SCATTER:chart,
  matrix:matrix(),
  bubble:<>{axes}{dot(7.5,6,2.4)}{dot(13,10,3.4,gold)}{dot(8,16,3.1)}
    {dot(18,6,2.5,green)}{dot(18,15.5,3.9,green)}</>,
  '3d':<><path d="M2 5.5 12 2l10 3.5V18l-10 4-10-4Z" fill="#edf4fa" stroke={ink} strokeWidth="1.45"/>
    {line('M2 5.5 12 9l10-3.5M12 9v13M2 18l10-4 10 4',grid,1.35)}
    {dot(6,11,1.55,gold)}{dot(10,14,1.6,gold)}{dot(14,11,1.45,gold)}{dot(18,14,1.6,gold)}{dot(15,6,1.25,gold)}</>,
  pcp:<>{line('M2 3h20M2 12h20M2 21h20',grid,1.35)}
    {line('M4 3 9 12l-5 9',violet,1.7)}{line('M10 3 12 12l5 9',green,1.7)}
    {line('M20 3 15 12l6 9',gold,1.7)}{dot(4,3,1.5)}{dot(9,12,1.5)}{dot(4,21,1.5)}</>,
  conditional:<>{box(2,2,20,20,white,2)}{box(2,8.5,6.7,6.8,blue,0)}{box(15.3,2,6.7,6.5,blue,1)}
    {box(8.7,15.3,6.6,6.7,blue,0)}
    {line('M8.7 2v20M15.3 2v20M2 8.5h20M2 15.3h20',grid,1.25)}
    <rect x="2" y="2" width="20" height="20" rx="2" stroke={ink} strokeWidth="1.5" fill="none"/></>,
  clusters:<>{dot(4.4,9,2.7,green)}{dot(10.8,10,2.7,green)}{dot(6.2,15,2.4,green)}
    {dot(13,4,2.35)}{dot(19.4,4.7,3)}{dot(17.6,10.8,2.25)}
    {dot(12.2,16,2.45,blue)}{dot(7.7,20.6,2.2,blue)}{dot(18.1,20,2.3,blue)}</>,
  'moran-menu':matrix(true),
  'pair-menu':<>{axes}{box(4.5,16,3.2,4,green,.5)}{box(9,11,3.2,9,violet,.5)}
    {box(13.5,13,3.2,7,blue,.5)}{box(18,16,3.2,4,gold,.5)}
    {line('M5.5 4 11 6l4.5 3 5 3',ink,1.6)}{dot(5.5,4,1.7,gold)}{dot(11,6,1.7,violet)}{dot(15.5,9,1.6,gold)}{dot(20.5,12,1.5,violet)}</>,
  'lisa-menu':<>{box(2,2,20,20,'#fffbf1',2)}
    <path d="M10 2h10q2 0 2 2v6L9 7ZM2 14l11 2-1 6H4a2 2 0 0 1-2-2Z" fill="#ffc54f"/>
    {line('M2 5.5 22 10M2 14l20 4M10 2 9 7M7 7l-2 7M17 9l-3 7M13 16l-1 6',ink,1.35)}
    <rect x="2" y="2" width="20" height="20" rx="2.3" stroke={ink} strokeWidth="1.5" fill="none"/></>,
  time:<><circle cx="12" cy="12" r="9.3" fill={lilac} stroke={violet} strokeWidth="2.5"/>
    {line('M12 5.5V12h5.5',ink,2.1)}{dot(12,12,1.65,gold)}</>,
  averages:<>{axes}{line('M5 8 10 3l5 4 5-4',gold,1.85)}{line('M5 14 10 9l5 4 5-4',violet,1.85)}
    {line('M5 19 10 15l5 4 5-4',green,1.85)}</>,
  regression:<>{line('M2.5 10V2.5h3a2 2 0 0 1 0 4h-3m3 0L8 10',violet,2)}
    {line('M15 8.2h-5v7.6h5M10 12h4',green,2)}
    {line('M22 15a3.4 3.4 0 0 0-5.3 3.1c0 3.5 2.5 4.3 5.3 3v-3h-2',gold,2)}</>,
};

export function ToolbarArt({id,size=26}: { id: string; size?: number }){
  if(!artwork[id as keyof typeof artwork])throw Error('Missing toolbar art for '+id);
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" data-icon={id}
    strokeLinejoin="round" strokeLinecap="round">{artwork[id as keyof typeof artwork]}</svg>;
}
