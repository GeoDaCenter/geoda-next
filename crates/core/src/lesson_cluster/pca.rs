//! PCA for complete numeric columns. Native and Wasm use the same rotations.
//! Vectors in these matrices are columns, stored in immutable source order.
use crate::dataset::Dataset;
use serde_json::{json, Value};
use std::collections::HashSet;

type Matrix = Vec<Vec<f64>>;
fn dot(x: &[f64], y: &[f64]) -> f64 {
    x.iter().zip(y).map(|(a, b)| a * b).sum()
}

fn rotate(x: &mut f64, y: &mut f64, c: f64, s: f64) {
    (*x, *y) = (c * *x - s * *y, s * *x + c * *y);
}

fn rotate_cols(a: &mut Matrix, i: usize, j: usize, c: f64, s: f64) {
    let (l, r) = a.split_at_mut(j);
    for (x, y) in l[i].iter_mut().zip(&mut r[0]) {
        rotate(x, y, c, s)
    }
}

// SVD rotates the data directly, avoiding the condition number penalty
// of X'X. Eigen diagonalizes the symmetric covariance matrix by similarity.
pub(crate) fn jacobi(a: &mut Matrix, eigen: bool) -> Result<Matrix, String> {
    let p = a.len();
    let mut basis = vec![vec![0.; p]; p];
    for (i, col) in basis.iter_mut().enumerate() {
        col[i] = 1.;
    }
    for _ in 0..64 {
        let mut done = true;
        for i in 0..p {
            for j in i + 1..p {
                let (x, y) = (&a[i], &a[j]);
                let (aa, bb, ab) = if eigen {
                    (x[i], y[j], x[j])
                } else {
                    (dot(x, x), dot(y, y), dot(x, y))
                };
                if !aa.is_finite() || !bb.is_finite() || !ab.is_finite() {
                    return Err("Non-finite PCA matrix. Check the input scale.".into());
                }
                if ab.abs() <= 1e-14 * (aa.abs() + bb.abs()) {
                    continue;
                }
                let tau = (bb - aa) / (2. * ab);
                let t = tau.signum() / (tau.abs() + (1. + tau * tau).sqrt());
                let c = 1. / (1. + t * t).sqrt();
                let s = c * t;
                rotate_cols(&mut basis, i, j, c, s);
                rotate_cols(a, i, j, c, s);
                if eigen {
                    for col in a.iter_mut() {
                        let (l, r) = col.split_at_mut(j);
                        rotate(&mut l[i], &mut r[0], c, s);
                    }
                    a[i][j] = 0.;
                    a[j][i] = 0.;
                }
                done = false;
            }
        }
        if done {
            return Ok(basis);
        }
    }
    Err("PCA did not converge. Check the input scale.".into())
}

pub(crate) struct Fit {
    pub scores: Matrix,
    loadings: Matrix,
    variances: Vec<f64>,
    eigenvalues: Vec<f64>,
    solver: String,
    offsets: Vec<f64>,
    scales: Vec<f64>,
    divisor: f64,
}

// MDS uses distances. Remove translation before the power iteration or SVD
// even when the requested transform (e.g. Raw) does not center its input.
pub(super) fn metric_input(
    ds: &Dataset,
    x: &[String],
    options: &Value,
) -> Result<(Matrix, Vec<f64>), String> {
    let mut input = prepare_columns(ds, x, options, false)?;
    if matches!(
        options["transform"].as_str(),
        Some("raw" | "range" | "adjust")
    ) {
        for col in &mut input.data {
            let mean = col[0] + col.iter().map(|v| v - col[0]).sum::<f64>() / col.len() as f64;
            for v in col {
                *v -= mean;
            }
        }
    }
    Ok((input.data, input.scales))
}

struct Input {
    data: Matrix,
    variances: Vec<f64>,
    offsets: Vec<f64>,
    scales: Vec<f64>,
    divisor: f64,
}

fn prepare_columns(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    for_pca: bool,
) -> Result<Input, String> {
    let n = ds.keys.len();
    let p = x.len();
    if !(2..=32).contains(&p) || p > n || x.iter().collect::<HashSet<_>>().len() != p {
        return Err("Select 2–32 distinct variables, at most the number of rows.".into());
    }
    let transform = match options.get("transform") {
        None => "z",
        Some(v) => v.as_str().unwrap_or(""),
    };
    if !matches!(
        transform,
        "z" | "center" | "raw" | "mad" | "range" | "adjust"
    ) {
        return Err("Choose a valid data transformation.".into());
    }
    // Classic Eigen normalizes X'X by the column RMS before diagonalization.
    // It also projects the RMS-scaled columns, including after Z scoring.
    let rms = for_pca && options["solver"] == "Eigen";
    let divisor = if rms { n } else { n - 1 } as f64;
    let mut offsets = Vec::with_capacity(p);
    let mut scales = Vec::with_capacity(p);
    let names = ds.numeric_names();
    let mut data = vec![];
    let mut variances = vec![];
    let df = (n - 1) as f64;
    for name in x {
        if !names.contains(name) {
            return Err(format!("Unknown numeric variable {name}"));
        }
        let mut col = super::field(ds, name)?;
        let mean = col[0] + col.iter().map(|v| v - col[0]).sum::<f64>() / n as f64;
        let var = col.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / df;
        if !var.is_finite() || var <= 0. {
            return Err(format!("Check variation and range for {name}."));
        }
        let (offset, mut scale) = match transform {
            "z" => (mean, var.sqrt()),
            "raw" => (0., 1.),
            "mad" => (
                mean,
                col.iter().map(|v| (v - mean).abs()).sum::<f64>() / n as f64,
            ),
            "adjust" | "range" => {
                let lo = col.iter().copied().fold(f64::INFINITY, f64::min);
                let hi = col.iter().copied().fold(f64::NEG_INFINITY, f64::max);
                (if transform == "range" { lo } else { 0. }, hi - lo)
            }
            _ => (mean, 1.),
        };
        for v in &mut col {
            *v = (*v - offset) / scale;
        }
        if rms {
            let norm = (dot(&col, &col) / divisor).sqrt();
            scale *= norm;
            for v in &mut col {
                *v /= norm;
            }
        }
        if !scale.is_finite() || scale <= 0. {
            return Err(format!("Check scale for {name}."));
        }
        offsets.push(offset);
        scales.push(scale);
        variances.push(if transform == "z" || rms {
            1.
        } else {
            dot(&col, &col) / divisor
        });
        data.push(col);
    }
    Ok(Input {
        data,
        variances,
        offsets,
        scales,
        divisor,
    })
}

pub(super) fn metric_scores(mut data: Matrix) -> Result<Matrix, String> {
    let basis = jacobi(&mut data, false)?;
    let df = (data[0].len() - 1) as f64;
    let pairs = ordered_scores(basis, data, df);
    if pairs.iter().any(|(v, _, _)| !v.is_finite()) {
        return Err("Non-finite eigenvalue".into());
    }
    Ok(pairs.into_iter().map(|(_, _, scores)| scores).collect())
}

fn ordered_scores(basis: Matrix, data: Matrix, df: f64) -> Vec<(f64, Vec<f64>, Vec<f64>)> {
    let mut pairs: Vec<_> = basis
        .into_iter()
        .zip(data)
        .map(|(mut v, mut score)| {
            // The sign of a component is arbitrary. Choose the first significant
            // coefficient positive for consistent desktop/Web signs.
            if v.iter().find(|x| x.abs() > 1e-12).is_some_and(|x| *x < 0.) {
                for x in v.iter_mut().chain(&mut score) {
                    *x = -*x;
                }
            }
            (dot(&score, &score) / df, v, score)
        })
        .collect();
    pairs.sort_by(|a, b| b.0.total_cmp(&a.0));
    pairs
}

pub(crate) fn fit(ds: &Dataset, x: &[String], options: &Value) -> Result<Fit, String> {
    let n = ds.keys.len();
    let p = x.len();
    let Input {
        mut data,
        variances,
        offsets,
        scales,
        divisor: df,
    } = prepare_columns(ds, x, options, true)?;
    let eigen = match options.get("solver") {
        None => false,
        Some(v) if v == "SVD" => false,
        Some(v) if v == "Eigen" => true,
        _ => return Err("Choose SVD or Eigen.".into()),
    };
    let basis = if eigen {
        let mut cov: Matrix = data
            .iter()
            .map(|x| data.iter().map(|y| dot(x, y) / df).collect())
            .collect();
        let basis = jacobi(&mut cov, true)?;
        let mut scores = vec![vec![0.; n]; p];
        for (score, weights) in scores.iter_mut().zip(&basis) {
            for (col, weight) in data.iter().zip(weights) {
                for (v, entry) in score.iter_mut().zip(col) {
                    *v += entry * weight;
                }
            }
        }
        data = scores;
        basis
    } else {
        jacobi(&mut data, false)?
    };
    let pairs = ordered_scores(basis, data, df);
    let mut result = Fit {
        scores: vec![],
        loadings: vec![],
        variances,
        offsets,
        scales,
        divisor: df,
        eigenvalues: vec![],
        solver: if eigen { "Eigen".into() } else { "SVD".into() },
    };
    for (var, v, score) in pairs {
        if !var.is_finite() {
            return Err("Non-finite eigenvalue".into());
        }
        result.eigenvalues.push(var);
        result.scores.push(score);
        result.loadings.push(v);
    }
    // Saving a mirrored plot is opt-in. Orient scores and loadings together,
    // leaving the covariance, variance explained and squared loadings intact.
    let reversed = match (
        options.get("reverseComponent"),
        options.get("reverseComponents"),
    ) {
        (Some(_), Some(_)) => return Err("Choose one component reversal setting.".into()),
        (Some(choice), None) => std::slice::from_ref(choice),
        (None, Some(choices)) => choices
            .as_array()
            .map(Vec::as_slice)
            .filter(|v| !v.is_empty() && v.len() <= x.len())
            .ok_or("Choose a nonempty list of principal components to reverse.")?,
        _ => &[],
    };
    let mut seen = HashSet::new();
    for choice in reversed {
        let index = choice
            .as_u64()
            .filter(|n| (1..=x.len() as u64).contains(n))
            .ok_or("Choose a valid principal component to reverse.")? as usize
            - 1;
        if !seen.insert(index) {
            return Err("Choose distinct principal components to reverse.".into());
        }
        for entry in result.scores[index]
            .iter_mut()
            .chain(&mut result.loadings[index])
        {
            *entry = -*entry;
        }
    }
    Ok(result)
}

pub fn run(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    let f = fit(ds, x, options)?;
    let total = f.eigenvalues.iter().sum::<f64>();
    if !total.is_finite() || total <= 0. {
        return Err("Invalid total variance.".into());
    }
    let shares: Vec<_> = f.eigenvalues.iter().map(|v| v / total).collect();
    let mut sum = 0.;
    let cumulative: Vec<_> = shares
        .iter()
        .map(|v| {
            sum += v;
            sum
        })
        .collect();
    let mut squared: Matrix = f
        .loadings
        .iter()
        .zip(&f.eigenvalues)
        .map(|(v, ev)| {
            v.iter()
                .zip(&f.variances)
                .map(|(weight, var)| weight * weight * (ev / var))
                .collect()
        })
        .collect();
    // With uncentered inputs, normalized dot products are not Pearson correlations.
    if matches!(
        options["transform"].as_str(),
        Some("raw" | "range" | "adjust")
    ) {
        let center = |v: &mut [f64]| {
            let mean = v.iter().sum::<f64>() / v.len() as f64;
            v.iter_mut().for_each(|x| *x -= mean);
        };
        let scores: Matrix = f
            .scores
            .iter()
            .map(|v| {
                let mut s = v.clone();
                center(&mut s);
                s
            })
            .collect();
        let norms: Vec<_> = scores.iter().map(|s| dot(s, s).sqrt()).collect();
        for (i, name) in x.iter().enumerate() {
            let mut col = super::field(ds, name)?;
            center(&mut col);
            let length = dot(&col, &col).sqrt();
            for (k, s) in scores.iter().enumerate() {
                squared[k][i] = if norms[k] == 0. {
                    0.
                } else {
                    (dot(s, &col) / length / norms[k]).powi(2).min(1.)
                };
            }
        }
    }
    let coords: Vec<_> = f.scores[0].iter().zip(&f.scores[1]).collect();
    let mut result = super::split_scores(
        json!({"特征值":f.eigenvalues,"第一主成分占比":shares[0]}),
        f.scores[0].clone(),
    );
    result["coordinates"] = json!(coords);
    result["pca"] = json!({"eigenvalues":f.eigenvalues,"loadings":f.loadings,"squared":squared,
       "offsets": f.offsets, "scales": f.scales, "divisor": f.divisor,
       "solver":f.solver, "proportion":shares, "cumulative":cumulative,
       // GeoDa Algorithms/pca.cpp reports the last PC *below* 95%.
       // Also expose the count that reaches 95% so the UI can distinguish them.
       "recommended":cumulative.iter().take_while(|v| **v<0.95-1e-13).count().max(1),
       "reaches95":cumulative.iter().position(|v| *v>=0.95-1e-13).map(|i|i+1).unwrap_or(x.len()),
       // Classic includes unit standard deviations. Allow roundoff at one.
       "kaiser":f.eigenvalues.iter().filter(|v| **v>=1.-1e-12).count(),
       "remaining": &f.scores[2..]});
    Ok(result)
}
