//! Two-variable dimensionality reduction and partition diagnostics.
//! Every output is indexed by immutable source slot. Keep case-specific
//! field names and expected answers outside the production code.
use crate::{
    cluster,
    dataset::Dataset,
    weights::{Contiguity, Weights},
};
use serde_json::{json, Value};

pub(crate) mod mds;
mod pam;
pub(crate) mod pca;

type Point = [f64; 2];
type Graph = [Vec<usize>];

fn field(ds: &Dataset, name: &str) -> Result<Vec<f64>, String> {
    let values = ds.numeric(name);
    if values.iter().any(|v| !v.is_finite()) {
        return Err(format!("Choose a complete numeric field for {name}"));
    }
    Ok(values)
}

struct Scores {
    means: Point,
    scales: Point,
    z: Vec<Point>,
}

impl Scores {
    fn new(ds: &Dataset, x: &[String]) -> Result<Self, String> {
        if x[0] == x[1] {
            return Err("Choose two distinct variables".into());
        }
        let n = ds.keys.len();
        let mut scores = Self {
            means: [0.; 2],
            scales: [0.; 2],
            z: vec![[0.; 2]; n],
        };
        for (j, name) in x[..2].iter().enumerate() {
            let col = field(ds, name)?;
            let mean = col[0] + col.iter().map(|v| v - col[0]).sum::<f64>() / n as f64;
            let sd = (col.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / (n - 1) as f64).sqrt();
            if !sd.is_finite() || sd == 0. {
                return Err(format!(
                    "Cannot standardize {name}. Check variation and range."
                ));
            }
            scores.means[j] = mean;
            scores.scales[j] = sd;
            for (p, v) in scores.z.iter_mut().zip(col) {
                p[j] = (v - mean) / sd;
            }
        }
        Ok(scores)
    }
}

fn sq(a: Point, b: Point) -> f64 {
    (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)
}

fn group(label: &str, slots: &[usize]) -> Value {
    json!({"label":label,"slots":slots})
}

fn partition(labels: &[usize], k: usize) -> Vec<Vec<usize>> {
    let mut groups = vec![Vec::new(); k];
    for (i, &label) in labels.iter().enumerate() {
        groups[label].push(i);
    }
    groups
}

fn buttons(groups: &[Vec<usize>], label: &str) -> Vec<Value> {
    groups
        .iter()
        .enumerate()
        .map(|(i, members)| group(&format!("{label} {}", i + 1), members))
        .collect()
}

fn split_scores(metrics: Value, values: Vec<f64>) -> Value {
    let (high, low): (Vec<_>, Vec<_>) = (0..values.len()).partition(|&i| values[i] >= 0.);
    json!({"metrics":metrics,"groups":[group("Nonnegative",&high),group("Negative",&low)],"values":values})
}

fn ensure_pair_budget(pairs: u64) -> Result<(), String> {
    if pairs > 50_000_000 {
        return Err(
            "Exact pairwise comparison exceeds 50 million pairs. Use a smaller sample.".into(),
        );
    }
    Ok(())
}

fn pairs(n: usize) -> u64 {
    n as u64 * n.saturating_sub(1) as u64 / 2
}

fn dimensions(method: &str, s: Scores) -> Result<Value, String> {
    let z = s.z;
    if method == "scale" {
        let total = z.iter().map(|p| sq(*p, [0.; 2])).sum::<f64>();
        return Ok(split_scores(
            json!({"均值":s.means,"标准差":s.scales,"总平方和":total}),
            z.iter().map(|p| p[0]).collect(),
        ));
    }
    // A 2x2 correlation matrix has eigenvectors (1, ±1)/sqrt(2).
    // Fix the sign of the first loading so that scores are reproducible.
    let r = (z.iter().map(|p| p[0] * p[1]).sum::<f64>() / (z.len() - 1) as f64).clamp(-1., 1.);
    let sign = if r < 0. { -1. } else { 1. };
    let coordinates: Vec<_> = z
        .iter()
        .map(|&[x, y]| {
            let h = std::f64::consts::FRAC_1_SQRT_2;
            [(x + sign * y) * h, (x - sign * y) * h]
        })
        .collect();
    let metrics = {
        // Classical MDS on Euclidean data: B = -J D² J / 2 = (JZ)(JZ)'.
        // Its principal coordinates are Z times the PCA eigenvectors.
        // Double-center actual distances independently for the reconstruction
        // check, without allocating square distance or Gram matrices.
        let n = z.len();
        ensure_pair_budget(pairs(n))?;
        let mut means = vec![0.; n];
        for i in 0..n {
            for j in 0..i {
                let d = sq(z[i], z[j]);
                means[i] += d;
                means[j] += d;
            }
        }
        for m in &mut means {
            *m /= n as f64;
        }
        let grand = means.iter().sum::<f64>() / n as f64;
        let diagonal: Vec<_> = means.iter().map(|m| m - grand / 2.).collect();
        let mut error = 0_f64;
        for i in 0..n {
            for j in 0..i {
                let d = sq(z[i], z[j]);
                let b = (means[i] + means[j] - grand - d) / 2.;
                error = error.max((diagonal[i] + diagonal[j] - 2. * b - d).abs());
                error = error.max((sq(coordinates[i], coordinates[j]) - d).abs());
            }
        }
        json!({"迹":diagonal.iter().sum::<f64>(),"前两行距离":sq(z[0],z[1]).sqrt(),
               "重构误差低于 1e-10":error<1e-10})
    };
    let mut result = split_scores(metrics, coordinates.iter().map(|p| p[0]).collect());
    result["coordinates"] = json!(coordinates);
    Ok(result)
}

fn sne(z: &[Point], options: &Value) -> Result<Value, String> {
    let sigma = match options.get("sigma") {
        Some(v) => v.as_f64().ok_or("Expected numeric bandwidth")?,
        None => 0.5,
    };
    if sigma <= 0. || !(2. * sigma).is_finite() {
        return Err("Choose a finite positive bandwidth".into());
    }
    let anchor = index(options, "anchor", 0)?;
    if anchor >= z.len() {
        return Err("Invalid anchor row".into());
    }
    let mut distances: Vec<_> = z.iter().map(|&p| sq(p, z[anchor])).collect();
    distances[anchor] = f64::INFINITY;
    let smallest = distances.iter().copied().fold(f64::INFINITY, f64::min);
    let probabilities = |width: f64| {
        // Subtract the smallest squared distance before exponentiation,
        // so at least one neighbor has nonzero mass even at small widths.
        let mut p: Vec<_> = distances
            .iter()
            .map(|d| (-0.5 * ((d - smallest).sqrt() / width).powi(2)).exp())
            .collect();
        let sum = p.iter().sum::<f64>();
        for t in &mut p {
            *t /= sum;
        }
        let entropy = -p
            .iter()
            .filter(|&&t| t > 0.)
            .map(|t| t * t.ln())
            .sum::<f64>();
        (entropy.exp(), p)
    };
    let (a, values) = probabilities(sigma);
    let (b, _) = probabilities(2. * sigma);
    let nearest: Vec<_> = (0..z.len()).filter(|&i| distances[i] == smallest).collect();
    Ok(
        json!({"metrics":{"困惑度":[a,b]},"groups":[group("Anchor",&[anchor]),group("Nearest",&nearest)],
              "values":values}),
    )
}

fn medoids(ds: &Dataset, z: &[Point], groups: &[Vec<usize>]) -> Result<Value, String> {
    ensure_pair_budget(groups.iter().map(|g| pairs(g.len())).sum())?;
    let mut medoids = Vec::new();
    let mut cost = vec![0_f64; z.len()];
    let mut values = vec![0_f64; z.len()];
    for g in groups {
        for (pos, &i) in g.iter().enumerate() {
            for &j in &g[..pos] {
                let d = sq(z[i], z[j]).sqrt();
                cost[i] += d;
                cost[j] += d;
            }
        }
        let &m = g
            .iter()
            .min_by(|&&a, &&b| cost[a].total_cmp(&cost[b]))
            .ok_or("Empty cluster")?;
        medoids.push(m);
        for &i in g {
            values[i] = sq(z[m], z[i]).sqrt();
        }
    }
    let keys: Vec<_> = medoids.iter().map(|&i| &ds.keys[i]).collect();
    let mut links = vec![group("Medoids", &medoids)];
    links.extend(buttons(groups, "Cluster"));
    Ok(json!({"metrics":{"代表行":keys},"groups":links,"values":values}))
}

fn labels(
    ds: &Dataset,
    x: &[String],
    method: &str,
    k: usize,
    seed: u64,
) -> Result<Vec<usize>, String> {
    let mut fitted = cluster::fit(ds, method, x, k, seed)?;
    let mut labels: Vec<usize> =
        serde_json::from_value(fitted["labels"].take()).map_err(|e| e.to_string())?;
    if labels.len() != ds.keys.len() || labels.iter().any(|&v| !(1..=k).contains(&v)) {
        return Err("Invalid cluster assignments".into());
    }
    for label in &mut labels {
        *label -= 1;
    }
    Ok(labels)
}

fn agreement(a: &[usize], b: &[usize], groups: &[Vec<usize>]) -> Value {
    // Contingency table counts avoid enumerating the n(n-1)/2 pairs.
    let k = groups.len();
    let mut sizes = vec![0; k];
    let mut cells = vec![vec![0; k]; k];
    for (&g, &h) in a.iter().zip(b) {
        cells[g][h] += 1;
        sizes[h] += 1;
    }
    let values: Vec<usize> = a
        .iter()
        .zip(b)
        .map(|(&g, &h)| groups[g].len() + sizes[h] - 2 * cells[g][h])
        .collect();
    let diff = values.iter().map(|&v| v as u64).sum::<u64>() / 2;
    let total = pairs(a.len()) as f64;
    let p = groups.iter().map(|g| pairs(g.len())).sum::<u64>() as f64 / total;
    let q = sizes.into_iter().map(pairs).sum::<u64>() as f64 / total;
    let rand = 1. - diff as f64 / total;
    let chance = p * q + (1. - p) * (1. - q);
    let ari = if diff == 0 {
        1.
    } else {
        (rand - chance) / (1. - chance)
    };
    json!({"metrics":{"分歧对":diff,"Rand":rand,"ARI":ari},"groups":buttons(groups,"K Means"),"values":values})
}
fn crossings(graph: &Graph, labels: &[usize]) -> Vec<usize> {
    graph
        .iter()
        .enumerate()
        .map(|(i, row)| row.iter().filter(|&&j| labels[i] != labels[j]).count())
        .collect()
}

fn graph_quality(
    method: &str,
    graph: &Graph,
    labels: &[usize],
    groups: &[Vec<usize>],
) -> Result<Value, String> {
    let links = buttons(groups, "Cluster");
    if method == "ncut" {
        let values = crossings(graph, labels);
        let mut ncut = 0.;
        for g in groups {
            let volume = g.iter().map(|&i| graph[i].len()).sum::<usize>();
            if volume == 0 {
                return Err("Normalized cut requires a positive degree sum in every group".into());
            }
            ncut += g.iter().map(|&i| values[i]).sum::<usize>() as f64 / volume as f64;
        }
        let cut = values.iter().sum::<usize>() / 2;
        return Ok(json!({"metrics":{"切边":cut,"Ncut":ncut},"groups":links,"values":values}));
    }
    let mut counts = vec![0; groups.len()];
    let mut largest = vec![0; groups.len()];
    let mut values = vec![0; graph.len()];
    let mut members = Vec::new();
    for (start, &label) in labels.iter().enumerate() {
        if values[start] != 0 {
            continue;
        }
        members.clear();
        members.push(start);
        values[start] = 1;
        let mut next = 0;
        while next < members.len() {
            let i = members[next];
            next += 1;
            for &j in &graph[i] {
                if values[j] == 0 && labels[j] == label {
                    values[j] = 1;
                    members.push(j);
                }
            }
        }
        counts[label] += 1;
        largest[label] = largest[label].max(members.len());
        for &i in &members {
            values[i] = members.len();
        }
    }
    Ok(json!({"metrics":{"连通块":counts,"最大块":largest},"groups":links,"values":values}))
}

fn root(parent: &mut [usize], mut i: usize) -> usize {
    while i != parent[i] {
        parent[i] = parent[parent[i]];
        i = parent[i];
    }
    i
}

// Minimum spanning forest cut at k components. Only adjacent observations
// can merge. Equal weights break ties by the two original source slots.
fn constrained(graph: &Graph, field: &[f64], k: usize) -> Result<Vec<usize>, String> {
    let n = graph.len();
    let mut edges = Vec::new();
    for (i, row) in graph.iter().enumerate() {
        for &j in row {
            if j > i {
                let d = (field[i] - field[j]).abs();
                if !d.is_finite() {
                    return Err("Edge cost overflow".into());
                }
                edges.push((d, i, j));
            }
        }
    }
    edges.sort_unstable_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)).then(a.2.cmp(&b.2)));
    let mut parent: Vec<_> = (0..n).collect();
    let mut size = vec![1; n];
    let mut left = n;
    for (_, i, j) in edges {
        if left == k {
            break;
        }
        let (mut a, mut b) = (root(&mut parent, i), root(&mut parent, j));
        if a != b {
            if size[a] < size[b] {
                std::mem::swap(&mut a, &mut b);
            }
            parent[b] = a;
            size[a] += size[b];
            left -= 1;
        }
    }
    if left != k {
        return Err(format!(
            "Queen graph has {left} components. Choose at least {left} regions."
        ));
    }
    let mut next = 0;
    let mut seen = vec![None; n];
    Ok((0..n)
        .map(|i| {
            let rep = root(&mut parent, i);
            *seen[rep].get_or_insert_with(|| {
                next += 1;
                next - 1
            })
        })
        .collect())
}

// Removing an articulation point breaks spatial contiguity. Mark all of
// them in a single iterative DFS over the induced subgraph of each region.
fn articulation(graph: &Graph, labels: &[usize]) -> Vec<bool> {
    let n = graph.len();
    let mut order = vec![0; n];
    let mut low = vec![0; n];
    let mut parent = vec![None; n];
    let mut cut = vec![false; n];
    let mut clock = 0;
    let mut stack = Vec::new();
    for start in 0..n {
        if order[start] != 0 {
            continue;
        }
        let mut children = 0;
        clock += 1;
        order[start] = clock;
        low[start] = clock;
        stack.push((start, 0));
        while let Some((i, index)) = stack.pop() {
            if index == graph[i].len() {
                if let Some(p) = parent[i] {
                    if p != start && low[i] >= order[p] {
                        cut[p] = true;
                    }
                    low[p] = usize::min(low[p], low[i]);
                }
                continue;
            }
            stack.push((i, index + 1));
            let j = graph[i][index];
            if labels[i] != labels[j] || parent[i] == Some(j) {
                continue;
            }
            if order[j] == 0 {
                children += usize::from(i == start);
                clock += 1;
                parent[j] = Some(i);
                order[j] = clock;
                low[j] = clock;
                stack.push((j, 0));
            } else {
                low[i] = low[i].min(order[j]);
            }
        }
        cut[start] = children > 1;
    }
    cut
}

fn relocate(
    ds: &Dataset,
    z: &[Point],
    graph: &Graph,
    labels: &[usize],
    groups: &[Vec<usize>],
) -> Result<Value, String> {
    let cut = articulation(graph, labels);
    let centers: Vec<Point> = groups
        .iter()
        .map(|g| std::array::from_fn(|j| g.iter().map(|&i| z[i][j]).sum::<f64>() / g.len() as f64))
        .collect();
    let mut choices = 0;
    let mut best: Option<(f64, usize, usize)> = None;
    let mut values = vec![None; z.len()];
    let mut seen = vec![usize::MAX; groups.len()];
    for (i, &src) in labels.iter().enumerate() {
        let old = groups[src].len() as f64;
        if cut[i] || old <= 1. {
            continue;
        }
        let decrease = sq(z[i], centers[src]) * old / (old - 1.);
        for &j in &graph[i] {
            let dst = labels[j];
            if dst == src || seen[dst] == i {
                continue;
            }
            seen[dst] = i;
            let new = groups[dst].len() as f64;
            let gain = decrease - sq(z[i], centers[dst]) * new / (new + 1.);
            choices += 1;
            values[i] = Some(values[i].map_or(gain, |prev: f64| prev.max(gain)));
            // A descending slot tie break follows the classroom enumeration.
            let candidate = (gain, i, dst);
            if best.is_none_or(|v| candidate > v) {
                best = Some(candidate);
            }
        }
    }
    let (gain, i, dst) = best.ok_or("No feasible boundary moves for this partition")?;
    let mut links = vec![
        group("Best move", &[i]),
        group("Target region", &groups[dst]),
    ];
    links.extend(buttons(groups, "Region"));
    Ok(
        json!({"metrics":{"可行移动":choices,"最佳行":ds.keys[i],"平方和降幅":gain},
              "groups":links,"values":values}),
    )
}

fn index(options: &Value, name: &str, default: usize) -> Result<usize, String> {
    match options.get(name) {
        Some(v) => v
            .as_u64()
            .and_then(|v| usize::try_from(v).ok())
            .ok_or_else(|| format!("Expected a nonnegative integer for {name}")),
        None => Ok(default),
    }
}

pub fn run(ds: &Dataset, method: &str, x: &[String], options: &Value) -> Result<Value, String> {
    let n = ds.keys.len();
    if n < 2 {
        return Err("At least two rows required".into());
    }
    if method == "embedding_weights" {
        return mds::embedding_weights(ds, options);
    }
    if method == "maxp" {
        return crate::azp::maxp(ds, x, options);
    }
    if method == "mds" && (x.len() != 2 || options.get("algorithm").is_some()) {
        return mds::run(ds, x, options);
    }
    if method == "pca" {
        return pca::run(ds, x, options);
    }
    if method == "pam" {
        return pam::run(ds, x, options);
    }
    let fields = match method {
        "constrained" => 1,
        "relocate" => 3,
        _ => 2,
    };
    if x.len() != fields {
        return Err(format!("Choose {fields} numeric fields"));
    }
    let k = index(options, "k", 3)?;
    let seed = match options.get("seed") {
        Some(v) => v.as_u64().ok_or("Expected nonnegative seed")?,
        None => 12345,
    };
    if matches!(method, "constrained" | "relocate") {
        if !(2..=20.min(n)).contains(&k) {
            return Err("Choose 2–20 regions, at most the row count".into());
        }
        let cost = field(ds, &x[fields - 1])?;
        let graph = Weights::build(ds, Contiguity::Queen)?.neighbors;
        let labels = constrained(&graph, &cost, k)?;
        let groups = partition(&labels, k);
        if method == "relocate" {
            return relocate(ds, &Scores::new(ds, x)?.z, &graph, &labels, &groups);
        }
        let sizes: Vec<_> = groups.iter().map(Vec::len).collect();
        let cut = crossings(&graph, &labels).iter().sum::<usize>() / 2;
        let values: Vec<_> = labels.iter().map(|v| v + 1).collect();
        return Ok(
            json!({"metrics":{"组人数":sizes,"切边":cut},"groups":buttons(&groups,"Region"),"values":values}),
        );
    }
    if matches!(method, "scale" | "mds" | "sne") {
        let scores = Scores::new(ds, x)?;
        if method == "sne" {
            return sne(&scores.z, options);
        }
        return dimensions(method, scores);
    }
    if !matches!(method, "medoids" | "ncut" | "connected" | "agreement") {
        return Err("Unknown partition diagnostic".into());
    }
    let a = labels(ds, x, "kmeans", k, seed)?;
    let groups = partition(&a, k);
    match method {
        "medoids" => medoids(ds, &Scores::new(ds, x)?.z, &groups),
        "agreement" => Ok(agreement(&a, &labels(ds, x, "ward", k, seed)?, &groups)),
        _ => graph_quality(
            method,
            &Weights::build(ds, Contiguity::Queen)?.neighbors,
            &a,
            &groups,
        ),
    }
}
#[cfg(test)]
mod tests {
    use super::*;

    fn chicago() -> Dataset {
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap()
    }

    fn check_value(a: &Value, b: &Value) {
        match b {
            Value::Object(expected) => {
                assert_eq!(a.as_object().unwrap().len(), expected.len());
                for (key, v) in expected {
                    check_value(&a[key], v);
                }
            }
            Value::Array(expected) => {
                assert_eq!(a.as_array().unwrap().len(), expected.len());
                for (i, v) in expected.iter().enumerate() {
                    check_value(&a[i], v);
                }
            }
            Value::Number(n) if n.is_f64() => assert!(
                (a.as_f64().unwrap() - n.as_f64().unwrap()).abs() <= 6e-9,
                "{a} != {b}"
            ),
            _ => assert_eq!(a, b),
        }
    }

    #[test]
    fn textbook_metrics_and_links() {
        let c = chicago();
        let cases: Vec<Value> =
            serde_json::from_str(include_str!("../../../tests/lessons/catalog.json")).unwrap();
        for (chapter, method) in [
            (1, "scale"),
            (2, "pca"),
            (3, "mds"),
            (4, "sne"),
            (7, "medoids"),
            (8, "ncut"),
            (9, "connected"),
            (10, "constrained"),
            (11, "relocate"),
            (12, "agreement"),
        ] {
            let x: Vec<String> = match chapter {
                10 => vec!["medinc".into()],
                11 => vec!["unemprt".into(), "lt_high".into(), "medinc".into()],
                _ => vec!["unemprt".into(), "lt_high".into()],
            };
            let expected = cases
                .iter()
                .find(|c| c["id"] == format!("2.{chapter:02}"))
                .unwrap();
            let result = run(&c, method, &x, &json!({})).unwrap();
            check_value(&result["metrics"], &expected["expected"]);
            assert_eq!(result["values"].as_array().unwrap().len(), c.keys.len());
            let groups = result["groups"].as_array().unwrap();
            assert!(!groups.is_empty());
            for g in groups {
                let mut slots: Vec<usize> = serde_json::from_value(g["slots"].clone()).unwrap();
                let n = slots.len();
                slots.sort_unstable();
                slots.dedup();
                assert_eq!(n, slots.len());
                assert!(n > 0 && n < c.keys.len() && *slots.last().unwrap() < c.keys.len());
            }
        }
    }

    #[test]
    fn anti_correlated_columns_and_small_bandwidth() {
        let ds =
            crate::csv::read(b"x,y\n90,11\n70,13\n60,14\n10,19\n", &Default::default()).unwrap();
        let x = ["x".into(), "y".into()];
        for m in ["mds", "pca"] {
            let result = run(&ds, m, &x, &json!({})).unwrap();
            let coords: Vec<Point> = serde_json::from_value(result["coordinates"].clone()).unwrap();
            assert!(coords[0][0] > 0. && coords[3][0] < 0.);
            assert!(coords.iter().all(|p| p[1].abs() < 1e-10));
        }
        let p = run(&ds, "sne", &x, &json!({"anchor":1,"sigma":1e-50})).unwrap();
        assert_eq!(p["values"], json!([0., 0., 1., 0.]));
        for opt in [
            json!({"anchor":4}),
            json!({"sigma":0.0}),
            json!({"sigma":-1.}),
        ] {
            assert!(run(&ds, "sne", &x, &opt).is_err());
        }
        assert!(run(&ds, "mds", &["x".into(), "x".into()], &json!({})).is_err());
        assert!(run(&ds, "constrained", &["x".into()], &json!({"k":3})).is_err());
    }

    #[test]
    fn deterministic_ties_and_disconnected_regions() {
        let g = vec![vec![1], vec![0, 2], vec![1], vec![]];
        assert_eq!(constrained(&g, &[1.; 4], 3).unwrap(), vec![0, 0, 1, 2]);
        assert!(constrained(&g, &[1.; 4], 1).is_err());
        let labels = [0, 1, 0, 1];
        let groups = partition(&labels, 2);
        let quality = graph_quality("connected", &g, &labels, &groups).unwrap();
        assert_eq!(quality["metrics"]["连通块"], json!([2, 2]));
        let renamed = agreement(&labels, &[1, 0, 1, 0], &groups);
        assert_eq!(renamed["metrics"]["ARI"], 1.);
    }

    #[test]
    fn articulation_matches_brute_force_on_all_five_node_graphs() {
        fn components(g: &Graph, exclude: Option<usize>) -> usize {
            let mut visited = vec![false; g.len()];
            if let Some(i) = exclude {
                visited[i] = true;
            }
            let mut n = 0;
            for i in 0..g.len() {
                if visited[i] {
                    continue;
                }
                n += 1;
                let mut todo = vec![i];
                while let Some(v) = todo.pop() {
                    if visited[v] {
                        continue;
                    }
                    visited[v] = true;
                    todo.extend_from_slice(&g[v]);
                }
            }
            n
        }
        for mask in 0..(1 << 10) {
            let mut g = vec![vec![]; 5];
            let mut bit = 1;
            for i in 0..5 {
                for j in 0..i {
                    if mask & bit != 0 {
                        g[i].push(j);
                        g[j].push(i);
                    }
                    bit *= 2;
                }
            }
            let count = components(&g, None);
            let truth: Vec<_> = (0..5).map(|i| components(&g, Some(i)) > count).collect();
            assert_eq!(articulation(&g, &[0; 5]), truth);
        }
    }
}
