//! Vol. 1 §§3.3–3.4. All operations use one explicit planar CRS, including
//! the overlay, coordinates written to the table and the saved layer.
use super::{Dataset, Geometry, Position as Point};
use crate::projection::{compactness_xy, longitude_latitude, working_xy};
use serde_json::{json, Value};
use std::collections::BTreeMap;

type Ring = Vec<Point>;
type Edge = (usize, usize, f64);

pub(crate) fn project_geometry(g: &Geometry, epsg: u32) -> Result<Geometry, String> {
    project_shape(g, epsg, false)
}

fn project_shape(g: &Geometry, epsg: u32, precise: bool) -> Result<Geometry, String> {
    map_geometry(g, |&p| working_xy(epsg, p, precise))
}

pub(crate) fn compactness_geometry(g: &Geometry, epsg: u32) -> Result<Geometry, String> {
    map_geometry(g, |&p| compactness_xy(epsg, p))
}

fn map_geometry(
    g: &Geometry,
    project: impl Fn(&Point) -> Result<Point, String> + Copy,
) -> Result<Geometry, String> {
    Ok(match g {
        Geometry::Point(p) => Geometry::Point(project(p)?),
        Geometry::Polygons(parts) => Geometry::Polygons(
            parts
                .iter()
                .map(|part| {
                    part.iter()
                        .map(|ring| ring.iter().map(project).collect())
                        .collect()
                })
                .collect::<Result<_, _>>()?,
        ),
        Geometry::Empty => return Err("Select a layer with geometry.".into()),
    })
}

pub(crate) fn center(g: &Geometry, mean: bool) -> Result<Point, String> {
    let Geometry::Polygons(polys) = g else {
        return match g {
            Geometry::Point(p) => Ok(*p),
            _ => Err("No geometry".into()),
        };
    };
    let mut x = 0.;
    let mut y = 0.;
    let mut weight = 0.;
    if mean {
        // GdaShapeAlgs::calculateMeanCenter counts the closing vertex and
        // all rings of a multipart polygon, in source order.
        for &[a, b] in polys.iter().flatten().flatten() {
            x += a;
            y += b;
            weight += 1.;
        }
    } else {
        // Translate first to retain precision on small polygons far from (0,0).
        // Ring position, not winding, determines whether an area is subtracted.
        let &[ox, oy] = polys
            .iter()
            .flatten()
            .flatten()
            .next()
            .ok_or("Empty polygon")?;
        for poly in polys {
            for (index, ring) in poly.iter().enumerate() {
                let (mut sx, mut sy, mut area) = (0., 0., 0.);
                for (a, b) in ring.iter().zip(ring.iter().cycle().skip(1)) {
                    let (u, v, r, s) = (a[0] - ox, a[1] - oy, b[0] - ox, b[1] - oy);
                    let cross = u * s - v * r;
                    sx += (u + r) * cross;
                    sy += (v + s) * cross;
                    area += cross;
                }
                let sign = if index == 0 {
                    area.signum()
                } else {
                    -area.signum()
                };
                x += sign * sx;
                y += sign * sy;
                weight += 3. * sign * area;
            }
        }
        x += ox * weight;
        y += oy * weight;
    }
    if weight <= 0. {
        return Err("A polygon has no positive area".into());
    }
    Ok([x / weight, y / weight])
}

fn squared(a: Point, b: Point) -> f64 {
    (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)
}

// Prim on the implicit complete graph. GeoDa starts from row zero by default.
// O(n) storage, deterministic ordering even for ties and zero-length edges.
struct Tree {
    edges: Vec<Edge>,
    order: Vec<usize>,
    max_min: f64,
}

fn mst(points: &[Point], root: usize) -> Result<Tree, String> {
    let n = points.len();
    if !(2..=10000).contains(&n) {
        return Err("Minimum Spanning Tree requires 2–10,000 records.".into());
    }
    if root >= n {
        return Err("Choose a starting observation in this layer.".into());
    }
    let mut cost = vec![f64::INFINITY; n];
    let mut nearest = vec![f64::INFINITY; n];
    let mut order = Vec::with_capacity(n);
    let mut parent = vec![0; n];
    let mut done = vec![false; n];
    cost[root] = 0.;
    for _ in 0..n {
        let i = (0..n)
            .filter(|&i| !done[i])
            .min_by(|&i, &j| cost[i].total_cmp(&cost[j]))
            .unwrap();
        done[i] = true;
        order.push(i);
        for j in 0..n {
            if !done[j] {
                let d = squared(points[i], points[j]);
                // Each unordered pair is visited once. Keep the maximum of
                // the nearest distances independently of the parent edges.
                nearest[i] = nearest[i].min(d);
                nearest[j] = nearest[j].min(d);
                if d < cost[j] {
                    parent[j] = i;
                    cost[j] = d;
                }
            }
        }
    }
    let edges = (0..n)
        .filter(|&i| i != root)
        .map(|i| (i, parent[i], cost[i].sqrt()))
        .collect();
    Ok(Tree {
        edges,
        order,
        max_min: nearest.into_iter().fold(0., f64::max).sqrt(),
    })
}

// Clip a convex polygon at the perpendicular bisector, retaining the half
// closest to p. Vertices remain open until the last clip.
fn clip(input: &[Point], out: &mut Ring, p: Point, q: Point) {
    out.clear();
    let d = [q[0] - p[0], q[1] - p[1]];
    let mid = [p[0].midpoint(q[0]), p[1].midpoint(q[1])];
    let side = |a: Point| (a[0] - mid[0]) * d[0] + (a[1] - mid[1]) * d[1];
    let Some(&start) = input.last() else { return };
    let mut a = start;
    let mut left = side(a);
    for &b in input {
        let right = side(b);
        if left * right < 0. {
            let t = left / (left - right);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        }
        if right <= 0. {
            out.push(b);
        }
        a = b;
        left = right;
    }
}

pub(crate) struct Tessellation {
    pub(crate) rings: Vec<Ring>,
    pub(crate) duplicates: Vec<Option<usize>>,
}
pub(crate) fn voronoi(points: &[Point]) -> Result<Tessellation, String> {
    if !(2..=4096).contains(&points.len()) {
        return Err("Thiessen Polygons requires 2–4,096 point records.".into());
    }
    let (mut west, mut south, mut east, mut north) = (
        f64::INFINITY,
        f64::INFINITY,
        f64::NEG_INFINITY,
        f64::NEG_INFINITY,
    );
    for &[x, y] in points {
        west = west.min(x);
        south = south.min(y);
        east = east.max(x);
        north = north.max(y);
    }
    // Same duplicate grid and padded extent as ShapeOperations/VoronoiUtils.cpp.
    let mut size = (east - west).max(north - south);
    if size == 0. {
        size = 1.;
    }
    let scale = 1073741824. / size;
    let mut ids = BTreeMap::new();
    let mut duplicates = Vec::with_capacity(points.len());
    for (i, &[x, y]) in points.iter().enumerate() {
        let key = (((x - west) * scale) as i32, ((y - south) * scale) as i32);
        let first = *ids.entry(key).or_insert(i);
        duplicates.push((i != first).then_some(first + 1));
    }
    let pad = size * 0.02;
    let extent = [
        [west - pad, south - pad],
        [west - pad, north + pad],
        [east + pad, north + pad],
        [east + pad, south - pad],
    ];
    let mut rings: Vec<Ring> = Vec::with_capacity(points.len());
    let mut temp = vec![];
    for (i, &p) in points.iter().enumerate() {
        if let Some(head) = duplicates[i] {
            rings.push(rings[head - 1].clone());
            continue;
        }
        let mut ring = extent.to_vec();
        for (j, &q) in points.iter().enumerate() {
            if i != j && duplicates[j].is_none() {
                clip(&ring, &mut temp, p, q);
                std::mem::swap(&mut ring, &mut temp);
            }
        }
        ring.dedup();
        if ring.len() < 3 {
            return Err(format!(
                "Cannot construct Thiessen polygon for row {}",
                i + 1
            ));
        }
        if ring.first() != ring.last() {
            ring.push(ring[0]);
        }
        rings.push(ring);
    }
    Ok(Tessellation { rings, duplicates })
}

fn points(ds: &Dataset, method: &str, epsg: u32, precise: bool) -> Result<Vec<Point>, String> {
    if !matches!(method, "mean" | "centroid" | "tree" | "thiessen") {
        return Err("Choose a geometry operation".into());
    }
    if method == "thiessen"
        && ds
            .geometries
            .iter()
            .any(|g| !matches!(g, Geometry::Point(_)))
    {
        return Err("Choose a point layer or save Shape Centers first.".into());
    }
    ds.geometries
        .iter()
        .enumerate()
        .map(|(i, g)| {
            project_shape(g, epsg, precise)
                .and_then(|g| center(&g, method == "mean"))
                .map_err(|e| format!("Row {}: {e}", i + 1))
        })
        .collect()
}

pub(crate) fn preview(ds: &Dataset, method: &str, options: &Value) -> Result<Value, String> {
    if method == "attributes" {
        // Export only: preserve immutable slot order and Arrow scalar types.
        // Avoid loading the attribute table when merely displaying a map.
        let index = |key: &str| {
            options[key]
                .as_u64()
                .and_then(|n| usize::try_from(n).ok())
                .ok_or("Invalid geometry export page.")
        };
        let (start, limit) = (index("start")?, index("limit")?);
        if start >= ds.keys.len()
            || !(1..=1024).contains(&limit)
            || limit * ds.columns.len() > 65536
            || ds.keys.len() > 50000
        {
            return Err("Invalid geometry export page.".into());
        }
        let end = (start + limit).min(ds.keys.len());
        let rows = (start..end)
            .map(|i| {
                (0..ds.columns.len())
                    .map(|j| ds.cell(i, j))
                    .collect::<Vec<_>>()
            })
            .collect::<Vec<_>>();
        return Ok(
            json!({"keys":&ds.keys[start..end], "fields":ds.columns, "types":ds.types(), "rows":rows}),
        );
    }
    let epsg =
        serde_json::from_value(options["epsg"].clone()).map_err(|_| "Choose a planar CRS")?;
    if ds.keys.len() > 50000 {
        return Err("Geometry preview supports up to 50,000 features".into());
    }
    let basis = if method == "tree" && options["center"] == "mean" {
        "mean"
    } else {
        method
    };
    let precise = options["precise"].as_bool().unwrap_or(false);
    let p = points(ds, basis, epsg, precise)?;
    let mut result =
        json!({"keys":ds.keys,"points":p,"method":method,"epsg":epsg,"columns":ds.columns});
    if method == "tree" {
        let root = match options.get("root") {
            None => 0,
            Some(v) => serde_json::from_value(v.clone()).map_err(|_| "Invalid starting row")?,
        };
        let tree = mst(&p, root)?;
        result["edges"] = json!(tree.edges);
        if options["trace"] == true {
            result["order"] = json!(tree.order);
            result["threshold"] = json!(tree.max_min);
            result["areas"] = json!(ds
                .geometries
                .iter()
                .any(|g| !matches!(g, Geometry::Point(_))));
            // The graph at max-min guarantees neighbors, not connectivity.
            // The tree is computed on the complete graph even if this layer
            // has disconnected components at the displayed threshold.
            if p.len() <= 128 {
                let mut links = Vec::new();
                for i in 0..p.len() {
                    for j in i + 1..p.len() {
                        let d = squared(p[i], p[j]).sqrt();
                        if d <= tree.max_min {
                            links.push((i, j, d));
                        }
                    }
                }
                result["band"] = json!(links);
            }
        }
        let mut ids = vec![];
        // Place likely primary keys before other unique numeric attributes.
        let mut columns: Vec<_> = ds.columns.iter().enumerate().collect();
        columns.sort_by_key(|(_, name)| {
            let s = name.to_ascii_lowercase();
            if matches!(
                s.as_str(),
                "id" | "geoid" | "area_num_1" | "code_de" | "idd"
            ) || s.ends_with("_id")
            {
                0
            } else {
                1
            }
        });
        for (j, name) in columns {
            if name.contains(char::is_whitespace) || name.contains('"') {
                continue;
            }
            let mut seen = std::collections::HashSet::new();
            let mut values = Vec::new();
            for i in 0..ds.keys.len() {
                let id = match ds.cell(i, j) {
                    Value::String(s) => s,
                    Value::Number(n)
                        if n.as_f64()
                            .is_some_and(|x| x.fract() == 0. && x.abs() <= 9007199254740991.) =>
                    {
                        format!("{:.0}", n.as_f64().unwrap())
                    }
                    _ => break,
                };
                if id.is_empty()
                    || id.len() > 128
                    || id.contains(char::is_whitespace)
                    || id.contains('"')
                    || !seen.insert(id.clone())
                {
                    break;
                }
                values.push(id);
            }
            if values.len() == p.len() {
                ids.push((name, values));
            }
            if ids.len() >= 16 {
                break;
            }
        }
        ids.sort_by_key(|(_, v)| v != &ds.keys);
        result["identifiers"] = json!(ids);
    }
    let overlay = options["mapOverlay"] == true;
    let geographic = |points: &[Point]| {
        points
            .iter()
            .map(|&xy| longitude_latitude(epsg, xy))
            .collect::<Result<Vec<_>, _>>()
    };
    if method == "thiessen" {
        let t = voronoi(&p)?;
        if overlay && epsg != 4326 {
            let rings = t
                .rings
                .iter()
                .map(|ring| geographic(ring))
                .collect::<Result<Vec<_>, _>>()?;
            result["mapRings"] = json!(rings);
        }
        result["rings"] = json!(t.rings);
        result["duplicates"] = json!(t.duplicates);
    }
    // The regular map owns geographic outlines. Keep working coordinates for
    // measurements and exports, projecting only the display copy back to WGS84.
    if overlay && epsg != 4326 {
        result["mapPoints"] = json!(geographic(&p)?);
    }
    if overlay && method == "tree" {
        return Ok(result);
    }
    if ds
        .geometries
        .iter()
        .any(|g| matches!(g, Geometry::Polygons(_)))
    {
        // The outline is only illustrative. Do not send the complete raw
        // geometry to the renderer for a high-resolution boundary.
        let total: usize = ds
            .geometries
            .iter()
            .map(|g| match g {
                Geometry::Polygons(ps) => ps.iter().flatten().map(Vec::len).sum(),
                _ => 0,
            })
            .sum();
        let stride = total.div_ceil(100000).max(1);
        let mut outlines = vec![];
        for g in &ds.geometries {
            let mut rings = vec![];
            if let Geometry::Polygons(parts) = project_shape(g, epsg, precise)? {
                for ring in parts.into_iter().flatten() {
                    let step = stride.min((ring.len() / 16).max(1));
                    rings.push(ring.into_iter().step_by(step).collect::<Ring>());
                }
            }
            outlines.push(rings);
        }
        result["outlines"] = json!(outlines);
    }
    Ok(result)
}

pub(super) fn derive(ds: &Dataset, method: &str, epsg: u32) -> Result<Vec<Geometry>, String> {
    let p = points(ds, method, epsg, true)?;
    let unproject = |xy| longitude_latitude(epsg, xy);
    match method {
        "mean" | "centroid" => p
            .into_iter()
            .map(|p| unproject(p).map(Geometry::Point))
            .collect(),
        "thiessen" => voronoi(&p)?
            .rings
            .into_iter()
            .map(|ring| {
                Ok(Geometry::Polygons(vec![vec![ring
                    .into_iter()
                    .map(unproject)
                    .collect::<Result<_, _>>()?]]))
            })
            .collect(),
        _ => Err("Use Save Minimum Spanning Tree to export the weights file".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn centroids_include_holes_parts_and_closing_vertices() {
        let square =
            |x: f64, y: f64, s: f64| vec![[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
        let shell = square(0., 0., 4.);
        let hole = square(1., 1., 1.);
        let other = square(6., 4., 2.);
        let a = Geometry::Polygons(vec![vec![shell.clone(), hole.clone()], vec![other.clone()]]);
        let mut reversed = hole;
        reversed.reverse();
        let b = Geometry::Polygons(vec![vec![other], vec![shell, reversed]]);
        for g in [&a, &b] {
            let p = center(g, false).unwrap();
            assert_eq!(p, [(32. - 1.5 + 28.) / 19., (32. - 1.5 + 20.) / 19.]);
            assert_eq!(
                center(g, true).unwrap(),
                [(8. + 7. + 34.) / 15., (8. + 7. + 24.) / 15.]
            );
        }
        assert!(center(&Geometry::Empty, true).is_err());
        assert!(center(&Geometry::Polygons(vec![vec![square(1., 1., 0.)]]), false).is_err());
    }
    #[test]
    fn voronoi_duplicates_and_collinear_sites_have_closed_cells() {
        let sites = [
            [1., 0.],
            [2., 0.],
            [2., 0.],
            [3., 0.],
            [1., 0.],
            [2. + 1e-11, 0.],
        ];
        let t = voronoi(&sites).unwrap();
        assert_eq!(t.duplicates, [None, None, Some(2), None, Some(1), Some(2)]);
        assert_eq!(t.rings[1], t.rings[2]);
        assert_eq!(t.rings[1], t.rings[5]);
        for ring in &t.rings {
            assert_eq!(ring.len(), 5);
            assert_eq!(ring.first(), ring.last());
        }
        assert!(t.rings[1].iter().all(|v| v[0] == 1.5 || v[0] == 2.5));
        assert!(voronoi(&sites[..1]).is_err());
        assert!(voronoi(&vec![[0., 0.]; 4097]).is_err());
    }
    #[test]
    fn mst_ties_zero_edges_and_atomic_layer_creation() {
        assert_eq!(
            mst(&[[0., 0.], [0., 0.], [0., 1.], [1., 0.]], 0)
                .unwrap()
                .edges,
            [(1, 0, 0.), (2, 0, 1.), (3, 0, 1.)]
        );
        assert!(mst(&[[0., 1.]], 0).is_err());
        assert!(mst(&[[0., 1.], [0., 0.]], 2).is_err());
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/ChicagoCCA.geojson"))
                .unwrap();
        let mut data = crate::model::Data::new("Chicago".into(), ds).unwrap();
        data.table
            .store
            .apply(0, crate::selection::Mode::Replace, &[7, 37])
            .unwrap();
        let edit = |name: &str, method: &str, epsg: u32| {
            serde_json::from_value(
                json!({"name":name,"shape":{"kind":"derived","method":method,"epsg":epsg}}),
            )
            .unwrap()
        };
        let before = data.save().unwrap();
        for (method, epsg) in [
            ("tree", 4326),
            ("thiessen", 4326),
            ("mean", 32716),
            ("mean", 32601),
        ] {
            assert!(data.apply_data(edit("New", method, epsg)).is_err());
            assert_eq!(data.save().unwrap(), before);
        }
        data.apply_data(edit("Points", "mean", 32616)).unwrap();
        data.apply_data(edit("Cells", "thiessen", 32616)).unwrap();
        let copy = crate::model::Data::from_project(&data.save().unwrap()).unwrap();
        assert_eq!(copy.layers.len(), 3);
        assert_eq!(copy.table.store.bits(), data.table.store.bits());
        assert_eq!(copy.table.store.count(), 2);
        assert_eq!(copy.table.dataset().keys, data.table.dataset().keys);
        assert!(copy
            .table
            .dataset()
            .geometries
            .iter()
            .all(|g| matches!(g, Geometry::Polygons(_))));
    }
}
