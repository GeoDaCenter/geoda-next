//! Low eigenpairs of L = I - D^(-1/2) A D^(-1/2) by a restarted
//! Rayleigh–Ritz projection. Build the exact nullspace first, so repeated
//! zero eigenvalues of disconnected KNN graphs cannot be missed by Krylov
//! iteration. Keep each trial vector contiguous in both Rust and Wasm.
use super::{eigen, knn::Neighbors, Rows};

mod amg;

pub(super) enum Graph {
    Full(Rows),
    Knn(Neighbors),
}

impl Graph {
    pub(super) fn degrees(&self) -> Vec<f64> {
        match self {
            Self::Full(a) => a.iter().map(|row| row.iter().sum()).collect(),
            Self::Knn(a) => a.iter().map(|row| row.iter().map(|p| p.1).sum()).collect(),
        }
    }

    pub(super) fn cut(&self, i: usize, labels: &[usize]) -> f64 {
        match self {
            Self::Full(a) => a[i]
                .iter()
                .enumerate()
                .filter(|(j, _)| labels[*j] != labels[i])
                .map(|(_, w)| w)
                .sum(),
            Self::Knn(a) => a[i]
                .iter()
                .filter(|(j, _)| labels[*j] != labels[i])
                .map(|p| p.1)
                .sum(),
        }
    }

    fn apply(&self, inv: &[f64], v: &[f64]) -> Vec<f64> {
        let x: Vec<_> = v.iter().zip(inv).map(|(a, b)| a * b).collect();
        match self {
            Self::Full(a) => a
                .iter()
                .enumerate()
                .map(|(i, row)| v[i] - inv[i] * dot(row, &x))
                .collect(),
            Self::Knn(a) => a
                .iter()
                .enumerate()
                .map(|(i, row)| v[i] - inv[i] * row.iter().map(|&(j, w)| x[j] * w).sum::<f64>())
                .collect(),
        }
    }

    fn neighbors(&self, j: usize, mut add: impl FnMut(usize)) {
        match self {
            Self::Knn(a) => {
                for &(other, _) in &a[j] {
                    add(other);
                }
            }
            Self::Full(a) => {
                for (other, &w) in a[j].iter().enumerate() {
                    if w > 0. {
                        add(other);
                    }
                }
            }
        }
    }

    // Isolates have L_ii = 1. Each other connected component adds one
    // zero eigenvalue. More than k such modes makes the embedding nonunique.
    pub(super) fn components(&self, degrees: &[f64]) -> (usize, usize) {
        let mut done = vec![false; degrees.len()];
        let mut count = 0;
        let mut edges = 0;
        let mut stack = Vec::new();
        for (i, &degree) in degrees.iter().enumerate() {
            if done[i] || degree == 0. {
                continue;
            }
            count += 1;
            done[i] = true;
            stack.push(i);
            while let Some(j) = stack.pop() {
                self.neighbors(j, |other| {
                    edges += 1;
                    if !done[other] {
                        done[other] = true;
                        stack.push(other);
                    }
                });
            }
        }
        (count, edges / 2)
    }

    fn nullspace(&self, degrees: &[f64], k: usize) -> Result<Rows, String> {
        let mut done = vec![false; degrees.len()];
        let mut q = Vec::new();
        for (i, &d) in degrees.iter().enumerate() {
            if done[i] || d == 0. {
                continue;
            }
            if q.len() == k {
                return Err("More connected components than clusters. Increase neighbors, sigma or clusters.".into());
            }
            let mut v = vec![0.; degrees.len()];
            let mut stack = vec![i];
            done[i] = true;
            while let Some(j) = stack.pop() {
                v[j] = degrees[j].sqrt();
                self.neighbors(j, |other: usize| {
                    if !done[other] {
                        done[other] = true;
                        stack.push(other)
                    }
                });
            }
            let norm = dot(&v, &v).sqrt();
            for x in &mut v {
                *x /= norm;
            }
            q.push(v);
        }
        Ok(q)
    }
}

fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

fn subtract(a: &mut [f64], b: &[f64], scale: f64) {
    for (x, y) in a.iter_mut().zip(b) {
        *x -= scale * y;
    }
}

// Modified Gram–Schmidt with a second pass protects orthogonality near
// convergence. A breakdown restarts that direction from a fresh vector.
fn extend(q: &mut Rows, null: &Rows, mut v: Vec<f64>, state: &mut u64) -> Result<(), String> {
    for _ in 0..3 {
        for _ in 0..2 {
            for u in null.iter().chain(q.iter()) {
                let d = dot(&v, u);
                subtract(&mut v, u, d);
            }
        }
        let norm = dot(&v, &v).sqrt();
        if norm > 1e-12 {
            for x in &mut v {
                *x /= norm;
            }
            q.push(v);
            return Ok(());
        }
        for x in &mut v {
            *state ^= *state << 13;
            *state ^= *state >> 7;
            *state ^= *state << 17;
            *x = (*state as i64) as f64 / 9223372036854775808.;
        }
    }
    Err("Spectral basis lost rank. Increase neighbors or sigma.".into())
}

fn combine(q: &[Vec<f64>], rotations: &[Vec<f64>], index: usize) -> Vec<f64> {
    let mut v = vec![0.; q[0].len()];
    for (row, weights) in q.iter().zip(rotations) {
        subtract(&mut v, row, -weights[index]);
    }
    v
}

pub(super) fn smallest(
    graph: &Graph,
    degrees: &[f64],
    inv: &[f64],
    k: usize,
) -> Result<(Vec<f64>, Rows), String> {
    let null = graph.nullspace(degrees, k)?;
    let n = degrees.len();
    let mut vectors = vec![vec![0.; k]; n];
    let mut eigenvalues = vec![0.; k];
    for (j, v) in null.iter().enumerate() {
        for (row, &x) in vectors.iter_mut().zip(v) {
            row[j] = x;
        }
    }
    let wanted = k - null.len();
    if wanted == 0 {
        return Ok((eigenvalues, vectors));
    }
    if let Graph::Knn(edges) = graph {
        if n > 10_000 {
            let (values, q) = amg::solve(graph, edges, inv, &null, wanted)?;
            eigenvalues[null.len()..].copy_from_slice(&values);
            for (j, v) in q.iter().enumerate() {
                for (row, &x) in vectors.iter_mut().zip(v) {
                    row[null.len() + j] = x;
                }
            }
            return Ok((eigenvalues, vectors));
        }
    }
    let keep = wanted + 3;
    let width = match graph {
        Graph::Full(_) => (keep + 12).max(20),
        Graph::Knn(_) => (keep + 22).max(36),
    };
    let entries = match graph {
        Graph::Full(_) => n * n,
        Graph::Knn(a) => a.iter().map(Vec::len).sum(),
    };
    let mut state = 0xada475b51c459d3b;
    let mut retained = Rows::new();
    let mut work = 0_u64;
    for _ in 0..150 {
        work += width as u64 * (entries + n * (width + keep)) as u64;
        if work > 3_000_000_000 {
            break;
        }
        let mut q = Rows::with_capacity(width);
        for v in retained.drain(..) {
            extend(&mut q, &null, v, &mut state)?;
        }
        // Multiple independent starting vectors protect against multiplicities.
        while q.len() < wanted {
            extend(&mut q, &null, vec![0.; n], &mut state)?;
        }
        let mut h = vec![vec![0.; width]; width];
        for i in 0..width {
            let image = graph.apply(inv, &q[i]);
            for j in 0..=i {
                let d = dot(&q[j], &image);
                h[i][j] = d;
                h[j][i] = d;
            }
            if q.len() < width {
                extend(&mut q, &null, image, &mut state)?;
            }
        }
        let (values, u) = eigen::smallest(h, keep)?;
        let mut converged = true;
        for (i, &value) in values.iter().enumerate() {
            let v = combine(&q, &u, i);
            if i < wanted {
                let mut r = graph.apply(inv, &v);
                subtract(&mut r, &v, value);
                let residual = dot(&r, &r).sqrt();
                converged &= residual.is_finite() && residual < 1e-11;
            }
            retained.push(v);
        }
        if converged {
            eigenvalues[null.len()..].copy_from_slice(&values[..wanted]);
            for (j, v) in retained.iter().take(wanted).enumerate() {
                for (row, &x) in vectors.iter_mut().zip(v) {
                    row[null.len() + j] = x;
                }
            }
            return Ok((eigenvalues, vectors));
        }
    }
    Err("Spectral residual too large within the iteration budget. Try more neighbors, fewer clusters, or a larger sigma.".into())
}
