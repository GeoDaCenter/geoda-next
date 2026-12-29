//! Density estimators for Vol I §20 and the MDS application in Vol II §3.5.4.
//! Keep all arrays in source row order, including noise (class zero).
use super::Rows;
mod border_points;
mod classic_order;
mod hierarchy;
use crate::{
    dataset::{Dataset, Geometry},
    projection::planar,
    spectral::{transform_with_scales, transformation, Scales, Transform},
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::VecDeque;

#[derive(Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Method {
    Heat,
    Dbscan,
    Star,
    Hdbscan,
}
#[derive(Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
enum TieOrder {
    Current,
    Classic,
}
#[derive(Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
struct Options {
    method: Method,
    min_pts: usize,
    min_size: usize,
    radius: Option<f64>,
    threshold_only: bool,
    distance: String,
    transform: Transform,
    selection: String,
    allow_single: bool,
    legacy_scores: bool,
    tie_order: TieOrder,
    alpha: f64,
    epsg: Option<u32>,
    core_field: String,
    mds: bool,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            method: Method::Dbscan,
            min_pts: 4,
            min_size: 4,
            radius: None,
            threshold_only: false,
            distance: "euclidean".into(),
            transform: Transform::Raw,
            selection: "eom".into(),
            allow_single: false,
            legacy_scores: false,
            tie_order: TieOrder::Current,
            alpha: 1.,
            epsg: None,
            core_field: String::new(),
            mds: false,
        }
    }
}
fn inputs(ds: &Dataset, x: &[String], o: &Options) -> Result<(Rows, Scales), String> {
    let n = ds.keys.len();
    let mut rows: Rows = if o.mds {
        if o.epsg.is_some() || o.method != Method::Hdbscan {
            return Err("MDS coordinates are available for HDBSCAN with numeric input.".into());
        }
        let mut m = crate::lesson_cluster::mds::run(
            ds,
            x,
            &json!({"algorithm":"smacof","distance":"euclidean","dimensions":2,"transform":"z","iterations":1000,"epsilon":1e-6}),
        )?;
        serde_json::from_value(m["coordinates"].take()).map_err(|e| e.to_string())?
    } else if let Some(crs) = o.epsg {
        if !x.is_empty() || crs == 4326 {
            return Err("Use projected point coordinates or numeric variables.".into());
        }
        ds.geometries
            .iter()
            .map(|g| match g {
                Geometry::Point(p) => Ok(planar(crs, *p)?.to_vec()),
                _ => Err("Choose a point layer.".to_string()),
            })
            .collect::<Result<_, _>>()?
    } else {
        return transform_with_scales(ds, x, &o.transform);
    };
    let mut scales = Vec::with_capacity(2);
    for j in 0..2 {
        let v = rows.iter().map(|p| p[j]).collect::<Vec<_>>();
        let (a, b) = transformation(&v, n, "coordinates", &o.transform)?;
        scales.push((a, b));
        for row in &mut rows {
            row[j] = (row[j] - a) / b;
        }
    }
    Ok((rows, scales))
}
type Distance<'a> = dyn Fn(usize, usize) -> f64 + 'a;
type Edge = (usize, usize, f64);
use crate::legacy_tie_order::order_edges;

fn mst(core: &[f64], d: &Distance<'_>, alpha: f64, tie_order: TieOrder) -> Vec<Edge> {
    let n = core.len();
    let mut used = vec![false; n];
    let mut costs = vec![f64::INFINITY; n];
    let mut parent = vec![0; n];
    let mut current = 0;
    let mut edges = Vec::with_capacity(n - 1);
    for _ in 1..n {
        used[current] = true;
        let mut next = None;
        for j in 0..n {
            if used[j] {
                continue;
            }
            let v = (d(current, j) / alpha).max(core[current]).max(core[j]);
            if v < costs[j] {
                costs[j] = v;
                parent[j] = current;
            }
            if next.is_none_or(|i| costs[j] < costs[i]) {
                next = Some(j);
            }
        }
        current = next.unwrap();
        edges.push((parent[current], current, costs[current]));
    }
    match tie_order {
        TieOrder::Current => order_edges(&mut edges, 2 * n.ilog2(), None),
        TieOrder::Classic => classic_order::sort(&mut edges),
    }
    edges
}
fn tree(edges: &[Edge]) -> (Vec<Edge>, Vec<usize>) {
    let n = edges.len() + 1;
    let mut parent = (0..2 * n - 1).collect::<Vec<_>>();
    let mut sizes = vec![1; 2 * n - 1];
    let mut nodes = vec![];
    let root = |mut v: usize, parent: &mut [usize]| {
        while parent[v] != v {
            parent[v] = parent[parent[v]];
            v = parent[v];
        }
        v
    };
    for (offset, &(i, j, v)) in edges.iter().enumerate() {
        let a = root(i, &mut parent);
        let b = root(j, &mut parent);
        sizes[n + offset] = sizes[a] + sizes[b];
        parent[a] = n + offset;
        parent[b] = n + offset;
        nodes.push((a, b, v));
    }
    (nodes, sizes)
}
// Small graphs can be inspected exhaustively. At 100 points every
// undirected edge fits the existing 5,000-link display budget. Larger
// studies retain the original streaming O(n) distance workspace.
const INSPECT_LIMIT: usize = 100;

fn inspect(core: &[f64], radius: f64, d: &Distance<'_>, trace: Vec<Value>) -> Value {
    let n = core.len();
    let mut matrix = Vec::with_capacity(n);
    let mut neighbors = Vec::with_capacity(n);
    for i in 0..n {
        let row = (0..n).map(|j| d(i, j)).collect::<Vec<_>>();
        neighbors.push(
            (0..n)
                .filter(|&j| i != j && row[j] <= radius)
                .collect::<Vec<_>>(),
        );
        matrix.push(row);
    }
    // A directed edge can leave a core point only. Breadth-first
    // predecessors let the user inspect an actual shortest chain, including
    // an optional terminal border point. A border never expands the search.
    let mut paths = Vec::with_capacity(n);
    for start in 0..n {
        let mut parent = vec![None; n];
        let mut queue = VecDeque::from([start]);
        parent[start] = Some(start);
        while let Some(i) = queue.pop_front() {
            if core[i] <= radius {
                for &j in &neighbors[i] {
                    if parent[j].is_none() {
                        parent[j] = Some(i);
                        queue.push_back(j);
                    }
                }
            }
        }
        paths.push(parent);
    }
    json!({"distances":matrix, "neighbors":neighbors, "parents":paths, "trace":trace})
}

fn classic(core: &[f64], radius: f64, d: &Distance<'_>, trace: &mut Vec<Value>) -> Vec<usize> {
    let n = core.len();
    let record = n <= INSPECT_LIMIT;
    let mut labels = vec![0; n];
    let mut count = 0;
    for i in 0..n {
        if labels[i] > 0 {
            continue;
        }
        if core[i] > radius {
            if record {
                trace.push(json!({"point":i,"noise":true,"added":[]}));
            }
            continue;
        }
        count += 1;
        let mut stack = vec![i];
        labels[i] = count;
        while let Some(j) = stack.pop() {
            let mut added = Vec::new();
            if record && j == i {
                added.push(i);
            }
            for k in 0..n {
                if labels[k] == 0 && d(j, k) <= radius {
                    labels[k] = count;
                    if record {
                        added.push(k);
                    }
                    if core[k] <= radius {
                        stack.push(k);
                    }
                }
            }
            if record {
                trace.push(json!({"point":j,"noise":false,"added":added}));
            }
        }
    }
    labels
}
fn star(n: usize, edges: &[Edge], radius: f64, size: usize) -> Vec<usize> {
    let mut labels = (1..=n).collect::<Vec<_>>();
    for &(i, j, v) in edges {
        if v > radius {
            break;
        }
        let (a, b) = (labels[i], labels[j]);
        for g in &mut labels {
            if *g == b {
                *g = a;
            }
        }
    }
    let mut counts = vec![0; n + 1];
    for &g in &labels {
        counts[g] += 1;
    }
    for g in &mut labels {
        if counts[*g] < size {
            *g = 0;
        }
    }
    labels
}
#[derive(Default)]
struct Branch {
    parent: usize,
    birth: f64,
    death: f64,
    stability: f64,
    size: usize,
    children: Vec<usize>,
    node: usize,
}
fn hierarchy(nodes: &[Edge], sizes: &[usize], o: &Options) -> (Vec<usize>, Value) {
    let n = nodes.len() + 1;
    let root = 2 * n - 2;
    let mut branches = vec![Branch {
        node: root,
        size: n,
        ..Default::default()
    }];
    let mut parent = vec![0usize; n];
    let mut exit = vec![0.; n];
    let mut queue = VecDeque::from([(root, 0usize)]);
    // Bound reciprocal distance at coincident points to keep probabilities finite.
    let cap = (f64::MAX / (4. * n as f64)).sqrt();
    while let Some((node, b)) = queue.pop_front() {
        let (a, c, dist) = nodes[node - n];
        let lambda = (1. / dist).min(cap);
        let split = sizes[a] >= o.min_size && sizes[c] >= o.min_size;
        for child in [a, c] {
            if split || sizes[child] < o.min_size {
                let branch = &mut branches[b];
                branch.death = branch.death.max(lambda);
                branch.stability += (lambda - branch.birth) * sizes[child] as f64;
            }
            if split {
                let id = branches.len();
                branches[b].children.push(id);
                branches.push(Branch {
                    parent: b,
                    node: child,
                    size: sizes[child],
                    birth: lambda,
                    ..Default::default()
                });
                queue.push_back((child, id));
            } else if sizes[child] < o.min_size {
                let mut stack = vec![child];
                while let Some(i) = stack.pop() {
                    if i < n {
                        parent[i] = b;
                        exit[i] = lambda;
                    } else {
                        let (left, right, _) = nodes[i - n];
                        stack.extend([left, right]);
                    }
                }
            } else {
                queue.push_back((child, b));
            }
        }
    }
    let k = branches.len();
    let mut mass = vec![0.; k];
    let mut choose = vec![false; k];
    for i in (0..k).rev() {
        let b = &branches[i];
        let child_mass = b.children.iter().map(|&c| mass[c]).sum::<f64>();
        if (i != 0 || o.allow_single)
            && (if o.selection == "leaf" {
                b.children.is_empty()
            } else {
                b.stability >= child_mass
            })
        {
            mass[i] = b.stability;
            choose[i] = true;
        } else {
            mass[i] = child_mass;
        }
    }
    let mut owners = vec![0usize; k];
    for (i, b) in branches.iter().enumerate() {
        owners[i] = owners[b.parent];
        if owners[i] == 0 && choose[i] {
            owners[i] = i + 1;
        }
    }
    // Legacy max_lambdas emits an entry when the parent changes, leaving
    // the final parent at zero. Preserve this only on explicit request.
    let death = |g: usize| {
        if o.legacy_scores && g + 1 == k {
            0.
        } else {
            branches[g].death
        }
    };
    let mut labels = vec![0; n];
    let mut p = vec![0.; n];
    let mut outlier = vec![0.; n];
    for i in 0..n {
        let id = owners[parent[i]];
        if id > 0 && (id != 1 || exit[i] >= branches[0].death) {
            labels[i] = id;
            p[i] = if death(id - 1) == 0. {
                1.
            } else {
                (exit[i] / death(id - 1)).min(1.)
            };
        }
        outlier[i] = if death(parent[i]) == 0. {
            0.
        } else {
            (1. - exit[i] / death(parent[i])).clamp(0., 1.)
        };
    }
    // Figures 20.21–22 classify the saved scores across *all* input
    // observations. Keep noise (zero membership) in the first interval.
    let breaks = |v: &[f64]| {
        let mut sorted = v.to_vec();
        sorted.sort_unstable_by(f64::total_cmp);
        crate::theme::jenks(&sorted, 6)
    };
    let score_breaks = json!({"membership":breaks(&p), "outlier":breaks(&outlier)});
    let branch_data = hierarchy::detail(&branches, &parent, &exit, &owners, &mass);
    (
        labels,
        json!({"branches":branch_data,"parent":parent,"exit":exit,"membership":p,"outlier":outlier,"scoreBreaks":score_breaks}),
    )
}

fn summarize(rows: &Rows, raw: &[usize], scales: &Scales) -> (Value, Vec<Vec<usize>>) {
    let n = rows.len();
    let cols = rows[0].len();
    let mut ids = vec![vec![]; n + 1];
    for (i, &g) in raw.iter().enumerate() {
        ids[g].push(i);
    }
    let mut groups = ids.drain(1..).filter(|g| !g.is_empty()).collect::<Vec<_>>();
    groups.sort_by_key(|g| (std::cmp::Reverse(g.len()), g[0]));
    let mut values = vec![0; n];
    let mut centers = vec![];
    let mut within = vec![];
    let stats = |slots: &[usize]| {
        let mut center = vec![0.; cols];
        for &i in slots {
            for (mean, &x) in center.iter_mut().zip(&rows[i]) {
                *mean += x / slots.len() as f64;
            }
        }
        let sum = slots
            .iter()
            .map(|&i| super::squared(&center, &rows[i]))
            .sum::<f64>();
        (center, sum)
    };
    for (g, slots) in groups.iter().enumerate() {
        for &i in slots {
            values[i] = g + 1;
        }
        let (center, sum) = stats(slots);
        centers.push(center);
        within.push(sum);
    }
    let total = stats(&groups.iter().flatten().copied().collect::<Vec<_>>()).1;
    let wss = within.iter().sum::<f64>();
    let fit = if total > 0. {
        Some(1. - wss / total)
    } else {
        None
    };
    // Keep the fit and sums of squares in transformed space. Only
    // non-noise observations contribute to either set of centers.
    let original: Rows = centers
        .iter()
        .map(|row| {
            row.iter()
                .zip(scales)
                .map(|(v, (a, b))| a + b * v)
                .collect()
        })
        .collect();
    let result = json!({"values":values,"groups":groups,"noise":ids[0],"centers":centers,"within":within,
        "originalCenters":original,
        "metrics":{"totalSS":total,"withinSS":wss,"fit":fit,"sizes":groups.iter().map(Vec::len).collect::<Vec<_>>(),"noise":ids[0].len()}});
    (result, groups)
}

pub(crate) fn run(ds: &Dataset, x: &[String], opts: &Value) -> Result<Value, String> {
    let o: Options = serde_json::from_value(opts.clone()).map_err(|e| e.to_string())?;
    let n = ds.keys.len();
    let heat = o.method == Method::Heat;
    if o.threshold_only
        && (!matches!(o.method, Method::Dbscan | Method::Star) || o.radius.is_some())
    {
        return Err("Request automatic distance only for DBSCAN or DBSCAN*.".into());
    }
    if o.tie_order == TieOrder::Classic && o.method != Method::Hdbscan {
        return Err("Classic edge ordering requires HDBSCAN.".into());
    }
    if !(2..=5000).contains(&n) || (n as u64).pow(2) * x.len().max(2) as u64 > 200_000_000 {
        return Err(
            "Use 2–5,000 observations and at most 200 million pairwise coordinate comparisons."
                .into(),
        );
    }
    if !heat && !(1..=n).contains(&o.min_pts)
        || matches!(o.method, Method::Star | Method::Hdbscan) && !(2..=n).contains(&o.min_size)
    {
        return Err("Minimum points must be 1–n and minimum cluster size 2–n.".into());
    }
    if !matches!(o.distance.as_str(), "euclidean" | "manhattan")
        || !matches!(o.selection.as_str(), "eom" | "leaf")
        || !(o.alpha > 0. && o.alpha.is_finite())
    {
        return Err("Check distance, cluster selection and positive alpha.".into());
    }
    if heat
        && (o.distance != "euclidean"
            || !matches!(o.transform, Transform::Raw)
            || ds
                .geometries
                .iter()
                .any(|g| !matches!(g, Geometry::Point(_))))
    {
        return Err("Heat Map requires a point layer with raw planar coordinates.".into());
    }
    let (rows, scales) = inputs(ds, x, &o)?;
    if heat && rows[0].len() != 2 {
        return Err("Select projected X and Y.".into());
    }
    let d = |i: usize, j: usize| {
        if o.distance == "euclidean" {
            super::squared(&rows[i], &rows[j]).sqrt()
        } else {
            rows[i]
                .iter()
                .zip(&rows[j])
                .map(|(a, b)| (a - b).abs())
                .sum::<f64>()
        }
    };
    let mut nearest = f64::default();
    let mut core = vec![];
    let mut dist = Vec::with_capacity(n);
    for i in 0..n {
        dist.clear();
        let mut min = f64::INFINITY;
        for j in 0..n {
            let v = d(i, j);
            if !v.is_finite() {
                return Err("Choose variables with finite distances.".into());
            }
            if i != j {
                min = min.min(v);
            }
            if !o.threshold_only {
                dist.push(v);
            }
        }
        nearest = nearest.max(min);
        if !heat && !o.threshold_only {
            core.push(*dist.select_nth_unstable_by(o.min_pts - 1, f64::total_cmp).1);
        }
    }
    if o.threshold_only {
        return Ok(json!({"bandwidth":nearest}));
    }
    let radius = o.radius.unwrap_or(nearest);
    if o.method != Method::Heat && o.method != Method::Hdbscan && o.alpha != 1. {
        return Err("Alpha only applies to HDBSCAN.".into());
    }
    if o.method != Method::Hdbscan && (!radius.is_finite() || radius < 0.) {
        return Err("Use a nonnegative distance threshold.".into());
    }
    if heat {
        let widths = if o.core_field.is_empty() {
            vec![radius; n]
        } else {
            ds.numeric(&o.core_field)
        };
        if widths.iter().any(|v| !v.is_finite() || *v < 0.) {
            return Err("Select a complete, nonnegative core distance variable.".into());
        }
        let counts = (0..n)
            .map(|i| (0..n).filter(|&j| d(i, j) <= widths[i]).count())
            .collect::<Vec<_>>();
        return Ok(
            json!({"points":rows,"counts":counts,"widths":widths,"radius":radius,"bandwidth":nearest}),
        );
    }
    let mut audit = Value::Null;
    let mut edges = vec![];
    let mut nodes = vec![];
    let mut trace = Vec::new();
    let raw = if o.method == Method::Dbscan {
        classic(&core, radius, &d, &mut trace)
    } else {
        edges = mst(&core, &d, o.alpha, o.tie_order);
        let (tree, sizes) = tree(&edges);
        nodes = tree;
        if o.method == Method::Star {
            star(n, &edges, radius, o.min_size)
        } else {
            let (labels, details) = hierarchy(&nodes, &sizes, &o);
            audit = details;
            labels
        }
    };
    let (mut result, groups) = summarize(&rows, &raw, &scales);
    // Bound the optional order comparison separately from full path matrices.
    if o.method == Method::Dbscan && n <= 1000 {
        result["borders"] = border_points::audit(&groups, &core, radius, &d);
    }
    if o.method == Method::Dbscan && n <= INSPECT_LIMIT {
        result["inspection"] = inspect(&core, radius, &d, trace);
    }
    if o.method != Method::Hdbscan {
        let mut links = vec![];
        let mut count = 0;
        for i in 0..n {
            for j in 0..i {
                if d(i, j) <= radius {
                    count += 1;
                    if count <= 5000 {
                        links.push((i, j));
                    }
                }
            }
        }
        result["graph"] = json!({"count":count,"links":links});
    }
    result["radius"] = json!(radius);
    result["bandwidth"] = json!(nearest);
    result["core"] = json!(core);
    if !edges.is_empty() && n <= INSPECT_LIMIT {
        result["pruning"] = hierarchy::levels(&edges, &d);
    }
    if o.method == Method::Hdbscan {
        let ties = edges.windows(2).filter(|w| w[0].2 == w[1].2).count();
        result["tieOrder"] = json!(match o.tie_order {
            TieOrder::Current => "current",
            TieOrder::Classic => "classic",
        });
        result["tiedEdges"] = json!(ties);
    }
    result["edges"] = json!(edges);
    result["tree"] = json!(nodes);
    result["hierarchy"] = audit;
    result["points"] = json!(rows);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn distance_preview_uses_the_fit_metric_without_assigning_clusters() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Prim49.geojson"))
            .unwrap();
        let fields = ["X".to_owned(), "Y".to_owned()];
        for metric in ["euclidean", "manhattan"] {
            let mut opts = json!({"method":"star","distance":metric,"thresholdOnly":true});
            let preview = run(&ds, &fields, &opts).unwrap();
            opts["thresholdOnly"] = json!(false);
            let result = run(&ds, &fields, &opts).unwrap();
            assert_eq!(preview, json!({"bandwidth": result["radius"]}));
        }
    }

    #[test]
    fn nine_points_directed_paths_and_provisional_noise() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Prim49.geojson"))
            .unwrap();
        let fields = ["X".to_owned(), "Y".to_owned()];
        let r = run(&ds, &fields, &json!({"radius":20,"minPts":4})).unwrap();
        assert_eq!(r["values"], json!([1, 1, 0, 1, 1, 1, 1, 0, 0]));
        assert!((r["bandwidth"].as_f64().unwrap() - 850_f64.sqrt()).abs() < 1e-12);
        let a = &r["inspection"];
        assert_eq!(a["neighbors"][1], json!([0, 3, 4]));
        assert_eq!(a["neighbors"][2], json!([]));
        assert_eq!(a["parents"][1], json!([1, 1, null, 1, 1, 3, 4, null, null]));
        assert_eq!(a["parents"][0][1], Value::Null);
        assert_eq!(a["trace"][0]["noise"], true);
        assert_eq!(a["trace"][1]["added"], json!([1, 0, 3, 4]));
        assert_eq!(a["distances"][7][8], 15.0);
        let auto = run(&ds, &fields, &json!({})).unwrap();
        let mut degrees = auto["inspection"]["neighbors"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_array().unwrap().len())
            .collect::<Vec<_>>();
        degrees.sort();
        assert_eq!((degrees[0], degrees[8]), (1, 5));
    }

    #[test]
    fn cluster_heat_radii_follow_projected_units() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/ItalyBanks.geojson"))
                .unwrap();
        let fields = ["COORD_X".to_owned(), "COORD_Y".to_owned()];
        let r = run(
            &ds,
            &fields,
            &json!({"method":"hdbscan","minPts":10,"minSize":10}),
        )
        .unwrap();
        let original: Value = serde_json::from_str(include_str!(
            "../../../../tests/reference/density51-legacy.json"
        ))
        .unwrap();
        assert_eq!(r["values"], original["banks"]["values"]);
        for i in 0..261 {
            let radius = r["core"][i].as_f64().unwrap();
            assert!((radius - original["banks"]["core"][i].as_f64().unwrap()).abs() < 1e-7);
        }
        let wide = run(&ds, &fields, &json!({"radius":50000})).unwrap();
        assert!(wide.get("inspection").is_none());
        assert!(run(
            &ds,
            &fields,
            &json!({"method":"heat","coreField":"unknown"})
        )
        .is_err());
    }
}
