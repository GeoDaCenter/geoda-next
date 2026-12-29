//! Vol. 2 §12.2–3. Spatial validation and external comparison of two partitions.
//! Do not assume the two label ranges, category counts or numbering coincide.
use super::{
    regionalization,
    spatial_clustering::{self, adjacency, parts},
};
use crate::{
    dataset::{planar_geometry::compactness_geometry, Dataset, Geometry},
    spectral::{transform, Transform},
    weights::Weights,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::VecDeque;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
struct Options {
    origin: String,
    target: String,
    k: usize,
    weights: String,
    epsg: u32,
    additional: Vec<String>,
    inspect_connectivity: bool,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            origin: "ward".into(),
            target: "kmeans".into(),
            k: 12,
            weights: "queen".into(),
            epsg: 32724,
            additional: vec![],
            inspect_connectivity: false,
        }
    }
}

struct Partition {
    ids: Vec<i64>,
    names: Option<Vec<String>>,
    labels: Vec<usize>,
    sizes: Vec<usize>,
}
fn classify(
    ds: &Dataset,
    x: &[String],
    source: &str,
    o: &Options,
    active: Option<&Weights>,
) -> Result<Partition, String> {
    let raw: Vec<i64> = if let Some(field) = source.strip_prefix("field:") {
        let v = ds.numeric(field);
        if field.is_empty()
            || v.len() != ds.keys.len()
            || v.iter()
                .any(|a| !a.is_finite() || a.fract() != 0. || a.abs() > 9007199254740991.)
        {
            return Err("Select a complete integer cluster indicator.".into());
        }
        v.into_iter().map(|a| a as i64).collect()
    } else {
        let settings = json!({"k":o.k,"method":source,"weights":o.weights});
        let result = match source {
            "ward" | "kmeans" => spatial_clustering::run(ds, x, &settings, active)?,
            "schc" | "skater" | "redcap" => regionalization::run(ds, x, &settings, active)?,
            _ => return Err("Select a cluster solution or a saved indicator.".into()),
        };
        serde_json::from_value(result["values"].clone()).map_err(|e| e.to_string())?
    };
    let mut ids = raw.clone();
    ids.sort_unstable();
    ids.dedup();
    if !(2..=64).contains(&ids.len()) {
        return Err("Each indicator must have 2–64 distinct values.".into());
    }
    let mut sizes = vec![0; ids.len()];
    let labels = raw
        .iter()
        .map(|v| {
            let g = ids.binary_search(v).unwrap();
            sizes[g] += 1;
            g
        })
        .collect();
    Ok(Partition {
        ids,
        labels,
        sizes,
        names: None,
    })
}

// Validation also accepts categorical text (e.g. Ceará's micro_name).
// Keep match-map IDs numeric and give these groups stable one-based codes.
fn validation_partition(
    ds: &Dataset,
    x: &[String],
    source: &str,
    o: &Options,
    active: Option<&Weights>,
) -> Result<Partition, String> {
    if let Some(field) = source.strip_prefix("field:") {
        if ds.numeric_buffer(field).is_none() {
            let col = ds
                .columns
                .iter()
                .position(|v| v == field)
                .ok_or("Choose a cluster field.")?;
            let mut raw = Vec::with_capacity(ds.keys.len());
            for row in 0..ds.keys.len() {
                match ds.cell(row, col) {
                    Value::String(s) if !s.trim().is_empty() && s.len() <= 1024 => raw.push(s),
                    _ => return Err("Choose complete text or integer categories.".into()),
                }
            }
            let mut names = raw.clone();
            names.sort();
            names.dedup();
            if !(2..=64).contains(&names.len()) {
                return Err("Each indicator must have 2–64 distinct values.".into());
            }
            let mut sizes = vec![0; names.len()];
            let labels = raw
                .iter()
                .map(|s| {
                    let i = names.binary_search(s).unwrap();
                    sizes[i] += 1;
                    i
                })
                .collect();
            return Ok(Partition {
                ids: (1..=names.len() as i64).collect(),
                names: Some(names),
                labels,
                sizes,
            });
        }
    }
    classify(ds, x, source, o, active)
}

fn balance(sizes: &[usize]) -> Value {
    let n = sizes.iter().sum::<usize>() as f64;
    let k = sizes.len();
    let mut entropy = 0.;
    let mut simpson = 0.;
    for &s in sizes {
        let p = s as f64 / n;
        entropy -= p * libm::log(p);
        simpson += p * p;
    }
    json!({"n":k,"entropy":entropy,"stdEntropy":if k==1{0.}else{entropy/libm::log(k as f64)},
        "simpson":simpson,"stdSimpson":simpson*k as f64,"min":sizes.iter().min(),"max":sizes.iter().max(),"mean":n/k as f64})
}

// Keep the first shortest path achieving the diameter. One predecessor
// vector is reused for every BFS. Recover paths only for new maxima.
fn diameter(
    slots: &[usize],
    labels: &[usize],
    adj: &[Vec<usize>],
    inspect: bool,
) -> (usize, Vec<usize>) {
    let mut previous = if inspect {
        vec![0; labels.len()]
    } else {
        vec![]
    };
    let mut path = vec![slots[0]];
    let mut steps = vec![usize::MAX; labels.len()];
    let mut diameter = 0;
    let mut queue = VecDeque::new();
    for &root in slots {
        for &i in slots {
            steps[i] = usize::MAX;
        }
        steps[root] = 0;
        queue.push_back(root);
        while let Some(i) = queue.pop_front() {
            for &j in &adj[i] {
                if labels[i] == labels[j] && steps[j] == usize::MAX {
                    steps[j] = steps[i] + 1;
                    if inspect {
                        previous[j] = i;
                        if steps[j] > diameter {
                            path.clear();
                            let mut at = j;
                            path.push(at);
                            while at != root {
                                at = previous[at];
                                path.push(at);
                            }
                            path.reverse();
                        }
                    }
                    diameter = diameter.max(steps[j]);
                    queue.push_back(j);
                }
            }
        }
    }
    (diameter, path)
}

type Point = [f64; 2];
fn cross(a: Point, b: Point, c: Point) -> f64 {
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
fn hull(mut points: Vec<Point>) -> Vec<Point> {
    points.sort_by(|a, b| a[0].total_cmp(&b[0]).then(a[1].total_cmp(&b[1])));
    points.dedup();
    if points.len() < 3 {
        return vec![];
    }
    let mut out = vec![];
    for _ in 0..2 {
        let start = out.len();
        for &p in &points {
            while out.len() >= start + 2 && cross(out[out.len() - 2], out[out.len() - 1], p) <= 0. {
                out.pop();
            }
            out.push(p);
        }
        out.pop();
        points.reverse();
    }
    out.push(out[0]);
    out
}
fn area_perimeter(ring: &[Point]) -> (f64, f64) {
    let mut a = 0.;
    let mut p = 0.;
    for pair in ring.windows(2) {
        let [u, v] = [pair[0], pair[1]];
        a += cross(ring[0], u, v);
        p += libm::hypot(u[0] - v[0], u[1] - v[1]);
    }
    (a.abs() / 2., p)
}
fn compactness(ds: &Dataset, slots: &[usize], epsg: u32) -> Result<(f64, f64, f64), String> {
    let (mut area, mut perimeter) = (0., 0.);
    let mut points = vec![];
    for &i in slots {
        match compactness_geometry(&ds.geometries[i], epsg)? {
            Geometry::Point(p) => points.push(p),
            Geometry::Polygons(polys) => {
                for rings in polys {
                    // GeoDa sums exterior feature perimeters, including shared boundaries.
                    for (j, ring) in rings.iter().enumerate() {
                        let (a, p) = area_perimeter(ring);
                        if j == 0 {
                            area += a;
                            perimeter += p;
                        } else {
                            area -= a;
                        }
                    }
                }
            }
            Geometry::Empty => return Err("Select a layer with geometry.".into()),
        }
    }
    if !points.is_empty() {
        if points.len() != slots.len() {
            return Err("Use a single geometry type for compactness.".into());
        }
        (area, perimeter) = area_perimeter(&hull(points));
    }
    let ipq = if perimeter > 0. {
        4. * std::f64::consts::PI * area / perimeter.powi(2)
    } else {
        0.
    };
    Ok((area, perimeter, ipq))
}

fn validate(
    ds: &Dataset,
    x: &[String],
    rows: &super::Rows,
    p: &Partition,
    adj: &[Vec<usize>],
    epsg: u32,
    inspect: bool,
) -> Result<Value, String> {
    let k = p.ids.len();
    let groups = parts(adj, &p.labels, k);
    let all = groups.iter().all(|g| g.len() == 1);
    if all
        && groups
            .iter()
            .map(|g| g[0].iter().map(|&i| adj[i].len()).sum::<usize>() as u64 * g[0].len() as u64)
            .sum::<u64>()
            > 100_000_000
    {
        return Err("Use sparser spatial weights to compute exact cluster diameters.".into());
    }
    let fit = if x.is_empty() {
        Value::Null
    } else {
        spatial_clustering::report(rows, x, &p.labels, k, adj)?["metrics"].take()
    };
    let mut detail = vec![];
    let (mut total, mut same) = (0usize, 0usize);
    for (g, subsets) in groups.iter().enumerate() {
        let (mut neighbors, mut joins) = (0usize, 0usize);
        for &i in subsets.iter().flatten() {
            neighbors += adj[i].len();
            joins += adj[i].iter().filter(|&&j| p.labels[j] == g).count();
        }
        total += neighbors;
        same += joins;
        let mut row = json!({"neighbors":neighbors,"joins":joins,"ratio":joins as f64/neighbors.max(1) as f64});
        if all {
            let (d, path) = diameter(&subsets[0], &p.labels, adj, inspect);
            if inspect {
                row["path"] = json!(path);
            }
            row["diameter"] = json!(d);
            row["stepsPerObservation"] = json!(d as f64 / p.sizes[g] as f64);
            let (area, perimeter, ipq) = compactness(ds, &subsets[0], epsg)?;
            row["area"] = json!(area);
            row["perimeter"] = json!(perimeter);
            row["ipq"] = json!(ipq);
        } else if subsets.len() > 1 {
            row["fragmentation"] = balance(&subsets.iter().map(Vec::len).collect::<Vec<_>>());
        }
        if inspect && !all {
            row["components"] = json!(subsets);
        }
        detail.push(row);
    }
    Ok(
        json!({"ids":p.names.as_ref().map_or_else(||json!(p.ids),|v|json!(v)),"values":p.labels.iter().map(|&v|v+1).collect::<Vec<_>>(),"sizes":p.sizes,
        "fit":fit,"connected":all,"balance":balance(&p.sizes),"detail":detail,"neighbors":total,"joins":same,"ratio":same as f64/total.max(1) as f64}),
    )
}

fn compare(a: &Partition, b: &Partition) -> Value {
    let mut counts = vec![vec![0usize; b.ids.len()]; a.ids.len()];
    for (&i, &j) in a.labels.iter().zip(&b.labels) {
        counts[i][j] += 1;
    }
    let n = a.labels.len() as f64;
    let pairs = |v: usize| v as f64 * (v as f64 - 1.) / 2.;
    let mut mi = 0.;
    let mut joint = 0.;
    for (i, row) in counts.iter().enumerate() {
        for (j, &v) in row.iter().enumerate() {
            if v == 0 {
                continue;
            }
            joint += pairs(v);
            mi += v as f64 / n * libm::log(v as f64 * n / (a.sizes[i] * b.sizes[j]) as f64);
        }
    }
    let within = |p: &Partition| p.sizes.iter().copied().map(pairs).sum::<f64>();
    let (x, y) = (within(a), within(b));
    let expected = x * y / pairs(a.labels.len());
    let ari = if joint == x && joint == y {
        1.
    } else {
        (joint - expected) / ((x + y) / 2. - expected)
    };
    let h = |p: &Partition| {
        p.sizes
            .iter()
            .map(|&s| {
                let v = s as f64 / n;
                -v * libm::log(v)
            })
            .sum::<f64>()
    };
    let nid = (1. - mi / h(a).max(h(b))).clamp(0., 1.);
    json!({"ari":ari,"nid":nid,"mi":mi,"counts":counts,
        "pairs":{"n11":joint as usize,"n01":(x-joint) as usize,"n10":(y-joint) as usize,
        "n00":(pairs(a.labels.len())-x-y+joint) as usize},"expected":expected,
        "entropy":[h(a),h(b)]})
}

// Matching uses membership only. A saved pair needs no spatial weights,
// projected geometry or attribute standardization.
pub(crate) fn matching(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    active: Option<&Weights>,
) -> Result<Value, String> {
    let mut params = options.clone();
    let selected = params.as_object_mut().and_then(|m| m.remove("originIds"));
    let ids: Vec<i64> = serde_json::from_value(selected.unwrap_or(Value::Null))
        .map_err(|_| "Choose origin category IDs.")?;
    let o: Options = serde_json::from_value(params).map_err(|e| e.to_string())?;
    if !(2..=5000).contains(&ds.keys.len())
        || x.len() > 30
        || o.origin == o.target
        || !o.additional.is_empty()
        || o.inspect_connectivity
        || ids.is_empty()
        || ids.len() > 64
        || (x.is_empty() && (!o.origin.starts_with("field:") || !o.target.starts_with("field:")))
    {
        return Err("Choose two distinct indicators and at least one origin category.".into());
    }
    let a = classify(ds, x, &o.origin, &o, active)?;
    let b = classify(ds, x, &o.target, &o, active)?;
    if ids
        .iter()
        .enumerate()
        .any(|(i, id)| !a.ids.contains(id) || ids[..i].contains(id))
    {
        return Err("Choose distinct category IDs from the origin indicator.".into());
    }
    let part = |p: &Partition| {
        json!({"ids":p.ids,"sizes":p.sizes,
        "values":p.labels.iter().map(|i|i+1).collect::<Vec<_>>()})
    };
    Ok(json!({"origin":part(&a),"target":part(&b),"comparison":compare(&a,&b)}))
}

pub(crate) fn run(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    active: Option<&Weights>,
) -> Result<Value, String> {
    let o: Options = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    if !(2..=5000).contains(&ds.keys.len()) || x.len() > 30 {
        return Err("Choose 2–5,000 records and up to 30 attributes.".into());
    }
    // Explicit 4326 reproduces classic planar statistics on longitudes and
    // latitudes. Projected coordinates remain the default for metric output.
    if !matches!(o.epsg, 4326 | 3857 | 32601..=32660 | 32701..=32760) {
        return Err("Select a supported CRS for compactness.".into());
    }
    if x.is_empty()
        && (!o.origin.starts_with("field:")
            || !o.target.is_empty() && !o.target.starts_with("field:"))
    {
        return Err("Select attributes to compute new cluster solutions.".into());
    }
    if o.additional.len() > 6
        || o.additional.iter().enumerate().any(|(i, key)| {
            key == &o.origin
                || key == &o.target
                || o.additional[..i].contains(key)
                || (x.is_empty() && !key.starts_with("field:"))
        })
        || (!o.additional.is_empty() && (o.target.is_empty() || o.origin == o.target))
    {
        return Err(
            "Compare up to eight distinct indicators. Choose attributes to compute new solutions."
                .into(),
        );
    }
    let rows = if x.is_empty() {
        vec![]
    } else {
        transform(ds, x, &Transform::Zscore)?
    };
    let adj = adjacency(ds, &o.weights, active)?;
    let a = validation_partition(ds, x, &o.origin, &o, active)?;
    let origin = validate(ds, x, &rows, &a, &adj, o.epsg, o.inspect_connectivity)?;
    if o.target.is_empty() {
        return Ok(json!({"origin":origin}));
    }
    let b = validation_partition(ds, x, &o.target, &o, active)?;
    let target = validate(ds, x, &rows, &b, &adj, o.epsg, o.inspect_connectivity)?;
    let mut result = json!({"origin":origin,"target":target,"comparison":compare(&a,&b)});
    if !o.additional.is_empty() {
        let mut partitions = vec![a, b];
        let mut extra = vec![];
        let mut comparisons = vec![];
        for source in &o.additional {
            let p = validation_partition(ds, x, source, &o, active)?;
            extra.push(validate(
                ds,
                x,
                &rows,
                &p,
                &adj,
                o.epsg,
                o.inspect_connectivity,
            )?);
            // For column j include comparisons with rows i < j once.
            comparisons.push(
                partitions
                    .iter()
                    .map(|left| compare(left, &p))
                    .collect::<Vec<_>>(),
            );
            partitions.push(p);
        }
        result["matrix"] = json!({"additional":extra,"columns":comparisons});
    }
    Ok(result)
}
