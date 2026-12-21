//! IV sandwich covariance and the general Anselin–Kelejian test.
use super::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Robust {
    White,
    Hac,
    Ogmm,
}

/// Planar coordinates and fixed bandwidth in the same units.
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Kernel {
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub x: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub y: String,
    #[serde(default)]
    pub bandwidth: f64,
    /// Sparse upper triangle, zero-based. Unit diagonal is implicit.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub gwk: Option<Vec<(usize, usize, f64)>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub function: Option<String>,
}

pub(super) fn inverse_gram(qr: &Qr, p: usize, intercept: f64) -> Matrix {
    let mut inverse = vec![vec![0.; p]; p];
    qr.inverse_columns(|v| {
        v[0] /= intercept;
        for i in 0..p {
            for j in 0..p {
                inverse[i][j] += v[i] * v[j];
            }
        }
    });
    inverse
}

// Each column of the influence matrix is a linear combination of projected
// regressors. This is also the H P / n term used for GMM covariance.
pub(super) fn influence_columns(projected: &Matrix, inverse: &Matrix) -> Matrix {
    inverse.iter().map(|row| linear(projected, row)).collect()
}

pub(super) fn sandwich(
    mut scores: Matrix,
    u: &[f64],
    kernel: Option<(&Dataset, &Kernel)>,
    adjust: bool,
) -> Result<Matrix, String> {
    let n = u.len();
    let p = scores.len();
    for col in &mut scores {
        for (v, e) in col.iter_mut().zip(u) {
            *v *= e;
        }
    }
    let mut weighted = scores.clone();
    if let Some((ds, k)) = kernel {
        if let Some(edges) = &k.gwk {
            if !k.x.is_empty()
                || !k.y.is_empty()
                || k.bandwidth != 0.
                || k.function.is_some()
                || edges.len() > 1_000_000
                || edges.len().saturating_mul(p) > 100_000_000
            {
                return Err("Use only upper-triangle edges for a custom HAC kernel".into());
            }
            let mut seen = std::collections::BTreeSet::new();
            for &(i, j, v) in edges {
                if i >= j
                    || j >= n
                    || !v.is_finite()
                    || !(0.0..=1.).contains(&v)
                    || !seen.insert((i, j))
                {
                    return Err("Invalid or repeated HAC kernel entry".into());
                }
                for (to, from) in weighted.iter_mut().zip(&scores) {
                    to[i] += v * from[j];
                    to[j] += v * from[i];
                }
            }
        } else {
            if k.x == k.y || !k.bandwidth.is_finite() || k.bandwidth <= 0. {
                return Err("Choose two coordinate columns and a positive HAC bandwidth".into());
            }
            let x = request::column(ds, &k.x)?;
            let y = request::column(ds, &k.y)?;
            let kind = k.function.as_deref().unwrap_or("triangular");
            if !matches!(
                kind,
                "triangular" | "uniform" | "quadratic" | "quartic" | "gaussian"
            ) {
                return Err("Invalid HAC kernel".into());
            }
            apply_kernel(&x, &y, k.bandwidth, &scores, &mut weighted, kind)?;
        }
    }
    let scale = if adjust && kernel.is_none() {
        n as f64 / (n - p) as f64
    } else {
        1.
    };
    Ok(scores
        .iter()
        .map(|a| weighted.iter().map(|b| dot(a, b) * scale).collect())
        .collect())
}

// The initial copy accounts for Kii = 1. Sweep in X and keep the
// active strip indexed by Y rank. Repeated coordinates remain distinct.
// Count only pairs inside the bandwidth square against the work limit.
fn apply_kernel(
    x: &[f64],
    y: &[f64],
    bandwidth: f64,
    scores: &Matrix,
    weighted: &mut Matrix,
    function: &str,
) -> Result<(), String> {
    let mut by_x: Vec<_> = (0..x.len()).collect();
    let mut by_y = by_x.clone();
    by_x.sort_unstable_by(|&i, &j| x[i].total_cmp(&x[j]).then(i.cmp(&j)));
    by_y.sort_unstable_by(|&i, &j| y[i].total_cmp(&y[j]).then(i.cmp(&j)));
    let mut rank = vec![0; x.len()];
    for (r, &i) in by_y.iter().enumerate() {
        rank[i] = r;
    }
    let mut active = std::collections::BTreeSet::<usize>::new();
    let mut left = 0;
    let mut budget = 100_000_000usize;
    for &i in &by_x {
        while x[i] - x[by_x[left]] >= bandwidth {
            active.remove(&rank[by_x[left]]);
            left += 1;
        }
        let low = by_y.partition_point(|&j| y[i] - y[j] >= bandwidth);
        let high = by_y.partition_point(|&j| y[j] - y[i] < bandwidth);
        for &r in active.range(low..high) {
            budget = budget
                .checked_sub(scores.len())
                .ok_or("HAC kernel exceeds work limit. Reduce bandwidth or sample size")?;
            let j = by_y[r];
            let d = (x[i] - x[j]).hypot(y[i] - y[j]) / bandwidth;
            if d < 1. {
                let weight = match function {
                    "uniform" => 0.5,
                    "quadratic" => 0.75 * (1. - d * d),
                    "quartic" => 15. / 16. * (1. - d * d).powi(2),
                    "gaussian" => (-0.5 * d * d).exp() / TAU.sqrt(),
                    _ => 1. - d,
                };
                for (dest, src) in weighted.iter_mut().zip(scores) {
                    dest[i] += weight * src[j];
                    dest[j] += weight * src[i];
                }
            }
        }
        active.insert(rank[i]);
    }
    Ok(())
}

#[test]
fn hac_vertical_grid_prunes_distant_rows() {
    // A scan on X alone visits over 100 million pairs.
    let n = 15_000;
    let x = vec![1.; n];
    let y: Vec<_> = (0..n).rev().map(|i| i as f64).collect();
    let scores = vec![vec![1.; n]];
    let mut out = scores.clone();
    apply_kernel(&x, &y, 2., &scores, &mut out, "triangular").unwrap();
    assert_eq!(out[0].iter().sum::<f64>(), (2 * n - 1) as f64);
    // Coincident points contribute full weight. The cutoff itself is zero.
    let scores = vec![vec![1., 3., 7., 5.]];
    let mut out = scores.clone();
    apply_kernel(
        &[0., 0., 1., -1.],
        &[0.; 4],
        1.,
        &scores,
        &mut out,
        "triangular",
    )
    .unwrap();
    assert_eq!(out[0], vec![4., 4., 7., 5.]);
}

pub(super) fn ak(w: &Weights, z: &Matrix, u: &[f64], inverse: &Matrix) -> Result<Value, String> {
    let n = u.len() as f64;
    let sse = dot(u, u);
    let mi = dot(u, &w.lag_vector(u)) / sse;
    let wt_u = w.transpose_lag(u);
    let c: Vec<_> = z.iter().map(|v| dot(v, &wt_u)).collect();
    let a = dot(&c, &linear(inverse, &c));
    let trace = if w.numeric.is_some() {
        super::advanced::diagnostics::trace(w, None)
    } else {
        let mut trace = 0.;
        for (i, row) in w.neighbors.iter().enumerate() {
            let wi = 1. / row.len() as f64;
            trace += wi;
            for &j in row {
                let rev = &w.neighbors[j];
                if rev.binary_search(&i).is_ok() {
                    trace += wi / rev.len() as f64;
                }
            }
        }
        trace
    };
    let stat = (n * mi).powi(2) / (trace + 4. * n * a / sse);
    if !stat.is_finite() || stat < 0. {
        return Err("Invalid AK statistic".into());
    }
    Ok(test("ak", "Anselin–Kelejian", 1, stat))
}

/// Second-step IV using the residual-weighted instrument covariance.
/// QR of diag(u)H gives R'R = H'diag(u²)H. Solve R'v = H'z for
/// each column before the small least-squares fit. The n or n-k divisors
/// in spreg._optimal_weight cancel in both beta and its covariance.
pub(super) fn optimal(
    h: &Matrix,
    z: &Matrix,
    y: &[f64],
    initial: &[f64],
) -> Result<advanced::LeastSquares, String> {
    if h.len() < z.len() || h.len() >= y.len() {
        return Err("Invalid optimal GMM instrument count".into());
    }
    let u = minus(y, 1., &linear(z, initial));
    let basis = gmm::joint::orthonormal(h)?;
    let mut qr: Matrix = basis
        .iter()
        .map(|c| c.iter().zip(&u).map(|(a, b)| a * b).collect())
        .collect();
    qr.push(vec![0.; y.len()]);
    crate::ols::factor(&mut qr).map_err(|_| "Singular optimal GMM moment covariance")?;
    let whiten = |x: &[f64]| {
        // Zero padding also permits an exactly identified system.
        let mut v = vec![0.; h.len() + 1];
        for (i, c) in basis.iter().enumerate() {
            v[i] = (dot(c, x) - dot(&qr[i][..i], &v[..i])) / qr[i][i];
        }
        v
    };
    advanced::least_squares(&z.iter().map(|c| whiten(c)).collect::<Matrix>(), &whiten(y))
}
