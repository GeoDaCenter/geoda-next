//! Dense fallback for FULL on directed, non-reversible or original-scale W.
//! No diagonal similarity or constant filtered intercept is assumed.
use super::*;

pub(super) fn required(w: &Weights) -> bool {
    if w.numeric.is_some() {
        w.neighbors
            .iter()
            .enumerate()
            .any(|(i, r)| (r.iter().map(|&j| w.weight(i, j)).sum::<f64>() - 1.).abs() > 1e-12)
            || w.measure().is_err()
    } else {
        w.neighbors
            .iter()
            .enumerate()
            .any(|(i, r)| r.iter().any(|&j| w.neighbors[j].binary_search(&i).is_err()))
    }
}
fn filter(w: &Weights, r: f64) -> Matrix {
    let n = w.keys.len();
    let mut a = vec![vec![0.; n]; n];
    for (i, row) in w.neighbors.iter().enumerate() {
        a[i][i] = 1.;
        for &j in row {
            a[i][j] = -r * w.weight(i, j);
        }
    }
    a
}
pub(super) fn logdet(w: &Weights, r: f64) -> Result<f64, String> {
    let mut a = filter(w, r);
    let mut sum = 0.;
    for i in 0..a.len() {
        let pivot = (i..a.len())
            .max_by(|&j, &k| a[j][i].abs().total_cmp(&a[k][i].abs()))
            .unwrap();
        a.swap(i, pivot);
        let (head, rest) = a.split_at_mut(i + 1);
        let row = &head[i];
        if row[i].abs() < 1e-15 {
            return Err("Singular ML filter".into());
        }
        sum += row[i].abs().ln();
        for other in rest {
            let m = other[i] / row[i];
            if m != 0. {
                for (x, y) in other[i + 1..].iter_mut().zip(&row[i + 1..]) {
                    *x -= m * y;
                }
            }
        }
    }
    Ok(sum)
}
pub(super) fn influence(w: &Weights, r: f64) -> Result<Matrix, String> {
    Ok(advanced::inverse(filter(w, r))?
        .iter()
        .map(|row| w.transpose_lag(row))
        .collect())
}
pub(super) fn fit(x: &Matrix, y: &[f64]) -> Result<Fit, String> {
    let advanced::LeastSquares { beta, inverse } = advanced::least_squares(x, y)?;
    let residual = minus(y, 1., &linear(x, &beta));
    let diag = inverse.iter().enumerate().map(|(i, row)| row[i]).collect();
    Ok(Fit {
        beta,
        sse: dot(&residual, &residual),
        residual,
        diag,
        basis: vec![],
    })
}
