//! Full-rank ordinary least squares with intercept and classical standard
//! errors. Center and scale before QR so units do not set the rank tolerance.
use crate::dataset::Dataset;
use serde_json::{json, Value};

pub(super) fn norm(x: &[f64]) -> f64 {
    let max = x.iter().fold(0.0f64, |m, x| m.max(x.abs()));
    if max == 0. {
        return 0.;
    }
    max * x.iter().map(|x| (x / max).powi(2)).sum::<f64>().sqrt()
}

fn normalized(ds: &Dataset, name: &str) -> Result<(Vec<f64>, f64, f64), String> {
    let x = ds.numeric(name);
    if x.len() != ds.keys.len() || x.iter().any(|a| !a.is_finite()) {
        return Err(format!("Expected a complete numeric column: {name}"));
    }
    center_scale(x, name)
}

pub(super) fn center_scale(mut x: Vec<f64>, name: &str) -> Result<(Vec<f64>, f64, f64), String> {
    // Mean relative to a nearby origin avoids losing small deviations of
    // variables with a large common offset. A constant centers to exact zero.
    let origin = x[0];
    let mean = origin + x.iter().map(|a| a - origin).sum::<f64>() / x.len() as f64;
    for a in &mut x {
        *a -= mean;
    }
    let scale = norm(&x);
    if scale == 0. || !scale.is_finite() {
        return Err(format!("Zero or non-finite variation in {name}"));
    }
    for a in &mut x {
        *a /= scale;
    }
    Ok((x, mean, scale))
}

// In-place Householder QR of [X | y]. The final column holds Q' y;
// entries below its first p rows are the rotated residuals.
pub(super) fn factor(columns: &mut [Vec<f64>]) -> Result<(), String> {
    let n = columns[0].len();
    for k in 0..columns.len() - 1 {
        let (left, rest) = columns.split_at_mut(k + 1);
        let v = &mut left[k][k..];
        let r = -norm(v).copysign(v[0]);
        if r.abs() <= (n as f64) * f64::EPSILON {
            return Err("Rank-deficient design matrix".into());
        }
        v[0] -= r;
        let scale = 2. / v.iter().map(|x| x * x).sum::<f64>();
        for col in rest {
            let a = &mut col[k..];
            let dot = scale * v.iter().zip(a.iter()).map(|(x, y)| x * y).sum::<f64>();
            for (x, q) in a.iter_mut().zip(v.iter()) {
                *x -= dot * q;
            }
        }
        v[0] = r;
    }
    Ok(())
}

pub(super) fn back_substitute(r: &[Vec<f64>], rhs: &mut [f64]) {
    for j in (0..rhs.len()).rev() {
        for k in j + 1..rhs.len() {
            rhs[j] -= r[k][j] * rhs[k];
        }
        rhs[j] /= r[j][j];
    }
}

// Solve R b = rhs, then undo predictor scaling and centering. For the
// intercept, means[0] is zero and scales[0] is the norm of the column of ones.
fn solve(r: &[Vec<f64>], rhs: &mut [f64], means: &[f64], scales: &[f64]) {
    back_substitute(r, rhs);
    for (b, s) in rhs.iter_mut().zip(scales) {
        *b /= s;
    }
    rhs[0] -= rhs.iter().zip(means).map(|(b, m)| b * m).sum::<f64>();
}

/// One Householder factorization for the compact OLS API, diagnostics, and
/// filtered spatial fits. Callers choose the response scaling and how to
/// accumulate the rotated residuals to retain their numerical conventions.
pub(super) struct Qr {
    columns: Vec<Vec<f64>>,
    means: Vec<f64>,
    scales: Vec<f64>,
}

impl Qr {
    pub(super) fn fit(
        predictors: impl Iterator<Item = Result<(Vec<f64>, f64, f64), String>>,
        response: Vec<f64>,
        residual_summary: impl FnOnce(&[f64]) -> f64,
    ) -> Result<(Self, Vec<f64>, f64), String> {
        let n = response.len();
        let root = (n as f64).sqrt();
        let mut columns = vec![vec![1. / root; n]];
        let mut means = vec![0.];
        let mut scales = vec![root];
        for predictor in predictors {
            let (col, mean, scale) = predictor?;
            debug_assert_eq!(col.len(), n);
            columns.push(col);
            means.push(mean);
            scales.push(scale);
        }
        columns.push(response);
        factor(&mut columns)?;
        let mut beta = columns.pop().unwrap();
        let p = columns.len();
        let summary = residual_summary(&beta[p..]);
        beta.truncate(p);
        solve(&columns, &mut beta, &means, &scales);
        Ok((
            Self {
                columns,
                means,
                scales,
            },
            beta,
            summary,
        ))
    }

    /// Visit columns of the inverse triangular factor in original predictor
    /// units without storing a dense inverse or forming normal equations.
    pub(super) fn inverse_columns(&self, mut visit: impl FnMut(&mut [f64])) {
        let p = self.columns.len();
        let mut unit = vec![0.; p];
        for j in 0..p {
            unit.fill(0.);
            unit[j] = 1.;
            solve(&self.columns, &mut unit, &self.means, &self.scales);
            visit(&mut unit);
        }
    }
}

pub fn fit(ds: &Dataset, y: &str, x: &[String]) -> Result<Value, String> {
    let n = ds.keys.len();
    let p = x.len() + 1;
    if n <= p {
        return Err("Not enough observations for residual degrees of freedom".into());
    }
    if x.len() > ds.columns.len() || x.iter().enumerate().any(|(i, name)| x[..i].contains(name)) {
        return Err("Duplicate or invalid predictors".into());
    }
    let (outcome, mean, scale) = normalized(ds, y)?;
    let (qr, mut beta, residual) =
        Qr::fit(x.iter().map(|name| normalized(ds, name)), outcome, norm)?;
    let sse = (residual * scale).powi(2);
    let r2 = (1. - residual * residual).clamp(0., 1.);
    for b in &mut beta {
        *b *= scale;
    }
    beta[0] += mean;

    // Diagonal of sigma² R^-1 R^-T in original units, accumulated by
    // triangular solves without forming the normal equations or a dense inverse.
    let sigma = (sse / (n - p) as f64).sqrt();
    let mut se = vec![0.0f64; p];
    qr.inverse_columns(|unit| {
        for (s, b) in se.iter_mut().zip(unit.iter()) {
            *s = s.hypot(sigma * b);
        }
    });
    if !sse.is_finite() || !r2.is_finite() || beta.iter().chain(&se).any(|b| !b.is_finite()) {
        return Err("OLS result outside supported numeric range".into());
    }
    Ok(json!({"n":n,"beta":beta,"se":se,"r2":r2,"sse":sse}))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn data(bytes: &[u8]) -> Dataset {
        crate::csv::read(bytes, &Default::default()).unwrap()
    }
    fn close(v: &Value, target: f64) {
        let actual = v.as_f64().unwrap();
        assert!(
            (actual - target).abs() < 1e-11 * target.abs().max(1.),
            "{actual} vs {target}"
        );
    }
    #[test]
    fn hand_checked_factorial_design() {
        // x-5, z+7 and the residual (1,-1,-1,1) are orthogonal with
        // squared lengths 4. The intercept variance is 1+5²+7².
        let ds = data(b"y,x,z\n12,4,-8\n4,4,-6\n14,6,-8\n10,6,-6\n");
        let out = fit(&ds, "y", &["x".into(), "z".into()]).unwrap();
        assert_eq!(out["n"], 4);
        for (j, expected) in [-21., 2., -3.].into_iter().enumerate() {
            close(&out["beta"][j], expected);
        }
        close(&out["se"][0], 75.0f64.sqrt());
        close(&out["se"][1], 1.);
        close(&out["se"][2], 1.);
        close(&out["sse"], 4.);
        close(&out["r2"], 13. / 14.);
    }
    #[test]
    fn correlated_different_scales() {
        // v=1e12*(x+z), so the slope for x becomes 2+3, with SE sqrt(2).
        let ds = data(b"y,x,v\n12,4,-4e12\n4,4,-2e12\n14,6,-2e12\n10,6,0\n");
        let out = fit(&ds, "y", &["v".into(), "x".into()]).unwrap();
        close(&out["beta"][0], -21.);
        close(&json!(out["beta"][1].as_f64().unwrap() * 1e12), -3.);
        close(&out["beta"][2], 5.);
        close(&out["se"][2], 2.0f64.sqrt());
        close(&out["sse"], 4.);
    }
    #[test]
    fn reject_invalid_designs() {
        let ds = data(b"y,x,z,c,m\n12,1,5,2,\n4,2,7,2,1\n14,3,9,2,3\n10,4,11,2,4\n");
        for names in [
            &["x", "z"][..],
            &["x", "x"],
            &["c"],
            &["m"],
            &["missing"],
            &["x", "z", "c"],
        ] {
            let names: Vec<String> = names.iter().map(|s| s.to_string()).collect();
            assert!(fit(&ds, "y", &names).is_err());
        }
        for y in ["m", "c", "unknown"] {
            assert!(fit(&ds, y, &["x".into()]).is_err());
        }
    }
}
