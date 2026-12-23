// Rebuild only the additional samples. The two textbook lists and their order
// are maintained independently against the published chapters.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const samples = require('../apps/shared/samples.json');
const textbook = require('../apps/shared/book-samples.json');
const output = path.join(root, 'apps/shared/extra-samples.json');

function summarize(id) {
  const {features} = JSON.parse(fs.readFileSync(path.join(root, 'assets/demo', id+'.geojson')));
  const fields = [...new Set(features.flatMap(f => Object.keys(f.properties)))];
  const points = features.map(({geometry}) => {
    let xmin=Infinity, xmax=-Infinity, ymin=Infinity, ymax=-Infinity;
    function bounds(coords) {
      if (Array.isArray(coords[0])) return coords.forEach(bounds);
      xmin=Math.min(xmin,coords[0]); xmax=Math.max(xmax,coords[0]);
      ymin=Math.min(ymin,coords[1]); ymax=Math.max(ymax,coords[1]);
    }
    bounds(geometry.coordinates);
    return [(xmin+xmax)/2,(ymin+ymax)/2];
  });
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2;
  const scale=Math.min(234/(Math.max(...xs)-Math.min(...xs)),128/(Math.max(...ys)-Math.min(...ys)));
  const dots=[...new Set(points.map(([x,y])=>'M'+Math.round(125+(x-cx)*scale)+' '+Math.round(72-(y-cy)*scale)+'h.1'))].join('');
  if (!points.length || /NaN|Infinity/.test(dots)) throw Error('Invalid preview '+id);
  const geometry = features[0].geometry.type==='Point'?'Points':'Polygons';
  return {rows:features.length, fields, geometry, dots};
}

const extra = Object.keys(samples).filter(id=>!Object.hasOwn(textbook,id));
const data = Object.fromEntries(extra.map(id=>[id,summarize(id)]));
const payload = JSON.stringify(data,null,2)+'\n';
if (process.argv.includes('--write')) fs.writeFileSync(output,payload);
else if (!fs.existsSync(output)||fs.readFileSync(output,'utf8')!==payload)
  throw Error('Stale sample index. Run node tools/sample-index.cjs --write');
console.log('PASS sample index',Object.keys(textbook).length,'textbook +',extra.length,'additional');
