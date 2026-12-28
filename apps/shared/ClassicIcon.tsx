// GeoDa's rc/toolbar.xrc glyphs, drawn on the original 32-unit grid.
// Share paths across display densities. No embedded images or font dependencies.
import React from 'react';

const purple='#662d91', sky='#74c5e5', blue='#5fb3d7', gold='#f0ae00',
  green='#60ae00', gray='#adafb1', ink='#302e2f', white='#ffffff';
const path=(d: string,fill: string)=><path {...{d,fill}}/>;
const line=(d: string,stroke: string,width=1.6)=><path d={d} fill="none" stroke={stroke} strokeWidth={width}/>;
const rect=(x: number,y: number,width: number,height: number,fill: string,rx=0)=><rect {...{x,y,width,height,fill,rx}}/>;
const circle=(cx: number,cy: number,r: number,fill: string)=><circle {...{cx,cy,r,fill}}/>;
const axes=line('M3.5 3.5v24.8h25',ink,1.1);
const folder=<>{path('M3 25V6Q3 4 5 4H13L16 6H26Q28 6 28 8V25Z','#51a9cc')}
  {rect(6,7,19,11,'#e1e7ea',1)}{rect(6,9,19,9,white,1)}
  {path('M2 12Q1.8 10 4 10H28Q30 10 29.8 12L27.8 25Q27.5 27 25 27H6Q4 27 3.8 25Z',blue)}</>;
function bar(x: number,y: number,color: string,w=4.2){
  return path('M'+x+' 27V'+(y+2)+'q0-2 2-2h'+(w-4)+'q2 0 2 2V27Z',color);
}
function box(x: number,y: number){
  return <g transform={`translate(${x} ${y})`}>
    {line('M-3 -4h6M0 -4v20M-3 16h6',ink,1.15)}
    {rect(-6,0,12,12,gold,1.5)}
    {path('M-6 5V1.5Q-6 0-4.5 0H4.5Q6 0 6 1.5V5Z',sky)}
    {rect(-6,5,12,1,white)}
  </g>;
}
function scatterCell(x: number,y: number){
  return <g transform={`translate(${x} ${y})`}>
    {circle(2,3,1.45,gold)}{circle(6,1,1.3,gold)}{circle(8,9,1.45,gold)}
    {circle(10,5,1.15,gold)}{circle(3,10,1.2,gold)}
    {line('M1 10 11 0',purple,2.1)}
  </g>;
}
const art={
  OPEN:folder,
  CLOSE:<>{folder}{circle(16,17,6.6,'#15151a')}{line('M13.8 14.8l4.4 4.4m0-4.4-4.4 4.4',white,2.3)}</>,
  SAVE:<>{path('M5 3H23L28 8V26Q28 28 26 28H6Q4 28 4 26V5Q4 3 5 3Z',purple)}
    {rect(9,3,13,10,white,1)}{rect(16,4,4.5,8,purple,.6)}
    {rect(7,15,18,10,white,1.7)}{line('M10 18h12M10 21.5h7',gold,1.5)}</>,
  TABLE:<>{rect(3.5,4,25,24,blue,2.3)}{rect(5,5.5,22,21,'#f0f0f0',1)}
    {rect(5,5.5,22,5.5,sky,1)}{line('M5 11h22M5 16h22M5 21h22M11 5.5v21M20 5.5v21','#c3c7ca',.95)}</>,
  'tools-menu':<>{path('M13 13L16.5 10 29 23Q30 24 28.5 25.5L27 27Q26 28 25 27Z','#dc872b')}
    {path('M5 13L8 10 9 11 11 9Q16 3 24 5L24 6Q18 7 16 12L12 15 11 14 9 16 10 17 8 19 4 15Z',purple)}</>,
  weights22:line('M4 6 10 26 16 6 22 26 28 6',purple,4),
  MAP:<>{line('M4 4H28V27.5H4Z',purple,1.55)}
    {line('M4 19 28 25 M13 4 10 20.5 M4 7 12 9 M11.6 12 28 16 M19 14 17 22',purple,1.55)}</>,
  cartogram:<>{circle(16.7,6.7,4.5,gold)}{circle(8.6,11.4,4,purple)}
    {circle(15,13.6,2.3,sky)}{circle(23.3,15,5.5,green)}{circle(5.5,19.7,3.3,green)}
    {circle(10.8,18,1.7,sky)}{circle(10,24.2,2.6,purple)}{circle(17.9,24.2,5.8,gold)}</>,
  movie:<>{circle(16,16,13,purple)}{path('M12 9.5 23.5 16 12 22.5Z',white)}</>,
  categories:<>{rect(3,3,20,5.5,blue,1)}{rect(3,10.5,20,5.5,purple,1)}
    {rect(3,18,20,5.5,green,1)}{path('M18 15 30 20 25 21 30 27 27.5 29 22.5 23 21 28Z',gold)}</>,
  HISTOGRAM:<>{axes}{bar(5.3,18,green)}{bar(10,12.5,gold)}{bar(14.7,3,purple)}
    {bar(19.4,8.5,green)}{bar(24.1,15,sky)}</>,
  box:<>{box(9,13)}{box(23,7)}</>,
  SCATTER:<>{axes}{circle(8.5,7.5,1.85,gold)}{circle(15,5,1.9,gold)}{circle(12.5,11.3,1.55,gold)}
    {circle(8,16,1.9,gold)}{circle(25.5,14.4,1.8,gold)}{circle(21,17.5,1.85,gold)}
    {circle(21,23,1.8,gold)}{circle(14.5,24.5,1.85,gold)}{line('M7 24 26 5',purple,3)}</>,
  matrix:<>{axes}{line('M3.5 15.7H28M16 3.5V28',ink,1)}
    {scatterCell(4.5,4)}{scatterCell(17,4)}{scatterCell(4.5,17)}{scatterCell(17,17)}</>,
  bubble:<>{axes}{circle(9,7,3.3,purple)}{circle(10,13.4,2.8,green)}
    {circle(19.5,14.5,7.3,gold)}{circle(25.5,19,4.4,green)}{circle(9.8,21.2,4.1,purple)}
    {circle(17.5,24,2.7,sky)}</>,
  '3d':<>{line('M2 7 15 3 29 7V24L16 29 2 24Z M2 7 16 11 29 7 M16 11V29 M2 24 15 19 29 24 M15 3V19',gray,1.4)}
    {circle(6.4,15.5,2,gold)}{circle(11.8,12.5,1.6,gold)}{circle(13,18.5,1.75,gold)}
    {circle(19.5,8,1.45,gold)}{circle(20.6,14,2,gold)}{circle(25,16,1.7,gold)}{circle(6.7,20.5,1.65,gold)}</>,
  pcp:<>{line('M2 2.5H30M2 15.8H30M2 29H30',gray,1.6)}{line('M5 2.5 6 15.8 14 29',purple,1.9)}
    {line('M10 2.5 14 15.8 6 29',green,1.8)}{line('M18 2.5 21 15.8 20 29',sky,2)}
    {line('M27 2.5 22.5 15.8 28 29',gold,2)}</>,
  conditional:<>{rect(6,4,22,22,white)}{rect(20.5,4,7.5,7.5,sky)}{rect(13,11.5,7.5,7,sky)}
    {rect(6,18.5,7.5,7.5,sky)}{line('M6 4H28V26H6Z M6 11.5H28M6 18.5H28M13 4V26M20.5 4V26',gray,1)}
    {line('M3 5V25M7 29H27',purple,1.8)}</>,
  clusters:<>{line('M6 16 11 21 14 15 6 16M11 21 16 26 23 24M14 15 17 8 24 5 27 12 17 8M14 15 23 24',ink,1)}
    {circle(17,8,3.5,purple)}{circle(24.5,5.4,3.9,purple)}{circle(27,13,3,purple)}
    {circle(5.4,15.2,3.8,green)}{circle(13,15,3.4,green)}{circle(10,21,3.2,green)}
    {circle(16,26,3.5,sky)}{circle(23,23,3.8,sky)}</>,
  'moran-menu':<>{axes}{line('M6 11V5L9.7 9.5 13 5V11',purple,2)}
    {circle(18,6,2,gold)}{circle(23,7.5,1.6,gold)}{circle(9,15,2,gold)}
    {circle(14.5,24,2,gold)}{circle(22,21.5,2,gold)}{circle(25,15,1.8,gold)}
    {line('M7 22 26 10',purple,3)}</>,
  'pair-menu':<>{axes}{bar(5.3,21,green)}{bar(10,18,gold)}{bar(14.7,16,purple)}{bar(19.4,20,green)}{bar(24.1,23,sky)}
    {line('M7 5Q11 14 15 9T22 12Q24 15.5 27 17',gold,1.15)}
    {circle(7,5,1,ink)}{circle(12,11,1,ink)}{circle(17,8,1,ink)}{circle(22,12,1,ink)}{circle(27,17,1,ink)}</>,
  'lisa-menu':<>{rect(3,3,25,25,white,1.8)}
    {path('M15 3H28V16L13 12ZM3 19 28 25V28H3Z','#ffdb83')}
    {line('M3 3H28V28H3Z M3 9 28 16 M3 19 28 25 M15 3 13 12 M10 11 8 20 M21 14 19 23 M14 22 13 28','#878585',1.15)}</>,
  time:<>{circle(16,16,13,purple)}{circle(16,16,10.9,'#e8e8e8')}{circle(16,16,9.5,white)}
    {line('M16 8V16H22',purple,2)}{circle(16,16,1.5,gold)}</>,
  averages:<>{axes}{line('M5 16 11 8 16 12 22 4 29 10',gold,2)}
    {line('M5 21 11 13 16 17 22 10 29 15',purple,2)}{line('M5 25 11 19 16 24 22 17 29 22',green,2)}</>,
  regression:<>{line('M6 12V4H10C15 4 15 9 10 9H6M10 9 13 12',purple,2.5)}
    {line('M20 12H14V19H20M14 15.5H19',green,2.4)}
    {line('M28 21C26 18 20 19 20 24S26 29 28 27V24H25',gold,2.45)}</>,
};
export function ClassicIcon({id,size}: { id: string; size: number }){
  if(!Object.hasOwn(art,id))throw Error('Missing classic toolbar icon '+id);
  return <svg data-icon={id} data-classic-hd="" viewBox="0 0 32 32" width={size} height={size}
    aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">{art[id as keyof typeof art]}</svg>;
}
