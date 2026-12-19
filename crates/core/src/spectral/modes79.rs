//! A single-vector Krylov space spans at most one direction per
//! eigenspace in exact arithmetic. The original Spectra solver can skip
//! zero modes on fragmented graphs. Reconstruct those directions by
//! projection, with a visible spectrum distinct from the dense default.
use super::{eigen, Rows};
use serde_json::{json, Value};

pub(super) struct Modes {
    pub spectrum: Vec<f64>,
    pub vectors: Rows,
    pub diagnostics: Value,
}

fn components(weights: &Rows, degrees: &[f64]) -> (Vec<Vec<usize>>, Vec<usize>) {
    let mut groups = vec![];
    let mut isolates = vec![];
    let mut seen = vec![false; degrees.len()];
    for (i, &degree) in degrees.iter().enumerate() {
        if degree == 0. {
            isolates.push(i);
            continue;
        }
        if seen[i] {
            continue;
        }
        seen[i] = true;
        let mut stack = vec![i];
        let mut group = vec![];
        while let Some(j) = stack.pop() {
            group.push(j);
            for (other, &w) in weights[j].iter().enumerate() {
                if w > 0. && !seen[other] {
                    seen[other] = true;
                    stack.push(other);
                }
            }
        }
        group.sort_unstable();
        groups.push(group);
    }
    (groups, isolates)
}

fn initial(n: usize) -> Vec<f64> {
    // Spectra SymEigsBase::init() uses SimpleRandom(0), which starts
    // Park–Miller at 1. GeoDa's separate user seed controls K-means.
    let mut state = 1_u64;
    (0..n)
        .map(|_| {
            state = state * 16807 % 2147483647;
            state as f64 / 2147483647. - 0.5
        })
        .collect()
}

fn select(
    values: &[f64],
    basis: &Rows,
    k: usize,
    single: bool,
) -> Result<(Vec<usize>, Vec<usize>, Rows), String> {
    let n = basis.len();
    let start = initial(n);
    let mut ranks = vec![];
    let mut multiplicities = vec![];
    let mut rows = vec![Vec::with_capacity(k); n];
    let mut i = 0;
    while ranks.len() < k && i < n {
        let mut j = i + 1;
        // All normalized eigenvalues are in [0,2]. Group roundoff-level
        // ties only. Close but resolved positive modes remain distinct.
        while j < n && (values[j] - values[i]).abs() < 1e-10 {
            j += 1;
        }
        if single {
            // P v = U (U^T v), invariant to rotations within a repeated
            // eigenspace. This also fixes arbitrary signs of simple axes.
            let coefficients: Vec<_> = (i..j)
                .map(|axis| {
                    basis
                        .iter()
                        .zip(&start)
                        .map(|(r, x)| r[axis] * x)
                        .sum::<f64>()
                })
                .collect();
            let norm = coefficients.iter().map(|a| a * a).sum::<f64>().sqrt();
            if norm > 1e-12 {
                ranks.push(i);
                multiplicities.push(j - i);
                for (row, u) in rows.iter_mut().zip(basis) {
                    row.push(
                        u[i..j]
                            .iter()
                            .zip(&coefficients)
                            .map(|(a, b)| a * b)
                            .sum::<f64>()
                            / norm,
                    );
                }
            }
        } else {
            for axis in i..j {
                if ranks.len() == k {
                    break;
                }
                ranks.push(axis);
                multiplicities.push(j - i);
                for (row, u) in rows.iter_mut().zip(basis) {
                    row.push(u[axis]);
                }
            }
        }
        i = j;
    }
    if ranks.len() != k {
        return Err(
            "Too few distinct spectral directions. Use the full eigenspace or reduce clusters."
                .into(),
        );
    }
    Ok((ranks, multiplicities, rows))
}

pub(super) fn solve(
    laplacian: Rows,
    weights: &Rows,
    degrees: &[f64],
    k: usize,
    single: bool,
) -> Result<Modes, String> {
    let n = degrees.len();
    let (groups, isolates) = components(weights, degrees);
    if single && groups.len() <= k {
        return Err("Single-vector comparison requires more non-isolated components than requested clusters. Use the full eigenspace.".into());
    }
    let (values, basis) = eigen::smallest(laplacian.clone(), n)?;
    let (ranks, multiplicity, vectors) = select(&values, &basis, k, single)?;
    let spectrum: Vec<_> = ranks.iter().map(|&i| values[i]).collect();
    let residual: Vec<_> = spectrum
        .iter()
        .enumerate()
        .map(|(axis, &lambda)| {
            laplacian
                .iter()
                .enumerate()
                .map(|(i, row)| {
                    let value = row
                        .iter()
                        .zip(&vectors)
                        .map(|(w, r)| w * r[axis])
                        .sum::<f64>();
                    (value - lambda * vectors[i][axis]).powi(2)
                })
                .sum::<f64>()
                .sqrt()
        })
        .collect();
    if residual.iter().any(|v| !v.is_finite() || *v > 1e-8) {
        return Err("Spectral residual exceeds tolerance. Check the neighborhood graph.".into());
    }
    let ranks: Vec<_> = ranks.iter().map(|i| i + 1).collect();
    let diagnostics = json!({"single":single,"groups":groups,"isolates":isolates,
        "minimum":values[..k],"ranks":ranks,"multiplicity":multiplicity,"residual":residual});
    Ok(Modes {
        spectrum,
        vectors,
        diagnostics,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn projected_result_is_independent_of_basis() {
        let values = [0., 0., 1., 1.];
        let matrix = |a: f64, b: f64| {
            vec![
                vec![a, b, 0., 0.],
                vec![-b, a, 0., 0.],
                vec![0., 0., a, b],
                vec![0., 0., -b, a],
            ]
        };
        let x = select(&values, &matrix(1., 0.), 2, true).unwrap();
        let y = select(&values, &matrix(0.6, 0.8), 2, true).unwrap();
        assert_eq!(x.0, vec![0, 2]);
        assert_eq!(x.1, vec![2, 2]);
        for (a, b) in x.2.iter().flatten().zip(y.2.iter().flatten()) {
            assert!((a - b).abs() < 1e-14);
        }
        assert!(select(&values, &matrix(1., 0.), 3, true).is_err());
    }
}
