//! Small dense symmetric eigenproblems. Householder tridiagonalization,
//! implicit shifted QL, then back-transform only the requested k vectors.
use super::Rows;

fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

fn reduce(mut a: Rows) -> (Vec<f64>, Vec<f64>, Rows) {
    let n = a.len();
    let mut off = vec![0.; n];
    let mut reflectors = Vec::with_capacity(n - 2);
    for i in 0..n - 2 {
        let start = i + 1;
        let mut u = a[i][start..].to_vec();
        let beta = -dot(&u, &u).sqrt().copysign(u[0]);
        if beta.abs() < 1e-100 {
            reflectors.push(Vec::new());
            continue;
        }
        off[i] = beta;
        u[0] -= beta;
        let norm = dot(&u, &u).sqrt();
        for v in &mut u {
            *v /= norm
        }
        // H A H = A - u w' - w u', H = I - 2 u u'.
        let mut w: Vec<_> = a[start..]
            .iter()
            .map(|r| 2. * dot(&r[start..], &u))
            .collect();
        let correction = dot(&w, &u);
        for (v, &x) in w.iter_mut().zip(&u) {
            *v -= correction * x
        }
        for (j, row) in a[start..].iter_mut().enumerate() {
            for (v, (&x, &y)) in row[start..].iter_mut().zip(u.iter().zip(&w)) {
                *v -= u[j] * y + w[j] * x;
            }
        }
        reflectors.push(u);
    }
    off[n - 2] = a[n - 2][n - 1];
    let diagonal = (0..n).map(|i| a[i][i]).collect();
    (diagonal, off, reflectors)
}

pub(super) fn smallest(a: Rows, k: usize) -> Result<(Vec<f64>, Rows), String> {
    let n = a.len();
    let (mut d, mut e, reflectors) = reduce(a);
    // Eigenvectors as rows to keep each plane rotation contiguous.
    let mut q = vec![vec![0.; n]; n];
    for (i, row) in q.iter_mut().enumerate() {
        row[i] = 1.;
    }
    for l in 0..n {
        let mut iterations = 0;
        loop {
            let end = (l..n - 1)
                .find(|&j| e[j].abs() <= f64::EPSILON * (1. + d[j].abs() + d[j + 1].abs()))
                .unwrap_or(n - 1);
            if l == end {
                break;
            }
            iterations += 1;
            if iterations > 80 {
                return Err("Symmetric QL eigensolver failed to converge".into());
            }
            let t = (d[l + 1] - d[l]) / (2. * e[l]);
            let shift = d[l] - e[l] / (t + libm::hypot(t, 1.).copysign(t));
            let mut g = d[end] - shift;
            let (mut s, mut c, mut p) = (1., 1., 0.);
            let mut deflated = false;
            for i in (l..end).rev() {
                let f = s * e[i];
                let b = c * e[i];
                let radius = libm::hypot(f, g);
                e[i + 1] = radius;
                if radius == 0. {
                    d[i + 1] -= p;
                    deflated = true;
                    break;
                }
                s = f / radius;
                c = g / radius;
                g = d[i + 1] - p;
                let delta = (d[i] - g) * s + 2. * c * b;
                p = s * delta;
                d[i + 1] = g + p;
                g = c * delta - b;
                let (left, right) = q.split_at_mut(i + 1);
                for (x, y) in left[i].iter_mut().zip(&mut right[0]) {
                    (*x, *y) = (c * *x - s * *y, s * *x + c * *y);
                }
            }
            e[end] = 0.;
            if !deflated {
                d[l] -= p;
                e[l] = g;
            }
        }
    }
    let mut order: Vec<_> = (0..n).collect();
    order.sort_by(|&i, &j| d[i].total_cmp(&d[j]));
    let mut basis = vec![vec![0.; k]; n];
    let mut spectrum = Vec::with_capacity(k);
    for (j, &idx) in order[..k].iter().enumerate() {
        let v = &mut q[idx];
        for (i, u) in reflectors.iter().enumerate().rev() {
            let tail = &mut v[i + 1..];
            let scale = 2. * dot(u, tail);
            for (x, y) in tail.iter_mut().zip(u) {
                *x -= scale * y
            }
        }
        for (row, &x) in basis.iter_mut().zip(v.iter()) {
            row[j] = x
        }
        spectrum.push(if d[idx].abs() < 1e-14 { 0. } else { d[idx] });
    }
    Ok((spectrum, basis))
}

#[test]
fn residual_and_orthogonality() {
    for n in [2, 3, 10, 50] {
        let a: Rows = (0..n)
            .map(|i| (0..n).map(|j| ((i + 1) * (j + 1) % 13) as f64).collect())
            .collect();
        let (eigen, basis) = smallest(a.clone(), n).unwrap();
        for i in 0..n {
            for j in 0..n {
                let prod: f64 = a[i].iter().zip(&basis).map(|(x, v)| x * v[j]).sum();
                assert!((prod - eigen[j] * basis[i][j]).abs() < 1e-10);
                assert!((dot(&basis[i], &basis[j]) - f64::from(i == j)).abs() < 1e-11)
            }
        }
    }
}
