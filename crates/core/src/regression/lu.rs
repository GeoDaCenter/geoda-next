//! Sparse LU for undirected adjacency. B = I-rW is diagonally similar to
//! a positive definite matrix for |r|<1. Factor that matrix as L D L'
//! (U=D L'), reusing a symbolic elimination across profile evaluations.
//! Differentiating the pivots avoids a dense inverse or stochastic traces.
use super::*;
use std::cmp::Reverse;
use std::collections::{BTreeSet, BinaryHeap};

#[derive(Clone, Copy, Default)]
struct Jet(f64, f64, f64);
impl Jet {
    fn subtract(&mut self, a: Self, b: Self) {
        self.0 -= a.0 * b.0;
        self.1 -= a.1 * b.0 + a.0 * b.1;
        self.2 -= a.2 * b.0 + 2. * a.1 * b.1 + a.0 * b.2;
    }
    fn div(self, b: Self) -> Self {
        let v = self.0 / b.0;
        let d = (self.1 - v * b.1) / b.0;
        Self(v, d, (self.2 - 2. * d * b.1 - v * b.2) / b.0)
    }
}

// The row index, coefficient of -(W + W') or -D^1/2 W D^-1/2,
// and coefficient of WW' for the between filter and information.
type Entry = (usize, f64, f64);
pub(super) struct Plan {
    order: Vec<usize>,
    scale: Vec<f64>,
    input: Vec<Vec<Entry>>,
    columns: Vec<Vec<usize>>,
    incoming: Vec<Vec<(usize, usize)>>,
    size: usize,
}
const LIMIT: &str = "Sparse LU fill or work limit exceeded";
impl Plan {
    pub(super) fn new(w: &Weights) -> Result<Self, String> {
        Self::build(w, false, false)
    }
    pub(super) fn gram(w: &Weights, natural: bool) -> Result<Self, String> {
        Self::build(w, true, natural)
    }
    fn build(w: &Weights, gram: bool, natural: bool) -> Result<Self, String> {
        let rows = &w.neighbors;
        let n = rows.len();
        let measure = w.measure()?;
        let degree = |i: usize| measure[i];
        if rows
            .iter()
            .map(|r| {
                if gram {
                    (r.len() as u64).pow(2)
                } else {
                    r.len() as u64
                }
            })
            .sum::<u64>()
            > 8_000_000
        {
            return Err(LIMIT.into());
        }
        let mut adj = vec![BTreeSet::new(); n];
        let mut cross = vec![0.; n];
        let mut raw = Vec::with_capacity(n);
        let mut edges = 0;
        for (i, row) in rows.iter().enumerate() {
            let mut cols = BTreeSet::new();
            for &j in row {
                if rows[j].binary_search(&i).is_err() {
                    return Err("Exact sparse LU requires symmetric adjacency".into());
                }
                if i <= j {
                    cols.insert(j);
                }
                if gram {
                    for &k in &rows[j] {
                        if k >= i {
                            cols.insert(k);
                            cross[k] += if w.numeric.is_some() {
                                w.weight(i, j) * w.weight(k, j)
                            } else {
                                1. / (degree(i) * degree(k))
                            };
                        }
                    }
                }
            }
            let mut c = vec![];
            for j in cols {
                let v = if row.binary_search(&j).is_err() {
                    0.
                } else if gram {
                    w.weight(i, j) + w.weight(j, i)
                } else {
                    if w.numeric.is_some() {
                        (w.weight(i, j) * w.weight(j, i)).sqrt()
                    } else {
                        1. / (degree(i) * degree(j)).sqrt()
                    }
                };
                c.push((j, v, cross[j]));
                cross[j] = 0.;
                if i != j {
                    adj[i].insert(j);
                    adj[j].insert(i);
                    edges += 1;
                }
            }
            if edges > 2_000_000 {
                return Err(LIMIT.into());
            }
            raw.push(c);
        }
        let mut queue: BinaryHeap<_> = (0..n).map(|i| Reverse((adj[i].len(), i))).collect();
        let mut order = Vec::with_capacity(n);
        let mut rank = vec![usize::MAX; n];
        let mut columns = Vec::with_capacity(n);
        let mut size = 0;
        let mut work = 0u64;
        for t in 0..n {
            let k = if natural {
                t
            } else {
                loop {
                    let Reverse((d, i)) = queue.pop().ok_or("Missing LU pivot")?;
                    if rank[i] == usize::MAX && adj[i].len() == d {
                        break i;
                    }
                }
            };
            order.push(k);
            rank[k] = t;
            let nodes: Vec<_> = std::mem::take(&mut adj[k]).into_iter().collect();
            size += nodes.len();
            work += (nodes.len() as u64).pow(2);
            if size > 3_000_000 || work > 120_000_000 {
                return Err(LIMIT.into());
            }
            for (p, &i) in nodes.iter().enumerate() {
                adj[i].remove(&k);
                for &j in &nodes[p + 1..] {
                    if adj[i].insert(j) {
                        adj[j].insert(i);
                        edges += 1;
                        if edges > 3_000_000 {
                            return Err(LIMIT.into());
                        }
                    }
                }
                if !natural {
                    queue.push(Reverse((adj[i].len(), i)));
                }
            }
            columns.push(nodes);
        }
        let mut incoming = vec![vec![]; n];
        for (k, rows) in columns.iter_mut().enumerate() {
            for i in rows.iter_mut() {
                *i = rank[*i];
            }
            rows.sort_unstable();
            for (p, i) in rows.iter().enumerate() {
                incoming[*i].push((k, p));
            }
        }
        let mut input = vec![vec![]; n];
        for (i, c) in raw.into_iter().enumerate() {
            for (j, v, a) in c {
                let (lo, hi) = (rank[i].min(rank[j]), rank[i].max(rank[j]));
                input[lo].push((hi, v, a));
            }
        }
        let scale = order
            .iter()
            .map(|&i| if gram { 1. } else { degree(i).sqrt() })
            .collect();
        Ok(Self {
            order,
            scale,
            input,
            columns,
            incoming,
            size,
        })
    }
    // Factor diag I - linear S + quadratic WW'. The first and second
    // derivatives are with respect to a unit change in linear or quadratic.
    fn factor(&self, diag: f64, linear: Jet, quadratic: Jet) -> Result<Factor<'_>, String> {
        let n = self.order.len();
        let mut d: Vec<Jet> = Vec::with_capacity(n);
        let mut l: Vec<Vec<Jet>> = Vec::with_capacity(n);
        let mut a = vec![Jet::default(); n];
        let mut log = Jet::default();
        for k in 0..n {
            a[k] = Jet(diag, 0., 0.);
            for &(i, s, g) in &self.input[k] {
                a[i].0 += quadratic.0 * g - linear.0 * s;
                a[i].1 += quadratic.1 * g - linear.1 * s;
            }
            for &(j, p) in &self.incoming[k] {
                let v = l[j][p];
                let t = d[j];
                let b = Jet(
                    v.0 * t.0,
                    v.1 * t.0 + v.0 * t.1,
                    v.2 * t.0 + 2. * v.1 * t.1 + v.0 * t.2,
                );
                for (&i, &u) in self.columns[j][p..].iter().zip(&l[j][p..]) {
                    a[i].subtract(b, u);
                }
            }
            let v = a[k];
            if !(v.0 > 0. && v.0.is_finite()) {
                return Err("Non-positive sparse pivot".into());
            }
            let t = v.1 / v.0;
            log.0 += v.0.ln();
            log.1 += t;
            log.2 += v.2 / v.0 - t * t;
            d.push(v);
            l.push(
                self.columns[k]
                    .iter()
                    .map(|&i| std::mem::take(&mut a[i]).div(v))
                    .collect(),
            );
        }
        Ok(Factor {
            plan: self,
            log,
            d,
            l,
        })
    }
    pub(super) fn spatial(&self, r: f64) -> Result<Factor<'_>, String> {
        self.factor(1., Jet(r, 1., 0.), Jet::default())
    }
    pub(super) fn between(&self, r: f64, ratio: f64) -> Result<Factor<'_>, String> {
        self.factor(
            1. + ratio,
            Jet(ratio * r, 0., 0.),
            Jet(ratio * r * r, 0., 0.),
        )
    }
    pub(super) fn logdet(&self, r: f64) -> Result<(f64, f64), String> {
        let v = self.spatial(r)?.log;
        Ok((v.0, v.1))
    }
    pub(super) fn score(&self, r: f64) -> Result<(f64, f64), String> {
        let Jet(_, d, dd) = self.spatial(r)?.log;
        Ok((d, dd))
    }
    pub(super) fn work(&self) -> usize {
        self.size + self.order.len()
    }
}

pub(super) struct Factor<'a> {
    plan: &'a Plan,
    log: Jet,
    d: Vec<Jet>,
    l: Vec<Vec<Jet>>,
}
impl Factor<'_> {
    pub(super) fn logdet(&self) -> f64 {
        self.log.0
    }
    // For a natural-order Gram plan these are Cholesky whitening and its transpose.
    pub(super) fn forward(&self, b: &mut [f64]) {
        for (k, rows) in self.plan.columns.iter().enumerate() {
            let v = b[k];
            for (&i, a) in rows.iter().zip(&self.l[k]) {
                b[i] -= v * a.0;
            }
            b[k] /= self.d[k].0.sqrt();
        }
    }
    pub(super) fn backward(&self, b: &mut [f64]) {
        for (k, rows) in self.plan.columns.iter().enumerate().rev() {
            let mut v = b[k] / self.d[k].0.sqrt();
            for (&i, a) in rows.iter().zip(&self.l[k]) {
                v -= b[i] * a.0;
            }
            b[k] = v;
        }
    }
    pub(super) fn solve(&self, b: &[f64], transpose: bool) -> Vec<f64> {
        let mut x = vec![0.; b.len()];
        for (k, &i) in self.plan.order.iter().enumerate() {
            let d = self.plan.scale[k];
            x[k] = if transpose { b[i] / d } else { b[i] * d };
        }
        self.forward(&mut x);
        self.backward(&mut x);
        let mut y = vec![0.; b.len()];
        for (k, &i) in self.plan.order.iter().enumerate() {
            let d = self.plan.scale[k];
            y[i] = if transpose { x[k] * d } else { x[k] / d };
        }
        y
    }
    // H=B^-1 W. Minus the second derivative gives tr(H²).
    // d/dt log det(BB' + t WW') at zero gives tr(H'H), also for irregular W.
    pub(super) fn traces(&self, w: &Weights, r: f64) -> Result<(f64, f64), String> {
        let sq = -self.log.2;
        // On a nearly regular graph avoid forming the wider WW' graph.
        // ||H||²_F - tr(H²) = sum_{i<j} (H_ij-H_ji)², and detailed
        // balance gives d_i H_ij = d_j H_ji. Only columns with a
        // non-modal degree are needed. Count each unequal pair once.
        let n = w.keys.len();
        let mut counts = vec![0usize; n + 1];
        for v in &w.neighbors {
            counts[v.len()] += 1;
        }
        let mode = (0..n).max_by_key(|&i| counts[i]).unwrap();
        let norm = if w.numeric.is_none()
            && (n - counts[mode]).saturating_mul(self.plan.work()) <= 120_000_000
        {
            let mut correction = 0.;
            let mut b = vec![0.; n];
            for (j, adj) in w.neighbors.iter().enumerate() {
                if adj.len() == mode {
                    continue;
                }
                for &i in adj {
                    b[i] = 1. / w.neighbors[i].len() as f64;
                }
                let col = self.solve(&b, false);
                for &i in adj {
                    b[i] = 0.;
                }
                for (i, &v) in col.iter().enumerate() {
                    let degree = w.neighbors[i].len();
                    if degree == mode || i < j {
                        correction += (v * (1. - degree as f64 / adj.len() as f64)).powi(2);
                    }
                }
            }
            sq + correction
        } else {
            Plan::gram(w, false)?
                .factor(1., Jet(r, 0., 0.), Jet(r * r, 1., 0.))?
                .log
                .1
        };
        Ok((-self.log.1, sq + norm))
    }
    pub(super) fn information(
        &self,
        w: &Weights,
        r: f64,
        xb: Option<&[f64]>,
        blocks: Option<&PanelBlocks>,
    ) -> Result<(f64, Vec<f64>, Value), String> {
        let (tr, sum) = self.traces(w, r)?;
        let mut u = vec![];
        let mut residual: f64 = 0.;
        let mut apply = |v: &[f64]| -> Result<Vec<f64>, String> {
            let rhs = w.lag_vector(v);
            let x = self.solve(&rhs, false);
            let err = minus(&minus(&x, r, &w.lag_vector(&x)), 1., &rhs);
            residual = residual.max(norm(&err) / norm(&rhs).max(1.));
            if residual > 1e-10 {
                return Err("Inaccurate sparse solve".into());
            }
            Ok(x)
        };
        if let Some(xb) = xb {
            if let Some(b) = blocks {
                u.resize(xb.len(), 0.);
                for ids in &b.periods {
                    let x = apply(&ids.iter().map(|&i| xb[i]).collect::<Vec<_>>())?;
                    for (&i, a) in ids.iter().zip(x) {
                        u[i] = a;
                    }
                }
            } else {
                u = apply(xb)?;
            }
        }
        let repeats = blocks.map_or(1., |b| b.periods.len() as f64);
        Ok((
            (sum - 2. * tr * tr / w.keys.len() as f64) * repeats,
            u,
            json!({"method":"Sparse LU","approximate":false,"factor_entries":self.plan.work(),"relative_residual":residual}),
        ))
    }
}

pub(super) enum Exact {
    Dense(Spectrum),
    Sparse(Plan),
}
impl Exact {
    pub(super) fn new(w: &Weights) -> Result<Self, String> {
        Ok(if w.keys.len() > 512 {
            Self::Sparse(Plan::new(w)?)
        } else {
            Self::Dense(Spectrum::new(symmetric(w)))
        })
    }
    pub(super) fn logdet(&self, r: f64) -> Result<(f64, f64), String> {
        match self {
            Self::Dense(s) => Ok(s.logdet(r)),
            Self::Sparse(p) => p.logdet(r),
        }
    }
}

// Keep only reachable entries in each W^k. Preserve spreg's signed
// increment convention, even when a bipartite graph gives zero at k=3.
#[cfg(test)]
fn power(w: &Weights, r: f64) -> Result<(f64, usize), String> {
    power_with_tol(w, r, 1e-8)
}
pub(super) fn power_with_tol(w: &Weights, r: f64, tol: f64) -> Result<(f64, usize), String> {
    let n = w.neighbors.len();
    let mut work = 0usize;
    let mut rows: Vec<Vec<_>> = w
        .neighbors
        .iter()
        .enumerate()
        .map(|(i, row)| row.iter().map(|&j| (j, w.weight(i, j))).collect())
        .collect();
    let mut scratch = vec![0.; n];
    let mut active = vec![];
    let mut sum = 1.;
    let mut scale = r;
    for k in 2..=4096 {
        let mut tr = 0.;
        let mut nnz = 0;
        for (i, row) in rows.iter_mut().enumerate() {
            for &(j, x) in row.iter() {
                let dst = &w.neighbors[j];
                work += dst.len();
                if work > 250_000_000 {
                    return Err("Impact series exceeds work limit".into());
                }
                let z = x / dst.len() as f64;
                if z == 0. {
                    continue;
                }
                for &m in dst {
                    if scratch[m] == 0. {
                        active.push(m);
                    }
                    scratch[m] += if w.numeric.is_some() {
                        x * w.weight(j, m)
                    } else {
                        z
                    };
                }
            }
            tr += scratch[i];
            nnz += active.len();
            if nnz > 5_000_000 {
                return Err("Impact series exceeds fill limit".into());
            }
            active.sort_unstable();
            row.clear();
            row.extend(
                active
                    .drain(..)
                    .map(|m| (m, std::mem::take(&mut scratch[m]))),
            );
        }
        scale *= r;
        let d = scale * tr / n as f64;
        sum += d;
        if d <= tol {
            return Ok((sum, k));
        }
    }
    Err("Impact series did not converge".into())
}

// For a symmetric neighbor graph D(I-rW) is SPD. Use its D-preconditioned
// conjugate gradient iteration in original row coordinates.
pub(super) fn conjugate_gradient(
    w: &Weights,
    b: &[f64],
    r: f64,
) -> Result<(Vec<f64>, usize), String> {
    let mut x = vec![0.; b.len()];
    let mut residual = b.to_vec();
    let mut p = residual.clone();
    let mut z = vec![0.; b.len()];
    let inner = |a: &[f64], b: &[f64]| {
        a.iter()
            .zip(b)
            .zip(&w.neighbors)
            .map(|((&u, &v), row)| u * v * row.len() as f64)
            .sum::<f64>()
    };
    let mut rr = inner(b, b);
    if rr == 0. {
        return Ok((x, 0));
    }
    let tol = 1e-12 * norm(b).max(1.);
    let max = (200_000_000 / w.neighbors.iter().map(Vec::len).sum::<usize>()).clamp(100, 20000);
    for k in 1..=max {
        w.apply(&p, &mut z);
        for (a, &v) in z.iter_mut().zip(&p) {
            *a = v - r * *a
        }
        let step = rr / inner(&p, &z);
        if !step.is_finite() {
            break;
        }
        for i in 0..p.len() {
            x[i] += step * p[i];
            residual[i] -= step * z[i];
        }
        let next = inner(&residual, &residual);
        if next.sqrt() <= tol {
            let actual = minus(&minus(&x, r, &w.lag_vector(&x)), 1., b);
            if norm(&actual) <= tol * 10. {
                return Ok((x, k));
            }
            break;
        }
        for i in 0..p.len() {
            p[i] = residual[i] + next / rr * p[i];
        }
        rr = next;
    }
    Err("Spatial conjugate gradient failed the residual check".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn grid(side: usize) -> Weights {
        let n = side * side;
        Weights {
            numeric: None,
            keys: (0..n).map(|i| i.to_string()).collect(),
            neighbors: (0..n)
                .map(|i| {
                    let mut v = vec![];
                    if i >= side {
                        v.push(i - side)
                    }
                    if i % side > 0 {
                        v.push(i - 1)
                    }
                    if (i + 1) % side != 0 {
                        v.push(i + 1)
                    }
                    if i + side < n {
                        v.push(i + side)
                    }
                    v
                })
                .collect(),
        }
    }

    #[test]
    fn irregular_trace_and_solves() {
        let w = grid(7);
        let plan = Plan::new(&w).unwrap();
        let dense = Spectrum::new(symmetric(&w));
        for r in [-0.97, -0.3, 0., 0.71, 0.98] {
            let f = plan.spatial(r).unwrap();
            let (ll, d) = dense.logdet(r);
            let h = influence(&w, r).unwrap();
            let (tr, sum) = f.traces(&w, r).unwrap();
            let mut exact = 0.;
            for (i, row) in h.iter().enumerate() {
                for (j, x) in row.iter().enumerate() {
                    exact += x * (x + h[j][i]);
                }
            }
            assert!((ll - f.logdet()).abs() < 1e-10 && (d + tr).abs() < 1e-9);
            assert!((sum - exact).abs() < 1e-7);
            let b: Vec<_> = (0..h.len()).map(|i| ((i * 7 + 3) % 11) as f64).collect();
            for t in [false, true] {
                let x = f.solve(&b, t);
                let wx = if t {
                    w.transpose_lag(&x)
                } else {
                    w.lag_vector(&x)
                };
                assert!(norm(&minus(&minus(&x, r, &wx), 1., &b)) < 1e-10);
            }
        }
    }
    #[test]
    fn large_grid_and_boundary() {
        let w = grid(23);
        let plan = Plan::new(&w).unwrap();
        let b: Vec<_> = (0..529).map(|i| ((i * 7 + 3) % 11) as f64).collect();
        for r in [-0.99, 0.995] {
            let (x, it) = extensions::reduced(&w, b.clone(), r).unwrap();
            assert!(it < 300);
            assert!(norm(&minus(&x, 1., &plan.spatial(r).unwrap().solve(&b, false))) < 1e-7);
        }
        let (m, p) = power(&w, 0.5).unwrap();
        let trace: f64 = w
            .neighbors
            .iter()
            .map(|v| {
                v.iter()
                    .map(|&i| 1. / (v.len() * w.neighbors[i].len()) as f64)
                    .sum::<f64>()
            })
            .sum();
        assert_eq!(p, 3);
        assert!((m - 1. - 0.25 * trace / 529.).abs() < 1e-13);
        let mut invalid = w;
        invalid.neighbors[0].pop();
        assert!(Plan::new(&invalid).is_err());
    }
}
