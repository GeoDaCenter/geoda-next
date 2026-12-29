//! Univariate regressions in source row order. Spatial ML profiles a Gaussian
//! likelihood on the stable interval (-1,1) of a row-standardized graph.
//! Estimation uses deterministic QR and profile scores on both hosts.
pub mod csr;
use csr::SparseRows;
mod advanced;
mod report;
mod tests_api;
pub use tests_api::{
    ak_test, individual_multipliers, likelihood_ratio, ols_diagnostics, post_estimation,
    spatial_multipliers, wald_test,
};
mod extensions;
mod gmm;
mod inference;
pub use inference::{Kernel, Robust};
mod request;
pub use extensions::{estimate_iv, estimate_slx, IvEstimates, IvMethod, IvOptions, SlxOptions};
mod general_ml;
mod lu;
mod ml_options;
use ml_options::{Controls, Method};
pub(crate) mod simulation;
mod sparse;
mod streams;
use crate::{
    dataset::Dataset,
    ols::{center_scale, norm, Qr},
    weights::Weights,
};
pub use request::{Model, Request};
use serde_json::{json, Value};
use std::f64::consts::TAU;
type Matrix = Vec<Vec<f64>>;
fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(a, b)| a * b).sum()
}
fn minus(a: &[f64], r: f64, b: &[f64]) -> Vec<f64> {
    a.iter().zip(b).map(|(a, b)| a - r * b).collect()
}
fn linear(x: &[Vec<f64>], beta: &[f64]) -> Vec<f64> {
    let mut y = vec![0.; x[0].len()];
    for (col, &b) in x.iter().zip(beta) {
        for (v, x) in y.iter_mut().zip(col) {
            *v += x * b
        }
    }
    y
}
// Right tails. Positive gamma arguments only. Move away from zero before
// evaluating the Stirling expansion. Use a continued fraction for small tails
// to avoid subtracting nearly equal probabilities.
fn log_gamma(mut a: f64) -> f64 {
    let mut shift = 0.;
    while a < 12. {
        shift -= a.ln();
        a += 1.;
    }
    let b = 1. / (a * a);
    shift + (a - 0.5) * a.ln() - a
        + TAU.ln() / 2.
        + (1. / 12. + b * (-1. / 360. + b * (1. / 1260. + b * (-1. / 1680. + b / 1188.)))) / a
}
fn nz(v: f64) -> f64 {
    if v.abs() < 1e-250 {
        1e-250_f64.copysign(v)
    } else {
        v
    }
}
fn chi(stat: f64, df: usize) -> f64 {
    if stat <= 0. {
        return 1.;
    }
    if stat.is_infinite() {
        return 0.;
    }
    let a = df as f64 / 2.;
    let x = stat / 2.;
    let f = (a * x.ln() - x - log_gamma(a)).exp();
    if x < a + 1. {
        let mut term = 1. / a;
        let mut sum = term;
        for k in 1..=512 {
            term *= x / (a + k as f64);
            sum += term;
            if term < sum * 1e-15 {
                break;
            }
        }
        (1. - f * sum).clamp(0., 1.)
    } else {
        let mut b = x + 1. - a;
        let mut c = 1e250;
        let mut d = 1. / b;
        let mut v = d;
        for i in 1..=512 {
            let j = i as f64;
            let t = j * (a - j);
            b += 2.;
            d = 1. / nz(b + t * d);
            c = nz(b + t / c);
            v *= c * d;
            if (c * d - 1.).abs() < 1e-15 {
                break;
            }
        }
        (v * f).clamp(0., 1.)
    }
}
pub(crate) fn ibeta(a: f64, b: f64, x: f64) -> f64 {
    if x <= 0. {
        return 0.;
    }
    if x >= 1. {
        return 1.;
    }
    if x > (a + 1.) / (a + b + 2.) {
        return 1. - ibeta_fraction(b, a, 1. - x);
    }
    ibeta_fraction(a, b, x)
}
fn ibeta_fraction(a: f64, b: f64, x: f64) -> f64 {
    let mut c = 1.;
    let mut d = 1. / nz(1. - (a + b) * x / (a + 1.));
    let mut s = d;
    for i in 1..=512 {
        let m = i as f64;
        let k = a + 2. * m;
        let mut change = 1.;
        for term in [
            m * (b - m) * x / ((k - 1.) * k),
            -(a + m) * (a + b + m) * x / (k * (k + 1.)),
        ] {
            d = 1. / nz(1. + term * d);
            c = nz(1. + term / c);
            change *= c * d;
        }
        s *= change;
        if (change - 1.).abs() < 1e-15 {
            break;
        }
    }
    ((a * x.ln() + b * (-x).ln_1p() + log_gamma(a + b) - log_gamma(a) - log_gamma(b)).exp() * s / a)
        .clamp(0., 1.)
}

struct Fit {
    beta: Vec<f64>, // includes the constant
    residual: Vec<f64>,
    sse: f64,
    // Diagonal of (X'X)^-1 and a basis spanning X, requested for diagnostics.
    diag: Vec<f64>,
    basis: Matrix,
}
// The n-by-p orthonormal basis is only needed for spatial OLS diagnostics.
#[derive(PartialEq)]
enum Details {
    FitOnly,
    Variances,
    SpatialOls,
}
fn coefficients(x: &[Vec<f64>], y: &[f64]) -> Result<(Qr, Vec<f64>, f64), String> {
    let n = y.len();
    let k = x.len();
    debug_assert!(n >= k && x[0][0] != 0. && x[0].iter().all(|v| *v == x[0][0]));
    let mean = y[0] + y.iter().map(|v| v - y[0]).sum::<f64>() / n as f64;
    let (qr, mut beta, sse) = Qr::fit(
        x[1..]
            .iter()
            .map(|col| center_scale(col.clone(), "a predictor")),
        y.iter().map(|a| a - mean).collect(),
        |r| dot(r, r),
    )?;
    beta[0] = (beta[0] + mean) / x[0][0];
    Ok((qr, beta, sse))
}

// QR fit. The first column is constant, including after spatial filtering.
// Coefficients and standard errors are in the units of the supplied columns.
fn qr(x: &[Vec<f64>], y: &[f64], details: Details) -> Result<Fit, String> {
    let (qr, beta, sse) = coefficients(x, y)?;
    let k = x.len();
    let residual = minus(y, 1., &linear(x, &beta));
    if !sse.is_finite() || !residual.iter().all(|v| v.is_finite()) {
        return Err("Regression outside supported numeric range".into());
    }
    let mut diag = vec![0.; k];
    let mut basis = vec![];
    if details != Details::FitOnly {
        qr.inverse_columns(|unit| {
            unit[0] /= x[0][0];
            for (d, b) in diag.iter_mut().zip(unit.iter()) {
                *d += b * b;
            }
            if details == Details::SpatialOls {
                basis.push(linear(x, unit));
            }
        });
    }
    Ok(Fit {
        beta,
        residual,
        sse,
        diag,
        basis,
    })
}

// Similarity transform S = D^(1/2) W D^(-1/2). A single Householder
// tridiagonalization makes each subsequent log determinant and its derivative
// O(n). The transform preserves the determinant for every candidate r.
struct Spectrum {
    diagonal: Vec<f64>,
    off_sq: Vec<f64>,
}
impl Spectrum {
    fn new(mut a: Matrix) -> Self {
        let n = a.len();
        let mut off_sq = Vec::with_capacity(n);
        for k in 0..n - 1 {
            let i = k + 1;
            let mut v = a[k][i..].to_vec();
            let len = norm(&v);
            off_sq.push(len * len);
            if len == 0. {
                continue;
            }
            v[0] += len.copysign(v[0]);
            let l = norm(&v);
            for t in &mut v {
                *t /= l;
            }
            let mut t: Vec<_> = a[i..].iter().map(|row| 2. * dot(&row[i..], &v)).collect();
            let alpha = dot(&v, &t);
            for (b, c) in t.iter_mut().zip(&v) {
                *b -= alpha * c;
            }
            for j in 0..v.len() {
                for m in 0..=j {
                    a[i + j][i + m] -= v[j] * t[m] + v[m] * t[j];
                    a[i + m][i + j] = a[i + j][i + m];
                }
            }
        }
        Self {
            diagonal: (0..n).map(|j| a[j][j]).collect(),
            off_sq,
        }
    }
    fn logdet(&self, r: f64) -> (f64, f64) {
        let mut d = 1. - r * self.diagonal[0];
        let mut derivative = -self.diagonal[0];
        let mut logdet = d.ln();
        let mut score = derivative / d;
        for (&a, &b) in self.diagonal[1..].iter().zip(&self.off_sq) {
            derivative = -a - r * b / d * (2. - r * derivative / d);
            d = 1. - r * a - r * r * b / d;
            logdet += d.ln();
            score += derivative / d;
        }
        (logdet, score)
    }
}
fn symmetric(w: &Weights) -> Matrix {
    let mut s = vec![vec![0.; w.keys.len()]; w.keys.len()];
    for (i, row) in w.neighbors.iter().enumerate() {
        for &j in row {
            s[i][j] = if w.numeric.is_some() {
                (w.weight(i, j) * w.weight(j, i)).sqrt()
            } else {
                1. / ((row.len() * w.neighbors[j].len()) as f64).sqrt()
            };
        }
    }
    s
}
// H = (I - rW)^-1 W. Use a Cholesky solve on the similar symmetric
// matrix. RHS is D^(1/2)W, one column per solve.
fn influence(w: &Weights, r: f64) -> Result<Matrix, String> {
    let n = w.keys.len();
    if w.numeric.is_some() {
        let plan = lu::Plan::new(w)?;
        let factor = plan.spatial(r)?;
        let mut h = vec![vec![0.; n]; n];
        for j in 0..n {
            let b: Vec<_> = (0..n).map(|i| w.weight(i, j)).collect();
            for (row, v) in h.iter_mut().zip(factor.solve(&b, false)) {
                row[j] = v
            }
        }
        return Ok(h);
    }
    let mut l = symmetric(w);
    let mut h = vec![vec![0.; n]; n];
    for i in 0..n {
        for j in 0..=i {
            let val = if i == j { 1. } else { -r * l[i][j] } - dot(&l[i][..j], &l[j][..j]);
            if i == j && val <= 0. {
                return Err("Invalid spatial filter".into());
            }
            l[i][j] = if i == j { val.sqrt() } else { val / l[j][j] };
        }
        for &j in &w.neighbors[i] {
            h[i][j] = 1. / (w.neighbors[i].len() as f64).sqrt();
        }
    }
    for i in 0..n {
        let (prior, rest) = h.split_at_mut(i);
        for (row, &s) in prior.iter().zip(&l[i]) {
            for (v, t) in rest[0].iter_mut().zip(row) {
                *v -= s * t;
            }
        }
        for v in &mut rest[0] {
            *v /= l[i][i];
        }
    }
    for i in (0..n).rev() {
        let (head, tail) = h.split_at_mut(i + 1);
        for (row, col) in tail.iter().zip(&l[i + 1..]) {
            for (v, t) in head[i].iter_mut().zip(row) {
                *v -= col[i] * t;
            }
        }
        for v in &mut head[i] {
            *v /= l[i][i];
        }
    }
    for (row, ids) in h.iter_mut().zip(&w.neighbors) {
        let d = (ids.len() as f64).sqrt();
        for v in row {
            *v /= d;
        }
    }
    Ok(h)
}

fn likelihood(n: usize, sse: f64) -> f64 {
    let n = n as f64;
    -0.5 * n * ((TAU * sse / n).ln() + 1.)
}
struct Spatial {
    fit: Fit,
    fitted: Vec<f64>,
    loglik: f64,
    se: Vec<f64>,
    solver: Value,
}
fn spatial(x: &[Vec<f64>], y: &[f64], w: &Weights, sar: bool) -> Result<Spatial, String> {
    spatial_blocks(x, y, w, sar, None)
}

// The time-invariant panel filter is a permutation of I_T ⊗ W. Factor
// only one unit graph. The regression design and residuals stay in input order.
struct PanelBlocks {
    units: Weights,
    periods: Vec<Vec<usize>>,
}

fn spatial_blocks(
    x: &[Vec<f64>],
    y: &[f64],
    w: &Weights,
    sar: bool,
    blocks: Option<&PanelBlocks>,
) -> Result<Spatial, String> {
    spatial_design(x, y, w, sar, blocks, None)
}
fn spatial_design(
    x: &[Vec<f64>],
    y: &[f64],
    w: &Weights,
    sar: bool,
    blocks: Option<&PanelBlocks>,
    custom_wx: Option<Matrix>,
) -> Result<Spatial, String> {
    spatial_solver(x, y, w, sar, blocks, custom_wx, Controls::default())
}
fn spatial_solver(
    x: &[Vec<f64>],
    y: &[f64],
    w: &Weights,
    sar: bool,
    blocks: Option<&PanelBlocks>,
    custom_wx: Option<Matrix>,
    control: Controls,
) -> Result<Spatial, String> {
    let n = y.len();
    let unit_graph = blocks.map_or(w, |b| &b.units);
    let repeats = blocks.map_or(1., |b| b.periods.len() as f64);
    if matches!(control.method, Method::Full | Method::Ord) && unit_graph.keys.len() > 512 {
        return Err(
            "Dense FULL and ORD are limited to 512 rows. Select LU for larger samples".into(),
        );
    }
    let general = general_ml::required(unit_graph);
    if general && (blocks.is_some() || unit_graph.keys.len() > 512) {
        return Err("Directed or unstandardized ML requires at most 512 observations".into());
    }
    let exact = !general && control.method == Method::Lu
        || ((blocks.is_some() || w.numeric.is_some()) && unit_graph.keys.len() > 512);
    let plan = exact.then(|| lu::Plan::new(unit_graph)).transpose()?;
    // spreg ORD uses binary degrees even for nonuniform links. eigvalsh
    // reads the lower triangle, but information uses the full similar matrix.
    let ord_numeric = control.method == Method::Ord && !general && unit_graph.numeric.is_some();
    let dense = (!general && !exact && unit_graph.keys.len() <= 512).then(|| {
        let mut a = symmetric(unit_graph);
        if ord_numeric {
            for (i, row) in unit_graph.neighbors.iter().enumerate() {
                for &j in row.iter().filter(|&&j| j < i) {
                    let v = unit_graph.weight(i, j)
                        * (row.len() as f64 / unit_graph.neighbors[j].len() as f64).sqrt();
                    a[i][j] = v;
                    a[j][i] = v;
                }
            }
        }
        Spectrum::new(a)
    });
    let eigen = if control.method == Method::Ord && !general {
        Some(dense.as_ref().unwrap().eigenvalues())
    } else {
        None
    };
    let wy = w.lag_vector(y);
    let wx: Matrix = custom_wx.unwrap_or_else(|| x.iter().map(|c| w.lag_vector(c)).collect());
    let filter = |r: f64| -> Matrix {
        if sar {
            x.to_vec()
        } else {
            x.iter().zip(&wx).map(|(a, b)| minus(a, r, b)).collect()
        }
    };
    let sparse = (!general && dense.is_none()).then(|| {
        (
            (!exact).then(|| sparse::Sparse::new(w)),
            sparse::Profile::new(x, &wx, y, &wy, sar),
        )
    });
    let evaluate = |s: &Option<sparse::Sparse>, r: f64| -> Result<(f64, f64), String> {
        if let Some(spec) = s {
            return Ok(spec.logdet(r));
        }
        let (det, score) = plan.as_ref().unwrap().logdet(r)?;
        Ok((det * repeats, score * repeats))
    };
    let profile = |r: f64| -> Result<(f64, f64), String> {
        let (sse, num, (det, trace)) = if let Some((spectrum, projected)) = &sparse {
            let (sse, num) = projected.sse_score(r)?;
            (sse, num, evaluate(spectrum, r)?)
        } else {
            let fy = minus(y, r, &wy);
            let f = if general {
                general_ml::fit(&filter(r), &fy)?
            } else {
                qr(&filter(r), &fy, Details::FitOnly)?
            };
            let wr = if sar {
                wy.clone()
            } else {
                minus(&wy, 1., &linear(&wx, &f.beta))
            };
            (f.sse, dot(&wr, &f.residual), {
                let (det, score) = if general {
                    (general_ml::logdet(w, r)?, 0.)
                } else if let Some(e) = &eigen {
                    e.iter().fold((0., 0.), |(a, b), v| {
                        (a + (-r * v).ln_1p(), b - v / (1. - r * v))
                    })
                } else {
                    dense.as_ref().unwrap().logdet(r)
                };
                (det * repeats, score * repeats)
            })
        };
        let score = trace + num * n as f64 / sse;
        let ll = likelihood(n, sse) + det;
        if !score.is_finite() || !ll.is_finite() {
            return Err("Singular spatial profile".into());
        }
        Ok((ll, score))
    };
    // Profile likelihood for the error model can have multiple stationary
    // points. Compare bracketed maxima with both ends of the search interval.
    let (r, loglik) =
        if let Some(eps) = control.epsilon.or((general || ord_numeric).then_some(1e-7)) {
            if blocks.is_some() && sar {
                ml_options::bounded_interval(&profile, eps, -0.99, 0.99)?
            } else {
                ml_options::bounded(&profile, eps)?
            }
        } else {
            let edge = 1. - 1e-7;
            let mut a = -edge;
            let (left, mut sa) = profile(a)?;
            let mut best = (left.max(profile(edge)?.0), None);
            for i in 1..=64 {
                let b = edge * (i as f64 / 32. - 1.);
                let (_, sb) = profile(b)?;
                if sa >= 0. && sb <= 0. {
                    let (mut lo, mut hi) = (a, b);
                    for _ in 0..44 {
                        let mid = (lo + hi) / 2.;
                        if profile(mid)?.1 > 0. {
                            lo = mid;
                        } else {
                            hi = mid;
                        }
                    }
                    let r = (lo + hi) / 2.;
                    let ll = profile(r)?.0;
                    if ll > best.0 {
                        best = (ll, Some(r));
                    }
                }
                a = b;
                sa = sb;
            }
            let (loglik, optimum) = best;
            let r = optimum.ok_or("No interior spatial likelihood maximum in (-1, 1)")?;
            (r, loglik)
        };
    let z = filter(r);
    let mut fit = if general {
        general_ml::fit(&z, &minus(y, r, &wy))?
    } else {
        qr(&z, &minus(y, r, &wy), Details::Variances)?
    };
    if let Some((spectrum, _)) = &sparse {
        // Recheck the optimum with the full design, independently of the
        // compressed QR used during the search. Reject unstable projections.
        let (det, trace) = evaluate(spectrum, r)?;
        let score = if sar {
            dot(&wy, &fit.residual)
        } else {
            dot(&minus(&wy, 1., &linear(&wx, &fit.beta)), &fit.residual)
        };
        let full = likelihood(n, fit.sse) + det;
        let gradient = score / fit.sse + trace / n as f64;
        if !full.is_finite()
            || !gradient.is_finite()
            || control.epsilon.is_none() && gradient.abs() > 1e-7
            || (full - loglik).abs() > 1e-9 * (n as f64 + full.abs())
        {
            return Err("Spatial profile failed the full-sample convergence check".into());
        }
    }
    let xb = linear(x, &fit.beta);
    let v = fit.sse / n as f64;
    // Schur complement of beta and variance in the expected information.
    let (mut info, u, mut solver) = if let Some(p) = plan {
        p.spatial(r)?
            .information(unit_graph, r, sar.then_some(&xb), blocks)?
    } else if let Some((Some(spectrum), _)) = &sparse {
        spectrum.information(w, r, sar.then_some(&xb))?
    } else {
        let h = if general {
            general_ml::influence(w, r)?
        } else {
            influence(unit_graph, r)?
        };
        let trace: f64 = (0..h.len()).map(|i| h[i][i]).sum();
        let mut info = -2. * trace * trace / h.len() as f64;
        for (i, row) in h.iter().enumerate() {
            for (j, a) in row.iter().enumerate() {
                info += if ord_numeric {
                    let ratio =
                        unit_graph.neighbors[i].len() as f64 / unit_graph.neighbors[j].len() as f64;
                    a * (h[j][i] + ratio * a)
                } else if eigen.is_some() {
                    2. * a * h[j][i]
                } else {
                    a * (a + h[j][i])
                };
            }
        }
        info *= repeats;
        let u = if !sar {
            Vec::new()
        } else if let Some(blocks) = blocks {
            let mut u = vec![0.; n];
            for rows in &blocks.periods {
                let values: Vec<_> = rows.iter().map(|&i| xb[i]).collect();
                for (&i, row) in rows.iter().zip(&h) {
                    u[i] = dot(row, &values);
                }
            }
            u
        } else {
            h.iter().map(|row| dot(row, &xb)).collect()
        };
        (
            info,
            u,
            json!({"method":"Householder + Cholesky","approximate":false}),
        )
    };
    if general || matches!(control.method, Method::Full | Method::Ord) {
        solver["method"] = json!(if eigen.is_some() {
            "ORD"
        } else if general && control.method != Method::Full {
            "Pivoted LU"
        } else {
            "FULL"
        });
        if general && control.method == Method::Ord {
            solver["requested"] = json!("ORD");
            solver["note"] =
                json!("Directed spectrum evaluated via the equivalent log absolute determinant");
        }
    }
    let mut explicit = None;
    if let Some(eps) = control.epsilon {
        solver["epsilon"] = json!(eps);
        if sar {
            explicit = Some(extensions::series(w, xb.clone(), r, eps)?.0)
        }
    }
    let mut projection = vec![0.; x.len()];
    let fitted = if sar {
        let projected = explicit.as_ref().map(|v| w.lag_vector(v));
        let aux = qr(x, projected.as_ref().unwrap_or(&u), Details::FitOnly)?;
        info += aux.sse / v;
        projection = aux.beta;
        explicit.unwrap_or_else(|| minus(&xb, -r, &u))
    } else {
        xb
    };
    if info <= 0. || !info.is_finite() {
        return Err("Degenerate spatial information matrix".into());
    }
    let mut se: Vec<_> = fit
        .diag
        .iter()
        .zip(projection)
        .map(|(a, b)| (v * a + b * b / info).sqrt())
        .collect();
    se.push(1. / info.sqrt());
    fit.beta.push(r);
    Ok(Spatial {
        fit,
        fitted,
        se,
        loglik,
        solver,
    })
}

// GeoDa reports the condition index of the uncentered, length-normalized X.
// Symmetric Jacobi rotations act only on the small predictor Gram matrix.
fn condition(x: &[Vec<f64>]) -> Option<f64> {
    let k = x.len();
    let a: Matrix = x
        .iter()
        .map(|c| {
            let d = norm(c);
            c.iter().map(|v| v / d).collect()
        })
        .collect();
    let mut b = vec![vec![0.; k]; k];
    for i in 0..k {
        for j in 0..=i {
            b[i][j] = dot(&a[i], &a[j]);
            b[j][i] = b[i][j];
        }
    }
    for _ in 0..40 {
        let mut rotated = false;
        for i in 0..k {
            for j in 0..i {
                let off = b[i][j];
                if off.abs() < 1e-15 {
                    continue;
                }
                rotated = true;
                let t = (b[j][j] - b[i][i]) / (2. * off);
                let z = 1. / (t + t.hypot(1.).copysign(t));
                let c = 1. / z.hypot(1.);
                let s = c * z;
                for m in 0..k {
                    if m == i || m == j {
                        continue;
                    }
                    let (u, v) = (b[m][i], b[m][j]);
                    b[m][i] = c * u - s * v;
                    b[i][m] = b[m][i];
                    b[m][j] = s * u + c * v;
                    b[j][m] = b[m][j];
                }
                b[i][i] -= z * off;
                b[j][j] += z * off;
                b[i][j] = 0.;
                b[j][i] = 0.;
            }
        }
        if !rotated {
            let eig = (0..k).map(|i| b[i][i]);
            let min = eig.clone().fold(f64::INFINITY, f64::min);
            let max = eig.fold(0., f64::max);
            return (min > 0.).then(|| (max / min).sqrt());
        }
    }
    None
}
fn test(id: &str, name: &str, df: usize, stat: f64) -> Value {
    json!({"id":id,"name":name,"df":df,"stat":stat,"p":chi(stat,df)})
}
fn heteroskedasticity(x: &[Vec<f64>], f: &Fit, ols: bool, out: &mut Vec<Value>) {
    let n = f.residual.len();
    let k = x.len();
    let v = f.sse / n as f64;
    let g: Vec<_> = f.residual.iter().map(|e| e * e / v - 1.).collect();
    let total = dot(&g, &g);
    if total <= 1e-24 {
        return;
    }
    // GeoDa BP_Test uses squared regressors plus an intercept for both
    // Breusch-Pagan and Koenker-Bassett.
    let squares: Matrix = x
        .iter()
        .map(|c| c.iter().map(|v| v * v).collect())
        .collect();
    if let Ok(aux) = qr(&squares, &g, Details::FitOnly) {
        let ss = (total - aux.sse).max(0.);
        out.push(test("bp", "Breusch-Pagan test", k - 1, ss / 2.));
        if ols {
            out.push(test(
                "kb",
                "Koenker-Bassett test",
                k - 1,
                n as f64 * ss / total,
            ));
        }
    }
    let terms = k * (k + 1) / 2;
    // White's auxiliary design can be rank-deficient, e.g. for dummies.
    // Omit inestimable tests and bound the cost of cross-products.
    if ols && terms < n && n.saturating_mul(terms * terms) <= 50_000_000 {
        let mut z = x.to_vec();
        for i in 1..k {
            for j in i..k {
                z.push(x[i].iter().zip(&x[j]).map(|(a, b)| a * b).collect());
            }
        }
        if let Ok(aux) = qr(&z, &g, Details::FitOnly) {
            out.push(test(
                "white",
                "White test",
                terms - 1,
                n as f64 * (1. - aux.sse / total).max(0.),
            ));
        }
    }
}
fn jarque_bera(u: &[f64], sigma: f64) -> Value {
    let nf = u.len() as f64;
    let skew = u.iter().map(|a| (a / sigma).powi(3)).sum::<f64>() / nf;
    let kurt = u.iter().map(|a| (a / sigma).powi(4)).sum::<f64>() / nf;
    let jb = nf * (skew.powi(2) / 6. + (kurt - 3.).powi(2) / 24.);
    test("jb", "Jarque-Bera", 2, jb)
}

#[derive(Clone, Copy, PartialEq)]
enum MoranMode {
    Auto,
    Symmetric,
    Classic,
}

fn dependence_moments(
    w: &Weights,
    y: &[f64],
    f: &Fit,
    fitted: &[f64],
    out: &mut Vec<Value>,
    mode: MoranMode,
) {
    let n = y.len();
    let k = f.beta.len();
    let v = f.sse / n as f64;
    let df = (n - k) as f64;
    let err = dot(&f.residual, &w.lag_vector(&f.residual)) / v;
    let sar = dot(&f.residual, &w.lag_vector(y)) / v;
    let t = advanced::diagnostics::trace(w, None);
    let classic = mode == MoranMode::Classic;
    let symmetric_moments = !classic && (mode == MoranMode::Symmetric || w.numeric.is_some());
    // GeoDa's Compute_MoranI uses numeric links, but Compute_MoranZ
    // constructs row-standardized binary adjacency for the null moments.
    // Keep the original numeric operator for all five LM tests.
    let binary;
    let (null_w, null_trace) = if classic && w.numeric.is_some() {
        binary = Weights {
            keys: w.keys.clone(),
            neighbors: w.neighbors.clone(),
            numeric: None,
        };
        (&binary, advanced::diagnostics::trace(&binary, None))
    } else {
        (w, t)
    };
    // Moran residual null moments in the QR basis. Traces of Q'WQ are
    // invariant to replacing the original predictors by orthogonal columns.
    let mut a = vec![];
    let mut b = 0.;
    for q in &f.basis {
        let wx = null_w.lag_vector(q);
        let wtx = null_w.transpose_lag(q);
        b += wx
            .iter()
            .zip(&wtx)
            .map(|(x, y)| (x + y).powi(2))
            .sum::<f64>();
        // Use the symmetric part in Cliff-Ord for numeric weights.
        // Keep classic GeoDa binary diagnostics bit-for-bit reproducible.
        a.push(
            f.basis
                .iter()
                .map(|c| {
                    if symmetric_moments {
                        (dot(c, &wx) + dot(c, &wtx)) * 0.5
                    } else {
                        dot(c, &wx)
                    }
                })
                .collect::<Vec<_>>(),
        );
    }
    let trace: f64 = (0..k).map(|i| a[i][i]).sum();
    let tr2: f64 = (0..k)
        .map(|i| (0..k).map(|j| a[i][j] * a[j][i]).sum::<f64>())
        .sum();
    let variance = (null_trace + 2. * tr2 - b - 2. * trace * trace / df) / (df * (df + 2.));
    if variance > 1e-15 {
        // LM statistics and standardized moments below use e'We / e'e.
        // Only the reported I needs the additional n / S0 normalization.
        let s0 = w
            .numeric
            .as_ref()
            .map_or(n as f64, |m| m.entries().map(|(_, _, v)| v).sum::<f64>());
        // Classic reports e'We/e'e even if some rows of W are empty.
        let value = err / if classic { n as f64 } else { s0 };
        let z = (err / n as f64 + trace / df) / variance.sqrt();
        out.push(json!({"id":"moran","name":"Moran’s I (error)","value":value,"df":null,"stat":z,"p":chi(z*z,1)}));
    }
    let mut projected = w.lag_vector(fitted);
    for q in &f.basis {
        let c = dot(&projected, q);
        for (a, b) in projected.iter_mut().zip(q) {
            *a -= c * b;
        }
    }
    let u = dot(&projected, &projected) / v;
    out.push(test(
        "lmlag",
        "Lagrange Multiplier (lag)",
        1,
        sar * sar / (t + u),
    ));
    out.push(test(
        "lmerr",
        "Lagrange Multiplier (error)",
        1,
        err * err / t,
    ));
    if u > 1e-12 * t {
        let rlag = (sar - err).powi(2) / u;
        let rerr = (err - t * sar / (t + u)).powi(2) / (t * u / (t + u));
        out.push(test("rlmlag", "Robust LM (lag)", 1, rlag));
        out.push(test("rlmerr", "Robust LM (error)", 1, rerr));
        out.push(test(
            "sarma",
            "Lagrange Multiplier (SARMA)",
            2,
            rlag + err * err / t,
        ));
    }
}
/// Run regression with default settings. Use fit_with_options for IV fields.
/// Reject missing data rather than silently changing the row domain.
pub fn fit(
    ds: &Dataset,
    weights: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
) -> Result<Value, String> {
    fit_with_options(ds, weights, model, y, x, &Value::Null)
}

pub(crate) fn extended(model: &str) -> bool {
    matches!(
        model,
        "slx" | "tsls" | "gm_lag" | "sdm" | "sdem" | "gm_sdm" | "gns"
    ) || gmm::supports(model)
        || advanced::supports(model)
}

pub fn fit_with_options(
    ds: &Dataset,
    weights: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    // Normalize public constructor spellings before dispatch, including
    // calls from standalone diagnostics, without changing saved inputs.
    let mut owned;
    let mut model = model;
    let mut report = None;
    let options = if let Some(obj) = options.as_object().filter(|o| !o.is_empty()) {
        owned = Value::Object(obj.clone());
        let o = owned.as_object_mut().unwrap();
        let base = matches!(
            model,
            "ols" | "lag" | "error" | "gm_lag" | "tsls" | "probit" | "gmm_error"
        ) || gmm::supports(model)
            || model.starts_with("panel_");
        let is_all = |v: &Value| v.as_str().is_some_and(|s| s.eq_ignore_ascii_case("all"));
        if (base || matches!(model, "slx" | "sdm" | "sdem" | "gm_sdm" | "gns" | "nslx"))
            && o.get("slx_vars").is_some_and(is_all)
        {
            o.remove("slx_vars");
        }
        if base && o.get("slx_lags") == Some(&json!(0)) {
            // spreg ignores a mask with zero order. Still validate the
            // shape so that malformed recipes fail before they are saved.
            if let Some(mask) = o.remove("slx_vars") {
                let mask: Vec<bool> = serde_json::from_value(mask).map_err(|e| e.to_string())?;
                if mask.len() != x.len() {
                    return Err("Expected one WX flag per predictor".into());
                }
            }
            o.remove("slx_lags");
        }
        if model == "ols"
            && o.get("slx_lags")
                .and_then(Value::as_u64)
                .is_some_and(|n| n > 0)
        {
            model = "slx";
        }
        if model == "probit" && o.get("bstart") == Some(&json!(false)) {
            o.remove("bstart");
        }
        if o.contains_key("regimes") {
            if o.get("cols2regi").is_some_and(is_all) {
                o.remove("cols2regi");
            }
            if o.get("cores") == Some(&json!(false)) {
                o.remove("cores");
            }
            if model == "error" && o.get("regime_lag_sep") == Some(&json!(false)) {
                o.remove("regime_lag_sep");
            }
        }
        if let Some(Value::String(s)) = o.get_mut("robust") {
            s.make_ascii_lowercase();
        }
        if model == "nslx" {
            if let Some(Value::String(s)) = o.get_mut("distance_metric") {
                if s.eq_ignore_ascii_case("euclidean") {
                    *s = "Euclidean".into();
                }
                if s.eq_ignore_ascii_case("arc") {
                    *s = "Arc".into();
                }
            }
        }
        report = report::Options::extract(model, o, x.len())?;
        &owned
    } else {
        options
    };
    let mut out = fit_normalized(ds, weights, model, y, x, options)?;
    if let Some(report) = report {
        if report.vm {
            tests_api::attach_covariance(ds, weights, model, y, x, options, &mut out)?;
        }
        report.attach(&mut out, model, y, x)?;
    }
    Ok(out)
}

fn fit_normalized(
    ds: &Dataset,
    weights: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    if options.get("classic_report").is_some() {
        return tests_api::classic_report(ds, weights, model, y, x, options);
    }
    if options.get("wald").is_some() || options.get("multipliers").is_some() {
        return tests_api::with_tests(ds, weights, model, y, x, options);
    }
    if advanced::supports(model) || options.get("regimes").is_some() {
        return advanced::run(ds, weights, model, y, x, options);
    }
    if matches!(model, "ols" | "slx")
        && [
            "robust",
            "spat_diag",
            "lm_tests",
            "kernel",
            "vif",
            "sig2n_k",
            "white_test",
            "moran",
            "nonspat_diag",
        ]
        .iter()
        .any(|k| options.get(k).is_some())
    {
        return advanced::diagnostics::linear_fit(ds, weights, model, y, x, options);
    }
    if advanced::durbin::handles(model, options) {
        return advanced::durbin::fit(ds, weights, model, y, x, options);
    }
    if gmm::supports(model) {
        return gmm::run(
            ds,
            weights.ok_or("GMM requires spatial weights")?,
            model,
            y,
            x,
            options,
        );
    }
    if extended(model) {
        return extensions::run(ds, weights, model, y, x, options);
    }
    if !options.is_null() && !options.as_object().is_some_and(|o| o.is_empty()) {
        return Err(format!("Unknown or incompatible {model} options"));
    }
    let request = Request {
        model: Model::parse(model)?,
        weights,
        y,
        x,
    };
    serde_json::to_value(estimate(ds, request)?).map_err(|err| err.to_string())
}

/// Coefficients follow names. Observation arrays follow the source row order.
/// Spatial residuals are innovations, whereas pred_error is y minus fitted.
#[derive(Debug, serde::Serialize)]
pub struct Estimates {
    pub model: Model,
    pub solver: Value,
    pub n: usize,
    pub df: usize,
    pub links: usize,
    pub y: String,
    pub x: Vec<String>,
    pub names: Vec<String>,
    pub beta: Vec<f64>,
    pub se: Vec<f64>,
    pub stat: Vec<f64>,
    pub p: Vec<f64>,
    pub fitted: Vec<f64>,
    pub pred_error: Vec<f64>,
    pub residuals: Vec<f64>,
    pub sse: f64,
    pub sigma2: f64,
    pub ml_sigma2: f64,
    pub r2: f64,
    pub adjusted_r2: f64,
    pub loglik: f64,
    pub aic: f64,
    pub bic: f64,
    pub condition: Option<f64>,
    pub diagnostics: Vec<Value>,
}

pub fn estimate(ds: &Dataset, request: Request<'_>) -> Result<Estimates, String> {
    if request.model == Model::Slx {
        return estimate_slx(
            ds,
            request.weights.ok_or("SLX requires weights")?,
            request.y,
            request.x,
            &SlxOptions::default(),
        );
    }
    let prepared = request::prepare(ds, &request)?;
    estimate_design(prepared, request.model, request.y, request.x, request.x)
}

fn estimate_design(
    prepared: request::Prepared<'_>,
    model: Model,
    y: &str,
    x: &[String],
    columns: &[String],
) -> Result<Estimates, String> {
    estimate_solver(
        prepared,
        model,
        y,
        x,
        columns,
        Controls::default(),
        MoranMode::Auto,
    )
}
fn estimate_solver(
    prepared: request::Prepared<'_>,
    model: Model,
    y: &str,
    x: &[String],
    columns: &[String],
    control: Controls,
    moran_mode: MoranMode,
) -> Result<Estimates, String> {
    let request::Prepared {
        weights,
        n,
        k,
        links,
        design,
        outcome,
    } = prepared;
    let ml = model.is_ml();
    let nf = n as f64;
    let mean = outcome[0] + outcome.iter().map(|v| v - outcome[0]).sum::<f64>() / nf;
    let tss = outcome.iter().map(|v| (v - mean).powi(2)).sum::<f64>();
    let base = qr(
        &design,
        &outcome,
        if ml {
            Details::FitOnly
        } else if weights.is_some() {
            Details::SpatialOls
        } else {
            Details::Variances
        },
    )?;
    if !tss.is_finite() || tss <= 0. || base.sse <= tss * 1e-26 {
        return Err("No residual variation or a constant dependent variable".into());
    }
    let mut diagnostics = vec![];
    let mut names = vec!["CONSTANT".to_string()];
    names.extend_from_slice(columns);
    // GeoDa counts rho as an explanatory variable, lambda as a covariance
    // parameter. This affects AIC, Schwarz criterion and residual df.
    let p = k + usize::from(model == Model::Lag);
    let df = n - p;
    let ols_ll = likelihood(n, base.sse);
    let (f, loglik, se, fitted, solver) = if ml {
        let result = if control.method != Method::Auto || control.epsilon.is_some() {
            spatial_solver(
                &design,
                &outcome,
                weights.ok_or("Spatial ML requires weights")?,
                model == Model::Lag,
                None,
                None,
                control,
            )
        } else {
            spatial(
                &design,
                &outcome,
                weights.ok_or("Spatial ML requires weights")?,
                model == Model::Lag,
            )
        }?;
        names.push(if model == Model::Lag {
            format!("W_{y}")
        } else {
            "lambda".to_owned()
        });
        diagnostics.push(test(
            "lr",
            "Likelihood Ratio test",
            1,
            (2. * (result.loglik - ols_ll)).max(0.),
        ));
        (
            result.fit,
            result.loglik,
            result.se,
            result.fitted,
            result.solver,
        )
    } else {
        let fitted = linear(&design, &base.beta);
        let v = base.sse / df as f64;
        let se = base.diag.iter().map(|a| (a * v).sqrt()).collect();
        let f = ((tss - base.sse).max(0.) / (k - 1) as f64) / v;
        let fprob = ibeta(df as f64 / 2., (k - 1) as f64 / 2., base.sse / tss);
        diagnostics.push(
            json!({"id":"f","name":"F-statistic","stat":f,"p":fprob,"df":format!("{}, {}",k-1,df)}),
        );
        // GeoDa uses n−1 for small samples in the Jarque-Bera statistic.
        // Standardize before taking third and fourth powers to avoid overflow.
        let sigma = (base.sse / if n <= 30 { nf - 1. } else { nf }).sqrt();
        diagnostics.push(jarque_bera(&base.residual, sigma));
        (
            base,
            ols_ll,
            se,
            fitted,
            json!({"method":"QR","approximate":false}),
        )
    };
    heteroskedasticity(&design, &f, !ml, &mut diagnostics);
    if !ml {
        if let Some(w) = weights {
            dependence_moments(w, &outcome, &f, &fitted, &mut diagnostics, moran_mode);
        }
    }
    if !se.iter().all(|s| s.is_finite() && *s > 0.)
        || !fitted.iter().all(|v| v.is_finite())
        || !loglik.is_finite()
    {
        return Err("Regression uncertainty outside supported numeric range".into());
    }
    let pred_error = minus(&outcome, 1., &fitted);
    let stat: Vec<_> = f.beta.iter().zip(&se).map(|(a, b)| a / b).collect();
    let d = df as f64;
    let prob: Vec<_> = stat
        .iter()
        .map(|&t| {
            if ml {
                chi(t * t, 1)
            } else {
                ibeta(d / 2., 0.5, d / (d + t * t))
            }
        })
        .collect();
    if stat
        .iter()
        .chain(&prob)
        .chain(&pred_error)
        .any(|v| !v.is_finite())
        || diagnostics
            .iter()
            .any(|row| !row["stat"].is_number() || !row["p"].is_number())
    {
        return Err("Regression diagnostics outside supported numeric range".into());
    }
    let r2 = (1. - f.sse / tss).clamp(0., 1.);
    let sigma2 = f.sse / if ml { nf } else { d };
    Ok(Estimates {
        solver,
        model,
        n,
        df,
        links,
        x: x.to_vec(),
        y: y.to_owned(),
        names,
        beta: f.beta,
        se,
        stat,
        p: prob,
        fitted,
        pred_error,
        residuals: f.residual,
        sse: f.sse,
        r2,
        adjusted_r2: 1. - (1. - r2) * (nf - 1.) / d,
        sigma2,
        ml_sigma2: f.sse / nf,
        loglik,
        aic: 2. * (p as f64 - loglik),
        bic: nf.ln() * p as f64 - 2. * loglik,
        condition: condition(&design),
        diagnostics,
    })
}
#[cfg(test)]
mod baseline;

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{csv, weights::Contiguity};

    fn close(a: &Value, b: &Value) {
        let a = a.as_f64().unwrap();
        let b = b.as_f64().unwrap();
        assert!((a - b).abs() < 1e-10 * b.abs().max(1.), "{a} vs {b}");
    }

    #[test]
    fn chicago() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap();
        let w = Weights::build(&ds, Contiguity::Queen).unwrap();
        let reference: Value =
            serde_json::from_slice(include_bytes!("../../../tests/reference/chicago-ml.json"))
                .unwrap();
        let x = ["unemprt".into(), "lt_high".into()];
        for model in ["ols", "lag", "error"] {
            let out = fit(&ds, Some(&w), model, "medinc", &x).unwrap();
            // Fitted is the reduced-form prediction. Only in OLS does
            // prediction error necessarily equal the structural innovation.
            let values = |name: &str| {
                out[name]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|v| v.as_f64().unwrap())
                    .collect::<Vec<f64>>()
            };
            let observed = ds.numeric("medinc");
            let predicted = values("fitted");
            let error = values("pred_error");
            let residuals = values("residuals");
            assert_eq!(residuals.len(), 77);
            assert_eq!(predicted.len(), 77);
            let filtered = if model == "ols" {
                error.clone()
            } else {
                minus(
                    &error,
                    out["beta"][3].as_f64().unwrap(),
                    &w.lag_vector(&error),
                )
            };
            for i in 0..77 {
                assert!((predicted[i] + error[i] - observed[i]).abs() < 1e-8);
                assert!((filtered[i] - residuals[i]).abs() < 1e-8);
            }
            close(&out["sse"], &json!(dot(&residuals, &residuals)));

            assert_eq!(out["links"], 394);
            if model == "ols" {
                let basic = crate::ols::fit(&ds, "medinc", &x).unwrap();
                for i in 0..3 {
                    close(&out["beta"][i], &basic["beta"][i]);
                    close(&out["se"][i], &basic["se"][i]);
                }
                close(&out["r2"], &basic["r2"]);
                let diagnostics = out["diagnostics"].as_array().unwrap();
                assert_eq!(diagnostics.len(), 11);
                for id in [
                    "f", "jb", "bp", "kb", "white", "moran", "lmlag", "rlmlag", "lmerr", "rlmerr",
                    "sarma",
                ] {
                    assert!(diagnostics.iter().any(|v| v["id"] == id), "{id}");
                }
                continue;
            }
            let spatial = if model == "lag" { "rho" } else { "lambda" };
            let expected = &reference[model];
            for (i, key) in ["constant", "unemprt", "lt_high", spatial]
                .iter()
                .enumerate()
            {
                close(&out["beta"][i], &expected[*key]);
                close(&out["se"][i], &expected[format!("se_{key}")]);
            }
            close(&out["loglik"], &expected["log_likelihood"]);
            close(&out["sigma2"], &expected["sigma2"]);
            close(&out["r2"], &expected["r_squared"]);
        }
    }

    #[test]
    fn classic_ols_isolates_have_zero_lag_and_keep_their_residuals() {
        let ds = csv::read(
            b"y,x\n12,1\n4,2\n14,3\n10,4\n2,5\n6,6\n",
            &Default::default(),
        )
        .unwrap();
        let mut w = Weights {
            keys: ds.keys.clone(),
            numeric: None,
            neighbors: vec![vec![1], vec![0], vec![3], vec![2], vec![], vec![]],
        };
        let x = ["x".into()];
        let opts = json!({"classic_report":true,"covariance":true,"white":false});
        let run = |w: &Weights, model| fit_with_options(&ds, Some(w), model, "y", &x, &opts);
        let v = run(&w, "ols").unwrap();
        assert_eq!(v["isolates"], 2);
        assert_eq!(v["n"], 6);
        assert_eq!(v["vm"].as_array().unwrap().len(), 2);
        let e: Vec<f64> = serde_json::from_value(v["residuals"].clone()).unwrap();
        let i = 2. * (e[0] * e[1] + e[2] * e[3]) / dot(&e, &e);
        let m = v["diagnostics"]
            .as_array()
            .unwrap()
            .iter()
            .find(|d| d["id"] == "moran")
            .unwrap();
        assert!((m["value"].as_f64().unwrap() - i).abs() < 1e-12);
        assert!(fit(&ds, Some(&w), "ols", "y", &x).is_err());
        assert!(run(&w, "lag").is_err());
        w.neighbors.iter_mut().for_each(Vec::clear);
        assert!(run(&w, "ols").unwrap_err().contains("at least one link"));
    }

    #[test]
    fn reject_invalid_data_or_weights() {
        let ds = csv::read(
            b"y,x,z,c,m\n12,1,5,2,\n4,2,7,2,1\n14,3,9,2,3\n10,4,11,2,4\n2,5,13,2,1\n",
            &Default::default(),
        )
        .unwrap();
        for cols in [
            vec![],
            vec!["x", "x"],
            vec!["y"],
            vec!["c"],
            vec!["m"],
            vec!["x", "z"],
        ] {
            let names = cols.iter().map(|s| s.to_string()).collect::<Vec<_>>();
            assert!(fit(&ds, None, "ols", "y", &names).is_err());
        }
        let cols = ["x".into()];
        assert!(fit(&ds, None, "ols", "y", &cols).is_ok());
        assert!(fit(&ds, None, "lag", "y", &cols).is_err());
        assert!(fit(&ds, None, "error", "y", &cols).is_err());
        assert!(fit(&ds, None, "gm_lag", "y", &cols).is_err());
        let typed = estimate(
            &ds,
            Request {
                model: Model::Ols,
                y: "y",
                x: &cols,
                weights: None,
            },
        )
        .unwrap();
        assert_eq!(
            serde_json::to_value(typed).unwrap(),
            fit(&ds, None, "ols", "y", &cols).unwrap()
        );
        let mut w = Weights {
            numeric: None,
            keys: ds.keys.clone(),
            neighbors: vec![vec![1], vec![2], vec![3], vec![4], vec![0]],
        };
        assert!(fit(&ds, Some(&w), "error", "y", &cols).is_err());
        assert!(fit(&ds, Some(&w), "ols", "y", &cols).is_ok());
        w.neighbors[2].clear();
        assert!(fit(&ds, Some(&w), "ols", "y", &cols).is_err());
        w.neighbors[2] = vec![3, 3];
        assert!(fit(&ds, Some(&w), "ols", "y", &cols).is_err());
        w.neighbors[2] = vec![3];
        w.keys.swap(0, 1);
        assert!(fit(&ds, Some(&w), "ols", "y", &cols).is_err());
    }
    #[test]
    fn spatial_filter_for_disconnected_pairs() {
        // Each block has eigenvalues +1, -1. Check the score and the
        // inverse independently, on both sides of zero.
        let w = Weights {
            numeric: None,
            keys: (0..4).map(|i| i.to_string()).collect(),
            neighbors: vec![vec![1], vec![0], vec![3], vec![2]],
        };
        let spectrum = Spectrum::new(symmetric(&w));
        for r in [-0.8, 0., 0.8] {
            let (det, score) = spectrum.logdet(r);
            let den = 1. - r * r;
            assert!((det - 2. * den.ln()).abs() < 1e-12);
            assert!((score + 4. * r / den).abs() < 1e-12);
            let h = influence(&w, r).unwrap();
            assert!((h[0][0] - r / den).abs() < 1e-12);
            assert!((h[0][1] - 1. / den).abs() < 1e-12);
            assert_eq!(h[2][0], 0.);
        }
    }

    #[test]
    fn probability_tails() {
        assert!((chi(3.841458820694124, 1) - 0.05).abs() < 1e-13);
        assert!((chi(0.1234, 2) - (-0.0617_f64).exp()).abs() < 1e-13);
        assert!((ibeta(2., 2., 0.9) - 0.972).abs() < 1e-13);
        assert!((ibeta(0.5, 0.5, 0.5) - 0.5).abs() < 1e-13);
    }
}
