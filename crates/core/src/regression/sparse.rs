//! Matrix-free spatial ML. W is row-standardized, with symmetric binary
//! support. Its similarity to a real symmetric contraction gives a Chebyshev
//! trace expansion, and makes I-rW positive definite in the degree metric.
use super::{
    csr::BinaryCsr,
    dot, minus,
    streams::{ordered, Stream},
    Matrix, SparseRows, Weights,
};
use serde_json::{json, Value};

const ORDER: usize = 48;

type Moments = [f64; ORDER + 1];

// Sparse rows e_i'W^j, j=1,2,3. Recover powers up to 6 by reversibility,
// D_i W^k_ij = D_j W^k_ji. Also accumulate the Frobenius Gram of the
// three powers for the information-matrix control variate. Cap work on
// high-degree networks; fall back to two exact moments on those graphs.
struct Walks {
    moments: Moments,
    gram: [[f64; 3]; 3],
    depth: usize,
}
impl Walks {
    fn new(w: &Weights) -> Self {
        let n = w.neighbors.len();
        let mut moments = [0.; ORDER + 1];
        moments[0] = n as f64;
        let mut gram = [[0.; 3]; 3];
        // Sum_i d_i + Sum_i d_i^2 + Sum_(ij in E) d_i d_j
        let d: Vec<_> = w.neighbors.iter().map(|r| r.len() as f64).collect();
        let mut work = 0.;
        for (i, row) in w.neighbors.iter().enumerate() {
            work += d[i] * (1. + d[i] + row.iter().map(|&j| d[j]).sum::<f64>());
        }
        let depth = if work <= 150_000_000. { 3 } else { 1 };
        let mut powers = vec![[0.; 3]; n];
        let mut support = Vec::new();
        let mut seen = vec![false; n];
        for i in 0..n {
            for &j in &w.neighbors[i] {
                powers[j][0] = 1. / d[i];
                support.push(j);
                seen[j] = true;
            }
            for k in 1..depth {
                for m in 0..support.len() {
                    let j = support[m];
                    let a = powers[j][k - 1] / d[j];
                    if a == 0. {
                        continue;
                    }
                    for &l in &w.neighbors[j] {
                        if !seen[l] {
                            support.push(l);
                            seen[l] = true;
                        }
                        powers[l][k] += a;
                    }
                }
            }
            for j in support.drain(..) {
                let x = std::mem::take(&mut powers[j]);
                seen[j] = false;
                let scale = d[i] / d[j];
                for a in 0..depth {
                    moments[2 * a + 2] += scale * x[a] * x[a];
                    if a > 0 {
                        moments[2 * a + 1] += scale * x[a - 1] * x[a];
                    }
                    for b in 0..depth {
                        gram[a][b] += x[a] * x[b];
                    }
                }
            }
        }
        let m = moments;
        moments[2] = 2. * m[2] - m[0];
        if depth == 3 {
            moments[3] = 4. * m[3];
            moments[4] = 8. * m[4] - 8. * m[2] + m[0];
            moments[5] = 16. * m[5] - 20. * m[3];
            moments[6] = 32. * m[6] - 48. * m[4] + 18. * m[2] - m[0];
        }
        Self {
            moments,
            gram,
            depth,
        }
    }
    fn energy(&self, r: f64) -> f64 {
        let b = [1., r, r * r];
        self.gram
            .iter()
            .zip(b)
            .map(|(row, a)| a * dot(row, &b))
            .sum()
    }
}

fn signs(n: usize, seed: u64, index: usize) -> Vec<f64> {
    let mut stream = Stream::at(seed, n * index);
    (0..n)
        .map(|_| if stream.next() >> 63 == 0 { -1. } else { 1. })
        .collect()
}

// tr log(I - rW) = -n log(1 + q²) - 2 Σ q^k tr T_k(W) / k,
// q = r/(1 + sqrt(1-r²)). Differentiate the same polynomial twice
// for the profile score and tr(H²), H = W(I - rW)^-1.
fn determinant(m: &Moments, r: f64) -> (f64, f64, f64) {
    let s = (1. - r * r).sqrt();
    let q = r / (1. + s);
    let dq = 1. / ((1. + s) * s);
    let ddq = dq * (q / s + r / (s * s));
    let mut a = 0.;
    let mut b = 0.;
    let mut c = 0.;
    for k in (1..=ORDER).rev() {
        a = m[k] / k as f64 + q * a;
        c = b + q * c;
        b = m[k] + q * b;
    }
    let ll = -m[0] * (q * q).ln_1p() - 2. * q * a;
    let trace = m[0] * q / s + 2. * dq * b;
    let trace2 = m[0] * (dq / s + q * r / (s * s * s)) + 2. * (ddq * b + dq * dq * c);
    (ll, -trace, trace2)
}

fn uncertainty(values: &[f64]) -> (f64, f64) {
    let n = values.len() as f64;
    let mean = values.iter().sum::<f64>() / n;
    let se = (values.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / (n * (n - 1.))).sqrt();
    (mean, se)
}

pub(super) struct Sparse {
    graph: BinaryCsr,
    walks: Walks,
    probes: Vec<Moments>,
    mean: Moments,
}
impl Sparse {
    pub(super) fn new(w: &Weights) -> Self {
        let n = w.neighbors.len();
        let walks = Walks::new(w);
        let samples = (300_000 / n).clamp(12, 64);
        let graph = BinaryCsr::new(w);
        let probes = ordered(samples, n * 32, |i| {
            let z = signs(n, 7919, i);
            let mut prev = z.clone();
            let mut v = graph.lag_vector(&z);
            let mut tmp = vec![0.; n];
            let mut moments = walks.moments;
            for (k, value) in moments.iter_mut().enumerate().skip(2) {
                graph.product(&v, &mut tmp, |wx, j| 2. * wx - prev[j]);
                if k > 2 * walks.depth {
                    *value = dot(&z, &tmp);
                }
                std::mem::swap(&mut v, &mut prev);
                std::mem::swap(&mut v, &mut tmp);
            }
            moments
        });
        let mut mean = [0.; ORDER + 1];
        for moments in &probes {
            for (a, b) in mean.iter_mut().zip(moments) {
                *a += b;
            }
        }
        for a in &mut mean {
            *a /= samples as f64;
        }
        Self {
            graph,
            walks,
            probes,
            mean,
        }
    }
    pub(super) fn logdet(&self, r: f64) -> (f64, f64) {
        let (ll, score, _) = determinant(&self.mean, r);
        (ll, score)
    }
    pub(super) fn information(
        &self,
        w: &Weights,
        r: f64,
        xb: Option<&[f64]>,
    ) -> Result<(f64, Vec<f64>, Value), String> {
        let n = w.neighbors.len() as f64;
        let s = (1. - r * r).sqrt();
        let q = r.abs() / (1. + s);
        let tail = q.powi(ORDER as i32) / (1. - q);
        let logdet_bound = 2. * n * tail * q / (ORDER + 1) as f64;
        let score_bound = 2. * n * tail / (s * (1. + s));
        let (_, logdet_se) = uncertainty(
            &self
                .probes
                .iter()
                .map(|v| determinant(v, r).0)
                .collect::<Vec<_>>(),
        );
        let (_, score_se) = uncertainty(
            &self
                .probes
                .iter()
                .map(|v| determinant(v, r).1)
                .collect::<Vec<_>>(),
        );
        if score_bound > 1e-5 * n || score_se > 0.02 * n {
            return Err(
                "Sparse ML trace uncertainty too high (near spatial boundary or dense graph)"
                    .into(),
            );
        }
        let (_, trace2_se) = uncertainty(
            &self
                .probes
                .iter()
                .map(|v| determinant(v, r).2)
                .collect::<Vec<_>>(),
        );
        let (_, score, trace2) = determinant(&self.mean, r);
        let mut cg = Cg::default();
        let u = match xb {
            Some(x) => cg.influence(w, &self.graph, x, r)?,
            None => Vec::new(),
        };
        // tr(H'H) = E ||Hz||². Subtract the estimate for P = W + rW²
        // + r²W³ and add its exact Frobenius norm, reducing variance at
        // typical spatial parameters without forming a dense inverse.
        let results = ordered(self.probes.len(), w.neighbors.len() * 48, |i| {
            let mut local = Cg::default();
            let z = signs(w.neighbors.len(), 439, i);
            let h = local.influence(w, &self.graph, &z, r)?;
            let mut p = self.graph.lag_vector(&z);
            let mut tmp = vec![0.; z.len()];
            for _ in 1..self.walks.depth {
                for ((t, a), b) in tmp.iter_mut().zip(&z).zip(&p) {
                    *t = a - (-r) * b;
                }
                self.graph.apply(&tmp, &mut p);
            }
            Ok::<_, String>((dot(&h, &h) - dot(&p, &p), local))
        });
        let mut corrections = Vec::with_capacity(results.len());
        for result in results {
            let (delta, local) = result?;
            cg.iterations = cg.iterations.max(local.iterations);
            cg.relative_residual = cg.relative_residual.max(local.relative_residual);
            corrections.push(delta);
        }
        let (correction, frobenius_se) = uncertainty(&corrections);
        let frobenius = self.walks.energy(r) + correction;
        let information = trace2 + frobenius - 2. * score * score / n;
        if !information.is_finite()
            || information <= 0.
            || frobenius_se + trace2_se > 0.02 * information
        {
            return Err("Spatial information estimate is unstable".into());
        }
        let meta = json!({"method":"Chebyshev + Hutchinson + CG","approximate":true,
            "order":ORDER,"exact_moments":2*self.walks.depth,"probes":self.probes.len(),
            "logdet_se":logdet_se,"logdet_truncation_bound":logdet_bound,
            "score_se":score_se,"score_truncation_bound":score_bound,
            "frobenius_se":frobenius_se, "trace2_se":trace2_se,
            "iterations":cg.iterations,"relative_residual":cg.relative_residual});
        Ok((information, u, meta))
    }
}

#[derive(Default)]
struct Cg {
    iterations: usize,
    relative_residual: f64,
}
impl Cg {
    fn influence(
        &mut self,
        w: &Weights,
        graph: &BinaryCsr,
        x: &[f64],
        r: f64,
    ) -> Result<Vec<f64>, String> {
        let dot_d = |a: &[f64], b: &[f64]| {
            a.iter()
                .zip(b)
                .zip(&w.neighbors)
                .map(|((x, y), row)| x * y * row.len() as f64)
                .sum::<f64>()
        };
        let rhs = graph.lag_vector(x);
        let mut residual = rhs.clone();
        let mut direction = rhs.clone();
        let mut result = vec![0.; x.len()];
        let mut tmp = vec![0.; x.len()];
        let base = dot_d(&rhs, &rhs);
        if base == 0. {
            return Ok(result);
        }
        let mut prev = base;
        for k in 1..=512 {
            graph.product(&direction, &mut tmp, |wx, i| direction[i] - r * wx);
            let alpha = prev / dot_d(&direction, &tmp);
            for ((y, t), (a, b)) in result
                .iter_mut()
                .zip(&mut residual)
                .zip(direction.iter().zip(&tmp))
            {
                *y += alpha * a;
                *t -= alpha * b;
            }
            let next = dot_d(&residual, &residual);
            if next <= base * 1e-22 {
                graph.apply(&result, &mut tmp);
                for ((v, y), b) in tmp.iter_mut().zip(&result).zip(&rhs) {
                    *v = y - r * *v - b;
                }
                let error = (dot_d(&tmp, &tmp) / base).sqrt();
                if error <= 1e-10 {
                    self.relative_residual = self.relative_residual.max(error);
                    self.iterations = self.iterations.max(k);
                    return Ok(result);
                }
                break;
            }
            for (p, e) in direction.iter_mut().zip(&residual) {
                *p = e + (next / prev) * *p;
            }
            prev = next;
        }
        Err("Sparse spatial solve did not converge".into())
    }
}

// Profile dozens of r values without scanning all observations for each.
// Project [X, y, WX, Wy] onto a common orthogonal basis. Center each
// column first to eliminate the intercept, whose filtered column is
// constant at every interior point. Keep zero diagonals when the *joint*
// matrix has dependent columns, e.g., if WX is constant.
pub(super) struct Profile {
    columns: Matrix,
    sar: bool,
}
impl Profile {
    pub(super) fn new(x: &[Vec<f64>], wx: &[Vec<f64>], y: &[f64], wy: &[f64], sar: bool) -> Self {
        let mut columns: Matrix = x[1..]
            .iter()
            .map(Vec::as_slice)
            .chain([y])
            .chain(wx[1..].iter().map(Vec::as_slice))
            .chain([wy])
            .map(|v| {
                let mean = v[0] + v.iter().map(|a| a - v[0]).sum::<f64>() / v.len() as f64;
                v.iter().map(|a| a - mean).collect()
            })
            .collect();
        let p = columns.len();
        for j in 0..p {
            let (done, rest) = columns.split_at_mut(j + 1);
            let v = &mut done[j][j..];
            let r = -super::norm(v).copysign(v[0]);
            if r == 0. {
                continue;
            }
            v[0] -= r;
            let scale = 2. / dot(v, v);
            for col in rest {
                let t = &mut col[j..];
                let c = scale * dot(v, t);
                for (a, b) in t.iter_mut().zip(v.iter()) {
                    *a -= c * b;
                }
            }
            v.fill(0.);
            v[0] = r;
        }
        for col in &mut columns {
            col.truncate(p);
            col.shrink_to_fit();
        }
        Self { columns, sar }
    }
    pub(super) fn sse_score(&self, r: f64) -> Result<(f64, f64), String> {
        let (x, wx) = self.columns.split_at(self.columns.len() / 2);
        let p = x.len() - 1;
        let mut z: Matrix = (0..p)
            .map(|i| {
                if self.sar {
                    x[i].clone()
                } else {
                    minus(&x[i], r, &wx[i])
                }
            })
            .collect();
        let fy = minus(&x[p], r, &wx[p]);
        let mut scales = vec![];
        for c in &mut z {
            let scale = super::norm(c);
            if !scale.is_finite() || scale == 0. {
                return Err("Singular filtered predictor".into());
            }
            for a in c {
                *a /= scale;
            }
            scales.push(scale);
        }
        let mut columns = z.clone();
        columns.push(fy.clone());
        crate::ols::factor(&mut columns)?;
        let mut beta = columns.pop().unwrap();
        let sse = dot(&beta[p..], &beta[p..]);
        beta.truncate(p);
        crate::ols::back_substitute(&columns, &mut beta);
        let e = minus(&fy, 1., &super::linear(&z, &beta));
        for (b, s) in beta.iter_mut().zip(scales) {
            *b /= s;
        }
        let wr = if self.sar {
            wx[p].clone()
        } else {
            minus(&wx[p], 1., &super::linear(&wx[..p], &beta))
        };
        Ok((sse, dot(&wr, &e)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{dataset::Dataset, weights::Contiguity};
    // Replication leaves ML point estimates unchanged. Independent
    // information adds, giving reference SE / sqrt(number of blocks).
    #[test]
    fn replicated_chicago_matches_independent_ml() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Chicago.geojson"))
            .unwrap();
        let reference: Value = serde_json::from_slice(include_bytes!(
            "../../../../tests/reference/chicago-ml.json"
        ))
        .unwrap();
        let graph = Weights::build(&ds, Contiguity::Queen).unwrap();
        const COPIES: usize = 8;
        let size = ds.keys.len();
        let n = size * COPIES;
        let w = Weights {
            numeric: None,
            keys: (0..n).map(|i| i.to_string()).collect(),
            neighbors: (0..n)
                .map(|i| {
                    graph.neighbors[i % size]
                        .iter()
                        .map(|j| j + i / size * size)
                        .collect()
                })
                .collect(),
        };
        let x = vec![
            vec![1.; n],
            ds.numeric("unemprt").repeat(COPIES),
            ds.numeric("lt_high").repeat(COPIES),
        ];
        let y = ds.numeric("medinc").repeat(COPIES);
        for (sar, model, param) in [(true, "lag", "rho"), (false, "error", "lambda")] {
            let fit = super::super::spatial(&x, &y, &w, sar).unwrap();
            assert_eq!(fit.solver["approximate"], true);
            assert_eq!(fit.solver["exact_moments"], 6);
            let expected = &reference[model];
            assert!(
                (fit.loglik - COPIES as f64 * expected["log_likelihood"].as_f64().unwrap()).abs()
                    < 0.05
            );
            let mut beta_error: f64 = 0.;
            let mut se_error: f64 = 0.;
            for (i, key) in ["constant", "unemprt", "lt_high", param].iter().enumerate() {
                let beta = expected[key].as_f64().unwrap();
                let se = expected[format!("se_{key}")].as_f64().unwrap() / (COPIES as f64).sqrt();
                beta_error = beta_error.max((fit.fit.beta[i] / beta - 1.).abs());
                se_error = se_error.max((fit.se[i] / se - 1.).abs());
            }
            eprintln!("{model}: n={n}, max relative beta error={beta_error}, SE error={se_error}");
            assert!(beta_error < 0.002 && se_error < 0.01);
        }
    }
    #[test]
    fn sparse_cycle_spectrum_and_boundary_rejection() {
        let n = 600;
        let w = Weights {
            numeric: None,
            keys: (0..n).map(|i| i.to_string()).collect(),
            neighbors: (0..n).map(|i| vec![(i + n - 1) % n, (i + 1) % n]).collect(),
        };
        let spec = Sparse::new(&w);
        let eigenvalues: Vec<_> = (0..n)
            .map(|j| (std::f64::consts::TAU * j as f64 / n as f64).cos())
            .collect();
        for r in [-0.5, 0., 0.5] {
            let (det, score, curvature) = determinant(&spec.mean, r);
            let h = eigenvalues.iter().map(|x| x / (1. - r * x));
            assert!(
                (det - eigenvalues.iter().map(|x| (1. - r * x).ln()).sum::<f64>()).abs() < 0.005
            );
            assert!((score + h.clone().sum::<f64>()).abs() < 0.1);
            assert!((curvature - h.map(|x| x * x).sum::<f64>()).abs() < 1.);
        }
        assert!(spec.information(&w, 0.999, None).is_err());
    }
}
