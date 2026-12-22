//! Sparse symmetric moment matrices. Store each off-diagonal pair once.
use super::*;
use std::collections::BTreeMap;

pub(super) struct Moments {
    edges: Vec<(usize, usize, [f64; 2])>,
    diagonal: Vec<f64>,
    het: bool,
}

type Pair = [f64; 2];
pub(super) struct Weight {
    // Symmetric 2x2 moment covariance, stored as (11,12,22).
    psi: [f64; 3],
    cross: Matrix,
}

impl Weight {
    fn inverse(&self) -> Result<[f64; 3], String> {
        let [a, b, c] = self.psi;
        let det = a * c - b * b;
        if a <= 0. || det <= 0. || !det.is_finite() {
            return Err("Singular GMM moment covariance".into());
        }
        Ok([c / det, -b / det, a / det])
    }
}

pub(in crate::regression) fn classic(w: &Weights, u: &[f64]) -> Result<f64, String> {
    let n = u.len() as f64;
    let a = w.lag_vector(u);
    let b = w.lag_vector(&a);
    let trace = w.squared_norm();
    let rows = vec![
        [2. * dot(u, &a), -dot(&a, &a), n, dot(u, u)],
        [2. * dot(&a, &b), -dot(&b, &b), trace, dot(&a, &a)],
        [dot(u, &b) + dot(&a, &a), -dot(&a, &b), 0., dot(u, &a)],
    ];
    optimize::solve(rows.into_iter().map(|r| r.map(|v| v / n)).collect())
}

impl Moments {
    pub(super) fn new(w: &Weights, het: bool, a1: A1) -> Result<Self, String> {
        let n = w.neighbors.len();
        let mut diagonal = vec![0.; n];
        let mut pairs = BTreeMap::<(usize, usize), Pair>::new();
        let mut budget = 5_000_000usize;
        for (i, row) in w.neighbors.iter().enumerate() {
            let m = row.len();
            budget = budget
                .checked_sub(m.saturating_mul(m + 1) / 2)
                .ok_or("GMM two-hop graph exceeds the sparse work limit")?;
            for (j, &a) in row.iter().enumerate() {
                let v = w.weight(i, a);
                diagonal[a] += v * v;
                pairs.entry((i.min(a), i.max(a))).or_default()[1] += v / 2.;
                for &b in &row[j + 1..] {
                    pairs.entry((a, b)).or_default()[0] += v * w.weight(i, b);
                }
                if pairs.len() > 1_000_000 {
                    return Err("GMM graph exceeds one million distinct neighbor pairs".into());
                }
            }
        }
        // hom_sc: (W'W - mean(diag(W'W)) I)/(1+mean²).
        // het: remove the entire diagonal of W'W.
        let mean = diagonal.iter().sum::<f64>() / n as f64;
        let scale = if a1 == A1::HomSc {
            1. + mean * mean
        } else {
            1.
        };
        for v in &mut diagonal {
            *v = if a1 == A1::Het {
                0.
            } else {
                (*v - mean) / scale
            };
        }
        let edges = pairs
            .into_iter()
            .map(|((i, j), [a, b])| (i, j, [a / scale, b]))
            .collect();
        Ok(Self {
            edges,
            diagonal,
            het,
        })
    }

    fn apply(&self, u: &[f64]) -> [Vec<f64>; 2] {
        let mut out = [
            self.diagonal.iter().zip(u).map(|(d, v)| d * v).collect(),
            vec![0.; u.len()],
        ];
        for &(i, j, v) in &self.edges {
            for k in 0..2 {
                out[k][i] += v[k] * u[j];
                out[k][j] += v[k] * u[i];
            }
        }
        out
    }

    pub(super) fn equations(&self, w: &Weights, u: &[f64]) -> [[f64; 4]; 2] {
        let wu = w.lag_vector(u);
        let a = self.apply(u);
        let b = self.apply(&wu);
        [0, 1].map(|i| {
            [2. * dot(&wu, &a[i]), -dot(&wu, &b[i]), 0., dot(u, &a[i])].map(|v| v / u.len() as f64)
        })
    }

    pub(super) fn estimate(
        eq: [[f64; 4]; 2],
        weight: Option<&Weight>,
        horner_step: Option<f64>,
    ) -> Result<f64, String> {
        let mut rows = eq;
        if let Some(weight) = weight {
            // Upper Cholesky of the inverse moment covariance.
            let [a, b, c] = weight.inverse()?;
            let root = a.sqrt();
            for j in 0..4 {
                rows[0][j] = root * eq[0][j] + (b / root) * eq[1][j];
                rows[1][j] = (c - b * b / a).sqrt() * eq[1][j];
            }
        }
        optimize::solve_moments(rows.into(), horner_step).map(|v| v[0])
    }

    // e is the filtered structural error. The instrument span stays fixed
    // when the regressors and outcome are filtered.
    pub(super) fn weight(
        &self,
        e: &[f64],
        fit: &Fit,
        iv: bool,
        init: Option<(&Weights, f64, bool)>,
    ) -> Result<Weight, String> {
        let n = e.len() as f64;
        let s2 = dot(e, e) / n;
        let mu3 = e.iter().map(|v| v.powi(3)).sum::<f64>() / n;
        let mu4 = e.iter().map(|v| v.powi(4)).sum::<f64>() / n;
        let mut psi = [0.; 3];
        for &(i, j, [a, b]) in &self.edges {
            let scale = 4.
                * if self.het {
                    (e[i] * e[j]).powi(2)
                } else {
                    s2 * s2
                };
            psi[0] += a * a * scale;
            psi[1] += a * b * scale;
            psi[2] += b * b * scale;
        }
        if !self.het {
            psi[0] += (mu4 - s2 * s2) * dot(&self.diagonal, &self.diagonal);
        }
        let mut cross = vec![vec![0.; e.len()]; 2];
        if iv {
            let mut a = self.apply(e).map(|v| {
                let alpha: Vec<_> = fit
                    .filtered
                    .iter()
                    .map(|z| {
                        if let Some((w, l, _)) = init {
                            -2. * dot(&filter(w, l, z), &v)
                        } else {
                            -2. * dot(z, &v)
                        }
                    })
                    .collect();
                linear(&fit.influence, &alpha)
            });
            // The first IV regression is unfiltered. Transform its two
            // influence vectors by (I-lambda W)^(-T) before reweighting.
            if let Some((w, l, exact)) = init {
                if exact {
                    let plan = lu::Plan::new(w)?;
                    let f = plan.spatial(l)?;
                    for col in &mut a {
                        *col = f.solve(col, true);
                    }
                } else {
                    let mut budget = 100_000_000usize;
                    for col in &mut a {
                        let mut term = col.clone();
                        loop {
                            let mut next = vec![0.; term.len()];
                            for (i, row) in w.neighbors.iter().enumerate() {
                                budget = budget
                                    .checked_sub(row.len())
                                    .ok_or("IV inverse series work limit")?;
                                let v = l * term[i] / row.len() as f64;
                                for &j in row {
                                    next[j] += if w.numeric.is_some() {
                                        l * term[i] * w.weight(i, j)
                                    } else {
                                        v
                                    };
                                }
                            }
                            for (u, v) in col.iter_mut().zip(&next) {
                                *u += v;
                            }
                            if norm(&next) < 1e-10 {
                                break;
                            }
                            term = next;
                        }
                    }
                }
            }
            for i in 0..e.len() {
                let var = if self.het { e[i] * e[i] } else { s2 };
                let skew = mu3 * self.diagonal[i];
                psi[0] += var * a[0][i].powi(2) + 2. * skew * a[0][i];
                psi[1] += (var * a[0][i] + skew) * a[1][i];
                psi[2] += var * a[1][i].powi(2);
                cross[0][i] = var * a[0][i] + skew;
                cross[1][i] = var * a[1][i];
            }
        } else if !self.het {
            for (v, d) in cross[0].iter_mut().zip(&self.diagonal) {
                *v = mu3 * d;
            }
        }
        Ok(Weight {
            psi: psi.map(|v| v / n),
            cross,
        })
    }

    pub(super) fn covariance(
        &self,
        eq: [[f64; 4]; 2],
        l: f64,
        fit: &Fit,
        e: &[f64],
        design: &Design,
    ) -> Result<Matrix, String> {
        let iv = !design.first.is_empty();
        let weight = self.weight(e, fit, iv, None)?;
        let [a, b, c] = weight.inverse()?;
        let [x, y] = eq.map(|r| r[0] + 2. * l * r[1]);
        let v = [a * x + b * y, b * x + c * y];
        let var = 1. / (e.len() as f64 * (x * v[0] + y * v[1]));
        let mut vm = if self.het {
            inference::sandwich(fit.influence.clone(), e, None, false)?
        } else {
            fit.covariance(e)
        };
        // spreg's homoskedastic OLS cross block uses original X with
        // the inverse Gram of filtered X. IV uses projected filtered Z.
        let rhs = linear(&weight.cross, &v);
        let mut last = Vec::new();
        for (i, row) in vm.iter_mut().enumerate() {
            let val = if !iv && !self.het {
                dot(&linear(&design.z, &fit.inverse[i]), &rhs)
            } else {
                dot(&fit.influence[i], &rhs)
            };
            last.push(val * var);
            row.push(val * var);
        }
        last.push(var);
        vm.push(last);
        Ok(vm)
    }
}
