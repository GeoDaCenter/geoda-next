import assert from 'node:assert/strict';
import {cubeLinks} from '../../apps/shared/multivariate-scenes.ts';
import {selection} from '../../apps/shared/plot-geometry.ts';

// Kernel diagonal, two selected neighbors, a common unselected neighbor
// and an incomplete XYZ observation. Only one slot gets the translucent mask.
const xyz={x:[1,2,3,4],y:[1,1,2,2],z:[1,2,3,null]};
const graph=[[0,1,2,3],[0,1,2],[1],[2]];
const links=cubeLinks(xyz,Object.keys(xyz),[0,1,3],graph,true);
assert.deepEqual([...links.adjacent],[2]);
assert.deepEqual(links.lines,[[0,1],[0,2],[1,0],[1,2]]);
const mask=new Uint32Array(5);
selection({sphere:true,rows:4,bars:[],adjacent:links.adjacent},[0,1,3],mask);
assert.deepEqual([...mask],[0,1,1,2,1]);
const hidden=cubeLinks(xyz,Object.keys(xyz),[0,1,3],graph,false);
assert.deepEqual(hidden.adjacent,links.adjacent);
assert.deepEqual(hidden.lines,[]);
