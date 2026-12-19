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
pub(super) fn jacobi(a: &mut Matrix, eigen: bool) -> Result<Matrix, String> {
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
}

pub(super) fn prepare(
    ds: &Dataset,
    x: &[String],
    options: &Value,
) -> Result<(Matrix, Vec<f64>), String> {
    let n = ds.keys.len();
    let p = x.len();
    if !(2..=32).contains(&p) || p > n || x.iter().collect::<HashSet<_>>().len() != p {
        return Err("Select 2–32 distinct variables, at most the number of rows.".into());
    }
    let standard = match options.get("transform") {
        None => true,
        Some(v) if v == "z" => true,
        Some(v) if v == "center" => false,
        _ => return Err("Choose Standardize (Z) or Demean.".into()),
    };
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
        for v in &mut col {
            *v -= mean;
        }
        let var = dot(&col, &col) / df;
        if !var.is_finite() || var <= 0. {
            return Err(format!("Check variation and range for {name}."));
        }
        if standard {
            let sd = var.sqrt();
            for v in &mut col {
                *v /= sd;
            }
        }
        variances.push(if standard { 1. } else { var });
        data.push(col);
    }
    Ok((data, variances))
}

pub(crate) fn fit(ds: &Dataset, x: &[String], options: &Value) -> Result<Fit, String> {
    let n = ds.keys.len();
    let df = (n - 1) as f64;
    let p = x.len();
    let (mut data, variances) = prepare(ds, x, options)?;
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
    let mut result = Fit {
        scores: vec![],
        loadings: vec![],
        variances,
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
    let reversed = match (options.get("reverseComponent"), options.get("reverseComponents")) {
        (Some(_), Some(_)) => return Err("Choose one component reversal setting.".into()),
        (Some(choice), None) => std::slice::from_ref(choice),
        (None, Some(choices)) => choices.as_array().map(Vec::as_slice)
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
    let squared: Matrix = f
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
    let coords: Vec<_> = f.scores[0].iter().zip(&f.scores[1]).collect();
    let mut result = super::split_scores(
        json!({"特征值":f.eigenvalues,"第一主成分占比":shares[0]}),
        f.scores[0].clone(),
    );
    result["coordinates"] = json!(coords);
    result["pca"] = json!({"eigenvalues":f.eigenvalues,"loadings":f.loadings,"squared":squared,
       "solver":f.solver, "proportion":shares, "cumulative":cumulative,
       // GeoDa Algorithms/pca.cpp reports the last PC *below* 95%.
       // Also expose the count that reaches 95% so the UI can distinguish them.
       "recommended":cumulative.iter().take_while(|v| **v<0.95-1e-13).count().max(1),
       "reaches95":cumulative.iter().position(|v| *v>=0.95-1e-13).map(|i|i+1).unwrap_or(x.len()),
       "kaiser":f.eigenvalues.iter().filter(|v| **v>1.+1e-12).count(),
       "remaining": &f.scores[2..]});
    Ok(result)
}
