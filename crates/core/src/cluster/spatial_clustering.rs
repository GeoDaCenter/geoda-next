//! Spatial extensions to the classic clustering dialogs, Vol. 2 Ch. 9.
//! Keep measurement variables separate from optimization coordinates.
use super::{means, squared, Rows};
use crate::{
    dataset::{Dataset, Geometry},
    spectral::{transform, Transform},
    weights::{Contiguity, Weights},
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
struct Settings {
    method: String,
    linkage: Option<String>,
    distance: Option<String>,
    init: String,
    bound: f64,
    bound_field: String,
    mode: String,
    epsg: u32,
    k: usize,
    weights: String,
    weight: f64,
    auto_weight_stop: Option<f64>,
    assess: bool,
    ceara_mercator: bool,
    compare_scale: bool,
    inspect_axes: bool,
    trace_repair: bool,
    indicator: String,
    starts: usize,
    iterations: usize,
    seed: u64,
    neighbors: usize,
    transform: Transform,
}
impl Default for Settings {
    fn default() -> Self {
        Self {
            method: "kmeans".into(),
            linkage: None,
            distance: None,
            init: "kmeans++".into(),
            bound: 0.,
            bound_field: String::new(),
            mode: "attributes".into(),
            epsg: 32724,
            k: 12,
            weights: "queen".into(),
            weight: 1.,
            auto_weight_stop: None,
            assess: false,
            ceara_mercator: false,
            compare_scale: false,
            inspect_axes: false,
            trace_repair: false,
            indicator: String::new(),
            starts: 150,
            iterations: 1000,
            seed: 1,
            neighbors: 8,
            transform: Transform::Zscore,
        }
    }
}

pub(crate) fn adjacency(
    ds: &Dataset,
    rule: &str,
    active: Option<&Weights>,
) -> Result<Vec<Vec<usize>>, String> {
    match rule {
        "queen" | "rook" => Ok(Weights::build(
            ds,
            if rule == "queen" {
                Contiguity::Queen
            } else {
                Contiguity::Rook
            },
        )?
        .neighbors),
        "active" => {
            let weights = active
                .filter(|w| w.keys == ds.keys)
                .ok_or("Select an active spatial weights matrix.")?;
            let mut adj = weights.neighbors.clone();
            for (i, row) in adj.iter_mut().enumerate() {
                row.retain(|&j| j != i);
                row.sort_unstable();
                row.dedup();
            }
            if adj.iter().enumerate().any(|(i, row)| {
                row.iter()
                    .any(|&j| j >= adj.len() || adj[j].binary_search(&i).is_err())
            }) {
                return Err("Use symmetric weights for contiguity.".into());
            }
            Ok(adj)
        }
        _ => Err("Choose Queen, Rook or the active spatial weights.".into()),
    }
}
pub(super) fn parts(adj: &[Vec<usize>], labels: &[usize], k: usize) -> Vec<Vec<Vec<usize>>> {
    let mut done = vec![false; labels.len()];
    let mut groups = vec![Vec::new(); k];
    for (slot, &g) in labels.iter().enumerate() {
        if done[slot] {
            continue;
        }
        let mut region = vec![];
        let mut stack = vec![slot];
        done[slot] = true;
        while let Some(i) = stack.pop() {
            region.push(i);
            for &j in &adj[i] {
                if !done[j] && labels[j] == g {
                    done[j] = true;
                    stack.push(j);
                }
            }
        }
        groups[g].push(region);
    }
    groups
}
fn counts(adj: &[Vec<usize>], labels: &[usize], k: usize) -> Vec<usize> {
    parts(adj, labels, k).iter().map(Vec::len).collect()
}

struct Repair {
    trace: bool,
    sets: Vec<Vec<usize>>,
    owner: Vec<usize>,
    anchor: Vec<usize>,
    lookup: Vec<usize>,
    moves: Vec<Value>,
}
impl Repair {
    fn move_part(&mut self, adj: &[Vec<usize>], id: usize) -> Result<(), String> {
        let mut best = None;
        let mut largest = 0;
        let mut targets = vec![];
        for &i in &self.sets[id] {
            for &j in &adj[i] {
                let other = self.lookup[j];
                if self.trace && other != id && !targets.contains(&other) {
                    targets.push(other);
                }
                if other != id && self.sets[other].len() > largest {
                    best = Some(other);
                    largest = self.sets[other].len();
                }
            }
        }
        let dest =
            best.ok_or("A disconnected island cannot move. Choose connected spatial weights.")?;
        let from = self.owner[id];
        let to = self.owner[dest];
        let slots = std::mem::take(&mut self.sets[id]);
        let mut detail = json!({"from":from+1,"to":to+1,"slots":slots});
        if self.trace {
            detail["targets"] = json!(targets
                .iter()
                .map(|&t| json!({"group":self.owner[t]+1,"slots":self.sets[t]}))
                .collect::<Vec<_>>());
            detail["choice"] = json!(targets.iter().position(|&v| v == dest));
        }
        self.moves.push(detail);
        for i in slots {
            self.lookup[i] = dest;
            self.sets[dest].push(i);
        }
        if self.sets[dest].len() > self.sets[self.anchor[to]].len() {
            self.anchor[to] = dest;
        }
        Ok(())
    }
    fn run(
        adj: &[Vec<usize>],
        labels: &[usize],
        k: usize,
        trace: bool,
    ) -> Result<(Vec<usize>, Vec<Value>), String> {
        let mut s = Self {
            sets: vec![],
            owner: vec![],
            anchor: vec![],
            lookup: vec![0; labels.len()],
            moves: vec![],
            trace,
        };
        let mut surrounded = vec![];
        for (g, cc) in parts(adj, labels, k).into_iter().enumerate() {
            let base = s.sets.len();
            let anchor = cc
                .iter()
                .enumerate()
                .min_by_key(|(_, r)| std::cmp::Reverse(r.len()))
                .ok_or("Empty cluster")?
                .0;
            s.anchor.push(base + anchor);
            for (offset, slots) in cc.into_iter().enumerate() {
                let i = slots[0];
                if slots.len() == 1
                    && offset != anchor
                    && !adj[i].is_empty()
                    && adj[i].iter().all(|&j| labels[j] == labels[adj[i][0]])
                {
                    surrounded.push(s.sets.len());
                }
                for &v in &slots {
                    s.lookup[v] = s.sets.len();
                }
                s.owner.push(g);
                s.sets.push(slots);
            }
        }
        for id in surrounded {
            s.move_part(adj, id)?;
        }
        loop {
            let Some(size) = s
                .sets
                .iter()
                .enumerate()
                .filter(|(i, c)| !c.is_empty() && s.anchor[s.owner[*i]] != *i)
                .map(|(_, c)| c.len())
                .min()
            else {
                break;
            };
            let mut candidates = vec![vec![]; k];
            for (i, c) in s.sets.iter().enumerate() {
                let g = s.owner[i];
                if c.len() == size && s.anchor[g] != i {
                    candidates[g].push(i);
                }
            }
            let mut groups: Vec<_> = (0..k).filter(|&g| !candidates[g].is_empty()).collect();
            while !groups.is_empty() {
                // The original heap rebuild uses core sizes but pop_heap
                // compares pointers. Break ties by deterministic candidate
                // order here, with the same policy in the walkthrough.
                let at = (0..groups.len())
                    .min_by_key(|&i| s.sets[s.anchor[groups[i]]].len())
                    .unwrap();
                let g = groups.swap_remove(at);
                for &i in &candidates[g] {
                    if s.anchor[g] != i && s.sets[i].len() == size {
                        s.move_part(adj, i)?;
                    }
                }
            }
        }
        let result = s.lookup.iter().map(|&i| s.owner[i]).collect::<Vec<_>>();
        if counts(adj, &result, k).iter().any(|&n| n != 1) {
            return Err("Unable to connect all clusters.".into());
        }
        Ok((result, s.moves))
    }
}

pub(crate) fn report(
    rows: &Rows,
    names: &[String],
    labels: &[usize],
    k: usize,
    adj: &[Vec<usize>],
) -> Result<Value, String> {
    let (centers, sizes) = means(rows, labels, k);
    let mean = means(rows, &vec![0; rows.len()], 1).0;
    let total = rows.iter().map(|r| squared(r, &mean[0])).sum::<f64>();
    if !total.is_finite() || total <= 0. || sizes.contains(&0) {
        return Err("Select varying fields and nonempty groups.".into());
    }
    let mut within = vec![0.; k];
    for (row, &g) in rows.iter().zip(labels) {
        within[g] += squared(row, &centers[g]);
    }
    let wss = within.iter().sum::<f64>();
    let components = counts(adj, labels, k);
    let groups=(0..k).map(|i|json!({"label":format!("Cluster {}",i+1),"slots":labels.iter().enumerate().filter_map(|(j,&v)|(v==i).then_some(j)).collect::<Vec<_>>() })).collect::<Vec<_>>();
    Ok(
        json!({"values":labels.iter().map(|v|v+1).collect::<Vec<_>>(),"groups":groups,
        "metrics":{"sizes":sizes,"components":components,"totalSS":total,"withinSS":wss,"betweenRatio":1.-wss/total},
        "statistics":{"fields":names,"centers":centers,"within":within}}),
    )
}

fn solve(rows: &Rows, o: &Settings) -> Result<Vec<usize>, String> {
    let names = (0..rows[0].len())
        .map(|i| format!("C{i}"))
        .collect::<Vec<_>>();
    // The private numeric projection has the same immutable row positions.
    // It never duplicates polygon buffers or changes the active table.
    let ds = Dataset::from_rows(
        0,
        names.clone(),
        rows.iter().enumerate().map(|(i, row)| {
            Ok((
                i.to_string(),
                Geometry::Empty,
                row.iter().map(|v| json!(v)).collect(),
            ))
        }),
    )?;
    let result = match o.method.as_str() {
        "kmeans" | "kmedians" => {
            let med = o.method == "kmedians";
            super::partition::run(
                &ds,
                &names,
                o.k,
                o.seed,
                &json!({
               "init":if med{"random"}else{"kmeans++"},"distance":if med{"manhattan"}else{"euclidean"},
               "starts":o.starts,"iterations":o.iterations,"transform":"raw"}),
                med,
            )?
        }
        "ward" => super::hierarchy::run(
            &ds,
            &names,
            o.k,
            &json!({
                "linkage":o.linkage.as_deref().unwrap_or("ward"),
                "distance":o.distance.as_deref().unwrap_or("euclidean"),
                "transform":"raw","order":"size"
            }),
        )?,
        "spectral" => crate::spectral::run(
            &ds,
            &names,
            &json!({"k":o.k,"transform":"raw","neighbors":o.neighbors,"starts":o.starts,"iterations":o.iterations,"seed":o.seed}),
        )?,
        "pam" => crate::lesson_cluster::run(
            &ds,
            "pam",
            &names,
            &json!({"k":o.k,"transform":"raw","distance":"manhattan",
            "iterations":100,"fastSwap":"on","initialization":"lab","seed":o.seed}),
        )?,
        _ => return Err("Choose a classic clustering method.".into()),
    };
    let mut labels: Vec<usize> =
        serde_json::from_value(result.get("labels").unwrap_or(&result["values"]).clone())
            .map_err(|e| e.to_string())?;
    for g in &mut labels {
        *g -= 1;
    }
    Ok(labels)
}
// A percent supplied by the slider can be a few ULP below its intended
// integer, e.g. 0.29 * 100. Preserve floor for true bisection midpoints.
fn slider_percent(weight: f64) -> u32 {
    let scaled = 100. * weight;
    if (scaled - scaled.round()).abs() < 1e-12 {
        scaled.round() as u32
    } else {
        scaled.floor() as u32
    }
}

fn assess_cluster_connectivity(
    rows: &Rows,
    xy: &Rows,
    names: &[String],
    labels: &[usize],
    adj: &[Vec<usize>],
    k: usize,
) -> Result<Value, String> {
    let mut summary = report(rows, names, labels, k, adj)?;
    let spatial = report(xy, &["X".into(), "Y".into()], labels, k, adj)?;
    let mut joins = 0;
    let mut links = 0;
    for (i, neighbors) in adj.iter().enumerate() {
        links += neighbors.len();
        joins += neighbors
            .iter()
            .filter(|&&j| labels[j] == labels[i])
            .count();
    }
    let clusters = parts(adj, labels, k);
    let fragments = clusters
        .iter()
        .enumerate()
        .filter_map(|(i, c)| {
            if c.len() < 2 {
                None
            } else {
                Some(json!({"id":i+1,"parts":c}))
            }
        })
        .collect::<Vec<_>>();
    summary["audit"] = json!({"spatialRatio":spatial["metrics"]["betweenRatio"],
        "spatialWithin":spatial["metrics"]["withinSS"],"joins":joins,"links":links,"fragments":fragments});
    Ok(summary)
}

// The original GeoDa "ceara zika" SQLite layer stores this Mercator_2SP
// definition with a database-local SRID. It has no EPSG code in the file.
// Project polygon vertices first, then use the normal area-weighted centers.
fn ceara_centers(ds: &Dataset) -> Result<Rows, String> {
    let f = 1.0 / 298.257222101;
    let e = libm::sqrt(f * (2. - f));
    let phi0 = (-2_f64).to_radians();
    let k = 6378137. * libm::cos(phi0) / libm::sqrt(1. - (e * libm::sin(phi0)).powi(2));
    let project = |&[lon, lat]: &[f64; 2]| -> Result<[f64; 2], String> {
        if !lon.is_finite() || !lat.is_finite() || lat.abs() >= 90. {
            return Err(
                "Ceará Mercator requires geographic coordinates away from the poles.".into(),
            );
        }
        let phi = lat.to_radians();
        let north = libm::asinh(libm::tan(phi)) - e * libm::atanh(e * libm::sin(phi));
        Ok([
            5000000. + k * (lon + 43.).to_radians(),
            10000000. + k * north,
        ])
    };
    ds.geometries
        .iter()
        .map(|shape| {
            let g = match shape {
                Geometry::Point(p) => Geometry::Point(project(p)?),
                Geometry::Polygons(polys) => Geometry::Polygons(
                    polys
                        .iter()
                        .map(|poly| {
                            poly.iter()
                                .map(|ring| ring.iter().map(project).collect())
                                .collect()
                        })
                        .collect::<Result<_, _>>()?,
                ),
                Geometry::Empty => return Err("Select a layer with geometry.".into()),
            };
            Ok(crate::dataset::planar_geometry::center(&g, false)?.to_vec())
        })
        .collect()
}

// Keep raw and standardized fits separate. Reporting the fit of both
// assignments in metres additionally permits a same-units comparison.
fn compare_scale(
    rows: &Rows,
    names: &[String],
    o: &Settings,
    adj: &[Vec<usize>],
) -> Result<Value, String> {
    let mut z = rows.clone();
    let mut scales = Vec::new();
    for j in 0..2 {
        let column = rows.iter().map(|p| p[j]).collect::<Vec<_>>();
        let (mean, sd) =
            crate::spectral::transformation(&column, rows.len(), &names[j], &Transform::Zscore)?;
        for point in &mut z {
            point[j] = (point[j] - mean) / sd;
        }
        scales.push(sd);
    }
    let labels = solve(&z, o)?;
    let mut result = report(&z, names, &labels, o.k, adj)?;
    result["rawRatio"] = report(rows, names, &labels, o.k, adj)?["metrics"]["betweenRatio"].take();
    result["scales"] = json!(scales);
    result["points"] = json!(rows);
    Ok(result)
}

// II §9.3. Appending one coordinate changes the denominator of BSS/TSS.
// Score every partition on the same attribute columns and on each axis,
// separately from its fit on whichever variables the solver used.
fn compare_axes(
    rows: &Rows,
    names: &[String],
    o: &Settings,
    adj: &[Vec<usize>],
    xy_labels: &[usize],
) -> Result<Value, String> {
    let p = names.len() - 2;
    let mut results = json!({});
    for (id, use_x, use_y) in [
        ("attributes", false, false),
        ("x", true, false),
        ("y", false, true),
        ("xy", true, true),
    ] {
        let columns = (0..p + 2)
            .filter(|&j| j < p || j == p && use_x || j == p + 1 && use_y)
            .collect::<Vec<_>>();
        let fields = columns
            .iter()
            .map(|&j| names[j].clone())
            .collect::<Vec<_>>();
        let inputs = rows
            .iter()
            .map(|row| columns.iter().map(|&j| row[j]).collect())
            .collect::<Rows>();
        let labels = if id == "xy" {
            xy_labels.to_vec()
        } else {
            solve(&inputs, o)?
        };
        let mut model = report(&inputs, &fields, &labels, o.k, adj)?;
        let (centers, sizes) = means(rows, &labels, o.k);
        // Each column was standardized with the sample standard deviation.
        let by_field = (0..p + 2)
            .map(|j| {
                centers
                    .iter()
                    .zip(&sizes)
                    .map(|(center, &size)| center[j] * center[j] * size as f64)
                    .sum::<f64>()
                    / (rows.len() - 1) as f64
            })
            .collect::<Vec<_>>();
        model["byField"] = json!(by_field);
        model["attributeRatio"] = json!(by_field[..p].iter().sum::<f64>() / p as f64);
        model["coordinateShare"] = json!((columns.len() - p) as f64 / columns.len() as f64);
        results[id] = model;
    }
    Ok(results)
}

// The criterion applies to the full interval before testing its midpoint.
// Guard against a stalled midpoint when a caller requests sub-ULP precision.
fn trial_midpoint(left: f64, right: f64, stop: f64) -> Option<f64> {
    let mid = (left + right) / 2.;
    (right - left > stop && mid > left && mid < right && (0.01..=0.99).contains(&mid))
        .then_some(mid)
}

#[test]
fn auto_weight_search_respects_interval_and_slider() {
    let search = |stop| {
        let (mut left, mut right) = (0., 1.);
        let mut trials = 0;
        while let Some(mid) = trial_midpoint(left, right, stop) {
            trials += 1;
            if slider_percent(mid) >= 89 {
                right = mid;
            } else {
                left = mid;
            }
        }
        (trials, right)
    };
    assert_eq!(search(0.0001), (14, 0.8900146484375));
    assert_eq!(search(0.125), (3, 1.));
    assert_eq!(search(0.0625), (4, 0.9375));
    assert!(search(f64::MIN_POSITIVE).0 < 60);
    assert!(trial_midpoint(0., 0.015625, 0.0001).is_none());
}

pub(crate) fn run(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    active: Option<&Weights>,
) -> Result<Value, String> {
    let mut o: Settings = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    let stop = o.auto_weight_stop.unwrap_or(0.0001);
    if !(stop > 0. && stop < 1.) || (o.auto_weight_stop.is_some() && o.mode != "auto") {
        return Err(
            "Auto Weighting requires a stopping criterion between 0 and 1 (exclusive).".into(),
        );
    }
    let n = ds.keys.len();
    if n < 2 || n > 5000 || x.len() > 30 || (!o.indicator.is_empty() && o.mode != "repair") {
        return Err("Choose 2–5,000 observations and up to 30 attributes.".into());
    }
    if o.method != "ward" && (o.linkage.is_some() || o.distance.is_some()) {
        return Err("Linkage and distance require hierarchical clustering.".into());
    }
    if o.trace_repair && (o.mode != "repair" || n > 512) {
        return Err(
            "The Make Spatial walkthrough supports up to 512 observations in repair mode.".into(),
        );
    }
    if o.inspect_axes
        && (o.mode != "include"
            || n > 512
            || x.is_empty()
            || !matches!(o.transform, Transform::Zscore))
    {
        return Err("Compare axes with 1–30 attributes, Standardize (Z), appended centroids and up to 512 rows.".into());
    }
    if (o.ceara_mercator && !matches!(o.mode.as_str(), "only" | "include"))
        || (o.compare_scale && o.mode != "only")
    {
        return Err(
            "Use centroid-only clustering to compare coordinate scales. Ceará Mercator also supports appended centroids."
                .into(),
        );
    }
    if !matches!(o.init.as_str(), "random" | "kmeans++")
        || !o.bound.is_finite()
        || o.bound < 0.
        || ((o.bound > 0. || o.init == "random")
            && (o.mode != "repair" || o.method != "kmeans" || !o.indicator.is_empty()))
    {
        return Err("Choose computed SC K Means to set initialization or a minimum bound.".into());
    }
    let mut names = x.to_vec();
    let mut rows = if o.mode == "only" {
        vec![vec![]; n]
    } else {
        transform(ds, x, &o.transform)?
    };
    let adj = adjacency(ds, &o.weights, active)?;
    let mut trace = vec![];
    let mut review = Value::Null;
    let mut chosen = None;
    let mut moves = vec![];
    let mut before = Value::Null;
    let mut labels;
    // Evaluate fit in transformed space, but show cluster means in source
    // units on both sides of a connectivity repair.
    let raw = if o.mode == "repair" {
        Some(transform(ds, x, &Transform::Raw)?)
    } else {
        None
    };
    let mut source_ids = None;
    if !o.indicator.is_empty() {
        let values = ds.numeric(&o.indicator);
        if values.len() != n
            || values
                .iter()
                .any(|v| !v.is_finite() || v.fract() != 0. || v.abs() > 9007199254740991.)
        {
            return Err("Select a complete integer cluster indicator.".into());
        }
        let mut ids = values.iter().map(|v| *v as i64).collect::<Vec<_>>();
        ids.sort_unstable();
        ids.dedup();
        if !(2..=64).contains(&ids.len()) {
            return Err("Select a cluster indicator with 2–64 distinct values.".into());
        }
        o.k = ids.len();
        labels = values
            .iter()
            .map(|v| ids.binary_search(&(*v as i64)).unwrap())
            .collect();
        source_ids = Some(ids);
    } else {
        if !(2..=n.min(20)).contains(&o.k) {
            return Err("Choose 2–20 clusters.".into());
        }
        labels = match o.mode.as_str() {
            // As in SpatialKMeansDlg, the bound filters initial partitions.
            // The subsequent connectivity repair can change their sums.
            "repair" if o.bound > 0. || o.init == "random" => {
                let fit = super::partition::run(
                    ds,
                    x,
                    o.k,
                    o.seed,
                    &json!({"init":o.init,"distance":"euclidean","starts":o.starts,
                        "iterations":o.iterations,"bound":o.bound,"boundField":o.bound_field,
                        "transform":options.get("transform").cloned().unwrap_or(json!("zscore"))}),
                    false,
                )?;
                let labels: Vec<usize> =
                    serde_json::from_value(fit["labels"].clone()).map_err(|e| e.to_string())?;
                labels.into_iter().map(|g| g - 1).collect()
            }
            "attributes" | "repair" => solve(&rows, &o)?,
            "only" | "include" | "manual" | "auto" => {
                if o.epsg == 4326 {
                    return Err("Select projected coordinates, not latitude/longitude.".into());
                }
                let mut xy: Rows = if o.ceara_mercator {
                    ceara_centers(ds)?
                } else {
                    let mut preview = crate::dataset::planar_geometry::preview(
                        ds,
                        "centroid",
                        &json!({"epsg":o.epsg}),
                    )?;
                    serde_json::from_value(preview["points"].take()).map_err(|e| e.to_string())?
                };
                if o.mode != "only" {
                    for j in 0..2 {
                        let values = xy.iter().map(|p| p[j]).collect::<Vec<_>>();
                        let (a, b) =
                            crate::spectral::transformation(&values, n, "centroids", &o.transform)?;
                        for p in &mut xy {
                            p[j] = (p[j] - a) / b;
                        }
                    }
                }
                if o.mode == "only" || o.mode == "include" {
                    if o.mode == "only" {
                        names.clear();
                    }
                    names.extend(["X-Centroids".into(), "Y-Centroids".into()]);
                    for (row, p) in rows.iter_mut().zip(xy) {
                        row.extend(p);
                    }
                    solve(&rows, &o)?
                } else {
                    let mut cache = std::collections::HashMap::new();
                    let mut weighted = |w: f64,
                                        record: bool|
                     -> Result<(Vec<usize>, bool), String> {
                        let percent = slider_percent(w);
                        let applied = percent as f64 / 100.;
                        if !cache.contains_key(&percent) {
                            let geo = applied / 2.;
                            let attr = (1. - applied) / names.len() as f64;
                            let factor = |v: f64| {
                                if matches!(o.method.as_str(), "kmedians" | "pam")
                                    || o.distance.as_deref() == Some("manhattan")
                                {
                                    v
                                } else {
                                    v.sqrt()
                                }
                            };
                            let joined = xy
                                .iter()
                                .zip(&rows)
                                .map(|(p, row)| {
                                    p.iter()
                                        .map(|v| v * factor(geo))
                                        .chain(row.iter().map(|v| v * factor(attr)))
                                        .collect()
                                })
                                .collect::<Rows>();
                            let result = solve(&joined, &o)?;
                            cache.insert(percent, result);
                        }
                        let ids = &cache[&percent];
                        let cc = counts(&adj, ids, o.k);
                        let ok = cc.iter().all(|&v| v == 1);
                        if record {
                            trace.push(json!({"weight":w,"applied":applied,"components":cc.iter().sum::<usize>(),"connected":ok}));
                        }
                        Ok((ids.clone(), ok))
                    };
                    let answer = if o.mode == "manual" {
                        if !(0.0..=1.).contains(&o.weight) {
                            return Err("Centroid weighting must be between 0 and 1.".into());
                        }
                        chosen = Some(o.weight);
                        weighted(o.weight, true)?.0
                    } else {
                        // Match GeoDa's slider: display the binary-search midpoint,
                        // but use whole percentages for every trial.
                        let (mut left, mut right) = (0., 1.);
                        let mut best = None;
                        while let Some(mid) = trial_midpoint(left, right, stop) {
                            let (ids, ok) = weighted(mid, true)?;
                            if ok {
                                right = mid;
                                best = Some(ids);
                            } else {
                                left = mid;
                            }
                        }
                        chosen = Some(right);
                        if let Some(v) = best {
                            v
                        } else {
                            let (ids, ok) = weighted(1., true)?;
                            if !ok {
                                return Err(
                                    "No contiguous solution found. Try another k or Make Spatial."
                                        .into(),
                                );
                            }
                            ids
                        }
                    };
                    if o.assess {
                        // Compare two slider positions on each side of the chosen
                        // one. The original bisection and its chosen solution
                        // remain intact, even when another trial fits better.
                        let p = slider_percent(chosen.unwrap());
                        for neighbor in p.saturating_sub(2)..=(p + 2).min(100) {
                            weighted(neighbor as f64 / 100., false)?;
                        }
                        weighted(1., false)?;
                        let mut entries = std::collections::BTreeMap::new();
                        for (percent, labels) in cache {
                            let audit = assess_cluster_connectivity(&rows, &xy, &names, &labels, &adj, o.k)?;
                            entries.insert(format!("w{percent}"), audit);
                        }
                        let original = solve(&rows, &o)?;
                        entries.insert(
                            "attributes".into(),
                            assess_cluster_connectivity(&rows, &xy, &names, &original, &adj, o.k)?,
                        );
                        let mut skipped = vec![];
                        for method in ["schc", "skater", "redcap"] {
                            let settings = json!({"k":o.k,"weights":o.weights,"method":method,
                                "transform":options.get("transform").cloned().unwrap_or_else(||json!("zscore"))});
                            match super::regionalization::run(ds, x, &settings, active) {
                                Ok(mut r) => {
                                    let mut labels: Vec<usize> =
                                        serde_json::from_value(r["values"].take())
                                            .map_err(|e| e.to_string())?;
                                    for label in &mut labels {
                                        *label -= 1;
                                    }
                                    let k = r["k"].as_u64().ok_or("Missing region count")? as usize;
                                    entries.insert(
                                        method.into(),
                                        assess_cluster_connectivity(&rows, &xy, &names, &labels, &adj, k)?,
                                    );
                                }
                                Err(reason) => {
                                    skipped.push(json!({"method":method,"reason":reason}))
                                }
                            }
                        }
                        review = json!({"chosen":format!("w{p}"),"entries":entries,"skipped":skipped,
                            "isolates":adj.iter().enumerate().filter_map(|(i,n)|n.is_empty().then_some(i)).collect::<Vec<_>>()});
                    }
                    answer
                }
            }
            _ => return Err("Select a spatial clustering mode.".into()),
        };
    }
    if o.mode == "repair" {
        before = report(&rows, &names, &labels, o.k, &adj)?;
        if let Some(ids) = &source_ids {
            before["statistics"]["sourceIds"] = json!(ids);
        }
        if let Some(raw) = &raw {
            before["statistics"]["rawCenters"] = json!(means(raw, &labels, o.k).0);
        }
        if counts(&adj, &vec![0; n], 1)[0] > 1 {
            return Err("Make Spatial requires a connected weights graph.".into());
        }
        let mut state = if o.trace_repair {
            labels.clone()
        } else {
            vec![]
        };
        (labels, moves) = Repair::run(&adj, &labels, o.k, o.trace_repair)?;
        if o.trace_repair {
            for m in &mut moves {
                let next = m["to"].as_u64().unwrap() as usize - 1;
                for slot in m["slots"].as_array().unwrap() {
                    state[slot.as_u64().unwrap() as usize] = next;
                }
                let centers = means(&rows, &state, o.k).0;
                m["withinSS"] = json!(state
                    .iter()
                    .zip(&rows)
                    .map(|(&g, row)| squared(row, &centers[g]))
                    .sum::<f64>());
                m["components"] = json!(counts(&adj, &state, o.k));
            }
        }
    }
    let mut result = report(&rows, &names, &labels, o.k, &adj)?;
    if let Some(ids) = &source_ids {
        result["statistics"]["sourceIds"] = json!(ids);
    }
    if let Some(raw) = &raw {
        result["statistics"]["rawCenters"] = json!(means(raw, &labels, o.k).0);
    }
    result["spatial"] = json!({"mode":o.mode,"trace":trace,"weight":chosen,
        "applied":chosen.map(|w|slider_percent(w) as f64/100.),"before":before,"moves":moves});
    if o.mode == "auto" {
        result["spatial"]["autoWeightStop"] = json!(stop);
    }
    if o.bound > 0. {
        let field = ds.numeric(&o.bound_field);
        let sums = |groups: &Value| -> Vec<f64> {
            let mut sums = vec![0.; o.k];
            for (i, &value) in field.iter().enumerate() {
                sums[groups[i].as_u64().unwrap() as usize - 1] += value;
            }
            sums
        };
        result["spatial"]["bound"] = json!({"field":o.bound_field,"minimum":o.bound,
            "initial":sums(&result["spatial"]["before"]["values"]),
            "final":sums(&result["values"])});
    }
    if o.compare_scale {
        result["scaled"] = compare_scale(&rows, &names, &o, &adj)?;
    }
    if o.inspect_axes {
        result["axesComparison"] = compare_axes(&rows, &names, &o, &adj, &labels)?;
    }
    if !review.is_null() {
        result["assessment"] = review;
    }
    Ok(result)
}
