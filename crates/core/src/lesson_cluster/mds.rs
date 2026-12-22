//! GeoDa-compatible classic metric MDS and SMACOF for complete variables.
//! See GeoDa DialogTools/MDSDlg.cpp, Algorithms/{cluster.cpp,smacof.c}.
//! The legacy SMACOF targets are squared L2 distances and square roots
//! of L1 distances. Projected axes are sample-standardized before reporting.
use super::{pca, split_scores};
use crate::dataset::Dataset;
use serde_json::{json, Value};

type Matrix = Vec<Vec<f64>>;

fn distances(data: &Matrix, city: bool) -> Vec<f64> {
    let n = data[0].len();
    let mut out = Vec::with_capacity(n * (n - 1) / 2);
    for i in 1..n {
        for j in 0..i {
            let mut d = 0.;
            for col in data {
                let delta = col[i] - col[j];
                d += if city { delta.abs() } else { delta * delta };
            }
            out.push(d);
        }
    }
    out
}

fn initialize(delta: &[f64], n: usize, k: usize) -> Result<Matrix, String> {
    // Classical initialization from the double-centered target matrix.
    let mut mean = vec![0.; n];
    let mut a = vec![vec![0.; n]; n];
    let mut pos = 0;
    for i in 1..n {
        for j in 0..i {
            let v = delta[pos].powi(2);
            mean[i] += v;
            mean[j] += v;
            a[i][j] = v;
            a[j][i] = v;
            pos += 1;
        }
    }
    for v in &mut mean {
        *v /= n as f64;
    }
    let avg = mean.iter().sum::<f64>() / n as f64;
    for (i, col) in a.iter_mut().enumerate() {
        for (j, v) in col.iter_mut().enumerate() {
            *v = -0.5 * (*v - mean[i] - mean[j] + avg);
        }
    }
    let mut basis = pca::jacobi(&mut a, true)?;
    let mut order: Vec<_> = (0..n).collect();
    order.sort_by(|&i, &j| a[j][j].total_cmp(&a[i][i]));
    let mut result = vec![];
    for &j in &order[..k] {
        if a[j][j] <= 0. {
            return Err("Insufficient positive dimensions for SMACOF.".into());
        }
        let mut axis = std::mem::take(&mut basis[j]);
        let scale = axis
            .iter()
            .find(|v| v.abs() > 1e-12)
            .ok_or("Degenerate MDS axis")?
            .signum()
            * a[j][j].sqrt();
        for v in &mut axis {
            *v *= scale;
        }
        result.push(axis);
    }
    Ok(result)
}

// The optimizer works on the original target and unstandardized coordinates.
// Its loss is different from the standardized fit statistic in the report.
#[derive(Default)]
struct History {
    majorization: Vec<f64>,
    movement: Vec<f64>,
    power: Vec<Vec<[f64; 2]>>,
}

fn objective(delta: &[f64], z: &Matrix) -> f64 {
    distances(z, false)
        .iter()
        .zip(delta)
        .map(|(d, v)| (d.sqrt() - v).powi(2))
        .sum()
}

fn diagnostic_history(
    input: &Matrix,
    coordinates: &Matrix,
    history: History,
    city: bool,
    smacof: bool,
) -> Result<Value, String> {
    let n = input[0].len();
    // A pair can be inspected without allocating an observation matrix. Because
    // X is centered, mean_j D_ij² = ||x_i||² + trace(XX')/n.
    let norms: Vec<f64> = (0..n)
        .map(|i| input.iter().map(|x| x[i] * x[i]).sum())
        .collect();
    let trace = norms.iter().sum::<f64>();
    let eigen: Vec<f64> = coordinates
        .iter()
        .map(|c| c.iter().map(|v| v * v).sum())
        .collect();
    if !trace.is_finite()
        || !eigen
            .iter()
            .chain(&history.majorization)
            .all(|v| v.is_finite())
    {
        return Err("Rescale input variables to inspect the MDS solution.".into());
    }
    Ok(json!({
       "norms":norms,"total":trace,"scoresSquared":eigen,
       "target":if !smacof {"L2"} else if city {"sqrt(L1)"} else {"L2²"},
       "power":history.power,"movement":history.movement,"objective":history.majorization
    }))
}

fn majorize(
    delta: &[f64],
    mut z: Matrix,
    limit: usize,
    eps: f64,
    mut history: Option<&mut History>,
) -> Result<(Matrix, usize, bool), String> {
    let n = z[0].len();
    let mut next = vec![vec![0.; n]; z.len()];
    let mut count = 0;
    let mut converged = false;
    for _ in 0..limit {
        for col in &mut next {
            col.fill(0.);
        }
        let mut pos = 0;
        let mut loss = 0.;
        // Equal weights imply a centered Guttman transform divided by n.
        for i in 1..n {
            for j in 0..i {
                let d = z.iter().map(|c| (c[i] - c[j]).powi(2)).sum::<f64>().sqrt();
                if history.is_some() {
                    loss += (d - delta[pos]).powi(2);
                }
                if d > 0. {
                    let w = delta[pos] / d;
                    for (col, out) in z.iter().zip(&mut next) {
                        let v = w * (col[i] - col[j]);
                        out[i] += v;
                        out[j] -= v;
                    }
                }
                pos += 1;
            }
        }
        let mut change: f64 = 0.;
        for (a, b) in z.iter().flatten().zip(next.iter_mut().flatten()) {
            *b /= n as f64;
            change = change.max((*a - *b).abs());
        }
        if let Some(h) = history.as_mut() {
            h.majorization.push(loss);
            h.movement.push(change);
        }
        std::mem::swap(&mut next, &mut z);
        count += 1;
        if change < eps {
            converged = true;
            break;
        }
    }
    if let Some(h) = history {
        h.majorization.push(objective(delta, &z));
    }
    for axis in &mut z {
        let mean = axis.iter().sum::<f64>() / n as f64;
        let sd = (axis.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / (n - 1) as f64).sqrt();
        if !sd.is_finite() || sd == 0. {
            return Err("A SMACOF dimension has zero or invalid variance.".into());
        }
        for v in axis {
            *v = (*v - mean) / sd;
        }
    }
    Ok((z, count, converged))
}

// Z'Z has the same non-zero spectrum as ZZ'. Iterate in the small
// variable space, applying Gram-Schmidt twice to deflate earlier vectors.
fn power(
    input: &Matrix,
    k: usize,
    limit: usize,
    mut history: Option<&mut History>,
) -> Result<(Matrix, usize, bool), String> {
    fn dot(a: &[f64], b: &[f64]) -> f64 {
        a.iter().zip(b).map(|(x, y)| x * y).sum()
    }
    fn normalize(a: &mut [f64]) -> Result<(), String> {
        let norm = dot(a, a).sqrt();
        if norm <= 1e-13 || !norm.is_finite() {
            return Err(
                "Degenerate power iteration. Try fewer dimensions or exact classic metric.".into(),
            );
        }
        for v in a {
            *v /= norm;
        }
        Ok(())
    }
    let gram: Matrix = input
        .iter()
        .map(|a| input.iter().map(|b| dot(a, b)).collect())
        .collect();
    let mut basis = Matrix::new();
    let mut iterations = 0;
    let mut converged = true;
    for dim in 0..k {
        let mut v: Vec<f64> = (0..input.len())
            .map(|i| libm::sin(((dim + 3) * (i + 1)) as f64))
            .collect();
        normalize(&mut v)?;
        if let Some(h) = history.as_mut() {
            h.power.push(Vec::new());
        }
        let mut done = false;
        for it in 1..=limit {
            iterations = iterations.max(it);
            let mut next: Vec<f64> = gram.iter().map(|a| dot(a, &v)).collect();
            for _ in 0..2 {
                for b in &basis {
                    let projection = dot(b, &next);
                    for (x, y) in next.iter_mut().zip(b) {
                        *x -= projection * y;
                    }
                }
            }
            normalize(&mut next)?;
            let change = next
                .iter()
                .zip(&v)
                .map(|(a, b)| (a - b).abs())
                .fold(0., f64::max);
            if let Some(h) = history.as_mut() {
                let rayleigh = gram
                    .iter()
                    .zip(&next)
                    .map(|(row, v)| v * dot(row, &next))
                    .sum();
                h.power[dim].push([rayleigh, change]);
            }
            v = next;
            if change < 1e-12 {
                done = true;
                break;
            }
        }
        converged &= done;
        if v.iter().find(|a| a.abs() > 1e-12).is_some_and(|a| *a < 0.) {
            for a in &mut v {
                *a = -*a;
            }
        }
        basis.push(v);
    }
    let mut scores = vec![vec![0.; input[0].len()]; k];
    for (col, weights) in scores.iter_mut().zip(&basis) {
        for (variable, w) in input.iter().zip(weights) {
            for (v, x) in col.iter_mut().zip(variable) {
                *v += w * x;
            }
        }
    }
    Ok((scores, iterations, converged))
}

fn ranked_knn(columns: &Matrix, k: usize, last: bool) -> Vec<Vec<usize>> {
    let n = columns[0].len();
    (0..n)
        .map(|i| {
            let mut others: Vec<_> = (0..n)
                .filter(|&j| i != j)
                .map(|j| {
                    let dsq = columns
                        .iter()
                        .map(|col| (col[i] - col[j]).powi(2))
                        .sum::<f64>();
                    (dsq, j)
                })
                .collect();
            let cmp = |a: &(f64, usize), b: &(f64, usize)| {
                a.0.total_cmp(&b.0)
                    .then(if last { b.1.cmp(&a.1) } else { a.1.cmp(&b.1) })
            };
            others.select_nth_unstable_by(k - 1, cmp);
            others[..k].sort_unstable_by(cmp);
            others[..k].iter().map(|&(_, j)| j).collect()
        })
        .collect()
}

fn knn(columns: &Matrix, k: usize, last: bool) -> Vec<Vec<usize>> {
    let mut graph = ranked_knn(columns, k, last);
    for row in &mut graph {
        row.sort_unstable();
    }
    graph
}

// Vol. 2 Fig. 4.11. Directed edges in the transformed attribute space and
// the embedding use the same Euclidean metric and earlier-row tie rule.
// Divide exact counts before rounding percentages for display.
pub(crate) fn local_fit(z: &Matrix, input: &Matrix) -> Result<Value, String> {
    let n = input[0].len();
    if n > 5000 {
        return Err("Local fit supports at most 5000 rows.".into());
    }
    let k = 8.min(n - 1);
    let high = ranked_knn(input, k, false);
    let low = ranked_knn(z, k, false);
    let mut rows = vec![];
    for size in [1usize, 2, 4, 6, 8] {
        if size > k {
            break;
        }
        let links: usize = high
            .iter()
            .zip(&low)
            .map(|(a, b)| a[..size].iter().filter(|j| b[..size].contains(j)).count())
            .sum();
        rows.push(
            json!({"k":size,"links":links,"density":100.*links as f64/(n*n) as f64,
            "coverage":100.*links as f64/(n*size) as f64}),
        );
    }
    Ok(Value::Array(rows))
}

fn choose(n: usize, k: usize) -> f64 {
    if k > n {
        return 0.;
    }
    (1..=k.min(n - k)).fold(1., |v, i| v * (n + 1 - i) as f64 / i as f64)
}

fn neighbor_settings(n: usize, options: &Value) -> Result<(usize, bool), String> {
    let k = super::index(options, "neighbors", 6)?;
    if n > 5000 || !(1..=32).contains(&k) || k >= n {
        return Err(
            "Neighbor matching supports at most 5000 rows. Use 1 ≤ k ≤ 32 below the row count."
                .into(),
        );
    }
    let last = match options.get("ties") {
        None => false,
        Some(v) if v == "first" => false,
        Some(v) if v == "last" => true,
        _ => return Err("Choose earlier or later row for ties.".into()),
    };
    Ok((k, last))
}

// A scatter plot can be a time-specific t-SNE frame or a rotated view of
// three MDS coordinates. Compute in the original embedding, never pixels.
pub(super) fn embedding_weights(ds: &Dataset, options: &Value) -> Result<Value, String> {
    let n = ds.keys.len();
    let (k, last) = neighbor_settings(n, options)?;
    let keys = options["keys"].as_array().ok_or("Missing embedding keys")?;
    if keys.len() != n
        || !keys
            .iter()
            .zip(&ds.keys)
            .all(|(a, b)| a.as_str() == Some(b.as_str()))
    {
        return Err("Embedding keys do not match this layer".into());
    }
    let rows = options["points"]
        .as_array()
        .filter(|v| v.len() == n)
        .ok_or("Supply one coordinate per observation")?;
    let d = rows
        .first()
        .and_then(Value::as_array)
        .map(Vec::len)
        .filter(|d| matches!(d, 2 | 3))
        .ok_or("Choose two or three embedding dimensions")?;
    let mut coords = vec![Vec::with_capacity(n); d];
    for row in rows {
        let values = row
            .as_array()
            .filter(|v| v.len() == d)
            .ok_or("Inconsistent embedding dimensions")?;
        for (col, v) in coords.iter_mut().zip(values) {
            // Squared Euclidean distances must stay finite on all three axes.
            let x = v
                .as_f64()
                .filter(|x| x.abs() <= (f64::MAX / 12.).sqrt())
                .ok_or("Invalid embedding coordinate")?;
            col.push(x)
        }
    }
    let mut graph = crate::weights::Weights {
        numeric: None,
        keys: ds.keys.clone(),
        neighbors: knn(&coords, k, last),
    };
    let layer = match options["graph"].as_str() {
        Some("knn") => "Embedding",
        Some("intersection") => {
            let geo = crate::analysis::distance(ds, Some(k), 1.)?;
            for (row, other) in graph.neighbors.iter_mut().zip(geo.neighbors) {
                row.retain(|j| other.binary_search(j).is_ok());
            }
            "Intersection"
        }
        _ => return Err("Choose KNN or its intersection with geographic KNN".into()),
    };
    let links = graph.neighbors.iter().map(Vec::len).sum::<usize>();
    let islands = graph.neighbors.iter().filter(|row| row.is_empty()).count();
    Ok(
        json!({"k":k,"links":links,"islands":islands,"dimensions":d,"gal":graph.to_gal(layer,"ogc_fid")?}),
    )
}

// Directed KNN. Preserve isolates and count each directed edge once.
// GeoDa nbrMatchDlg.cpp uses P(X=m), not P(X>=m), and null for no match.
pub(crate) fn overlap(
    ds: &Dataset,
    z: &Matrix,
    input: &Matrix,
    options: &Value,
) -> Result<Value, String> {
    let n = ds.keys.len();
    let (k, last) = neighbor_settings(n, options)?;
    let target = match options.get("compare") {
        None | Some(Value::Null) => crate::analysis::distance(ds, Some(k), 1.)?.neighbors,
        Some(v) => {
            let fields: Vec<String> = serde_json::from_value(v.clone())
                .map_err(|_| "Choose two or three saved coordinates")?;
            if !(2..=3).contains(&fields.len())
                || fields
                    .iter()
                    .collect::<std::collections::HashSet<_>>()
                    .len()
                    != fields.len()
            {
                return Err("Choose two or three distinct saved coordinates.".into());
            }
            let cols = fields
                .iter()
                .map(|f| super::field(ds, f))
                .collect::<Result<Matrix, _>>()?;
            knn(&cols, k, last)
        }
    };
    let data = match options["match"].as_str() {
        Some("variables") => input,
        Some("dimensions") => z,
        _ => return Err("Compare embedded coordinates or all input variables.".into()),
    };
    let mut graph = crate::weights::Weights {
        numeric: None,
        keys: ds.keys.clone(),
        neighbors: knn(data, k, last),
    };
    let attribute = graph.to_gal("Attribute", "ogc_fid")?;
    for (row, other) in graph.neighbors.iter_mut().zip(target) {
        row.retain(|j| other.binary_search(j).is_ok());
    }
    let card: Vec<_> = graph.neighbors.iter().map(Vec::len).collect();
    let links: usize = card.iter().sum();
    let probs: Vec<_> = (0..=k)
        .map(|v| (v > 0).then(|| choose(k, v) * choose(n - 1 - k, k - v) / choose(n - 1, k)))
        .collect();
    let cpval: Vec<_> = card.iter().map(|&v| probs[v]).collect();
    Ok(
        json!({"k":k,"links":links,"card":card,"cpval":cpval,"density":100.*links as f64/(n*n) as f64,
      "coverage":100.*links as f64/(n*k) as f64,"neighbors":graph.neighbors,
      "attribute":attribute,"intersection":graph.to_gal("Intersection","ogc_fid")?}),
    )
}

pub fn run(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    let n = ds.keys.len();
    let iterations = super::index(options, "iterations", 1000)?;
    let k = super::index(options, "dimensions", 2)?;
    if !(2..=3).contains(&k) || k > x.len() {
        return Err("Select 2 or 3 dimensions, at most the variable count.".into());
    }
    let smacof = match options.get("algorithm") {
        None => false,
        Some(v) if v == "classic" => false,
        Some(v) if v == "smacof" => true,
        _ => return Err("Choose classic metric or SMACOF.".into()),
    };
    let city = match options.get("distance") {
        None => false,
        Some(v) if v == "euclidean" => false,
        Some(v) if v == "manhattan" && smacof => true,
        _ => return Err("Manhattan distance requires SMACOF.".into()),
    };
    let iterate = match options.get("power") {
        None | Some(Value::Bool(false)) => false,
        Some(Value::Bool(true)) if !smacof => true,
        _ => return Err("Power iteration is available for classic metric only.".into()),
    };
    let eps = options
        .get("epsilon")
        .map_or(Some(1e-6), Value::as_f64)
        .ok_or("Invalid convergence criterion.")?;
    if !(1..=10000).contains(&iterations) || !eps.is_finite() || eps <= 0. {
        return Err("Use 1–10000 iterations and positive tolerance.".into());
    }
    if smacof && (n > 512 || super::pairs(n) * iterations as u64 > 200_000_000) {
        return Err(
            "SMACOF supports at most 512 rows and 200 million pair updates. Try classic metric."
                .into(),
        );
    }
    let (input, scales) = pca::metric_input(ds, x, options)?;
    let diagnostic = super::pairs(n) <= 1_000_000;
    let mut before = if diagnostic {
        distances(&input, city)
    } else {
        vec![]
    };
    if city {
        for v in &mut before {
            *v = v.sqrt();
        }
    }
    let mut history = match options.get("inspectFit") {
        Some(Value::Bool(true)) => Some(History::default()),
        None | Some(Value::Bool(false)) => None,
        _ => return Err("Inspect fit must be true or false.".into()),
    };
    let (z, it, converged) = if smacof {
        majorize(
            &before,
            initialize(&before, n, k)?,
            iterations,
            eps,
            history.as_mut(),
        )?
    } else if iterate {
        power(&input, k, iterations, history.as_mut())?
    } else {
        // For observed Euclidean data the SVD scores are the principal
        // coordinates of -J D² J / 2. No n by n allocation is needed.
        let mut scores = pca::metric_scores(input.clone())?;
        scores.truncate(k);
        (scores, 0, true)
    };
    let mut metrics = json!({});
    if diagnostic {
        let mut after = distances(&z, city);
        if !city {
            for v in before.iter_mut().chain(after.iter_mut()) {
                *v = v.sqrt();
            }
        }
        let sum = before.iter().map(|v| v * v).sum::<f64>();
        let loss = before
            .iter()
            .zip(&after)
            .map(|(a, b)| (a - b).powi(2))
            .sum::<f64>();
        if !sum.is_finite() || !loss.is_finite() || sum <= 0. {
            return Err("Invalid MDS distances.".into());
        }
        metrics["stress"] = json!((loss / sum).sqrt());
        metrics["rank"] = json!(crate::tsne::spearman(before, after));
    }
    if smacof || iterate {
        metrics["iterations"] = json!(it);
    }
    let mut result = split_scores(metrics, z[0].clone());
    result["coordinates"] = json!(z[0].iter().zip(&z[1]).collect::<Vec<_>>());
    result["mds"] = json!({"dimensions":k,"scales":scales,"third":z.get(2),"converged":converged,"diagnostic":diagnostic});
    if let Some(h) = history {
        result["mds"]["history"] = diagnostic_history(&input, &z, h, city, smacof)?;
    }
    if options.get("localFit") == Some(&Value::Bool(true)) {
        result["mds"]["localFit"] = local_fit(&z, &input)?;
    }
    if options.get("match").is_some() {
        result["mds"]["intersection"] = overlap(ds, &z, &input, options)?;
    }
    Ok(result)
}
