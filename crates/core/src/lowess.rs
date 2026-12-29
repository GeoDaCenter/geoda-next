//! Cleveland LOWESS with GeoDa's interpolation and macOS robustness convention.
//! Fit finite pairs in increasing x and scatter the result back into source slots.
use crate::dataset::Dataset;

// The original macOS implementation reads element m just outside the sorted
// prefix of partial_sort(first, first+m, last). libc++ leaves the maximum of
// the first m+1 entries there. A second sort supplies the lower median for
// even n. Preserve this convention to reproduce classroom output.
fn robust_scale(errors: &[f64]) -> f64 {
    let m = errors.len() / 2;
    let edge = errors[..=m].iter().copied().fold(0., f64::max);
    if errors.len() % 2 == 1 {
        return 6. * edge;
    }
    let mut tmp = errors.to_vec();
    let (_, mid, _) = tmp.select_nth_unstable_by(m - 1, f64::total_cmp);
    3. * (edge + *mid)
}

fn estimate(
    x: &[f64],
    y: &[f64],
    rw: &[f64],
    weights: &mut [f64],
    left: usize,
    width: usize,
    i: usize,
) -> f64 {
    let h = (x[i] - x[left]).max(x[left + width - 1] - x[i]);
    let mut total = 0.;
    let mut end = left;
    while end < x.len() {
        let r = (x[end] - x[i]).abs();
        if r > 0.999 * h && x[end] > x[i] {
            break;
        }
        let w = if r > 0.999 * h {
            0.
        } else if r <= 0.001 * h {
            1.
        } else {
            (1. - (r / h).powi(3)).powi(3)
        };
        weights[end] = w * rw[end];
        total += weights[end];
        end += 1;
    }
    if total <= 0. {
        return y[i];
    }
    let mut center = 0.;
    for j in left..end {
        weights[j] /= total;
        center += weights[j] * x[j];
    }
    let variance = (left..end)
        .map(|j| weights[j] * (x[j] - center).powi(2))
        .sum::<f64>();
    if variance.sqrt() > 0.001 * (x[x.len() - 1] - x[0]) {
        let slope = (x[i] - center) / variance;
        for j in left..end {
            weights[j] *= 1. + slope * (x[j] - center);
        }
    }
    (left..end).map(|j| weights[j] * y[j]).sum()
}

pub fn fit(
    ds: &Dataset,
    names: &[String],
    span: f64,
    iterations: usize,
    delta: f64,
) -> Result<Vec<Option<f64>>, String> {
    if names.len() != 2 {
        return Err("Choose X and Y".into());
    }
    fit_values(
        &ds.numeric(&names[0]),
        &ds.numeric(&names[1]),
        span,
        iterations,
        delta,
    )
}

pub(crate) fn fit_values(
    a: &[f64],
    b: &[f64],
    span: f64,
    iterations: usize,
    delta: f64,
) -> Result<Vec<Option<f64>>, String> {
    fit_ordered(a, b, span, iterations, delta, false)
}

pub(crate) fn fit_conditional(
    a: &[f64],
    b: &[f64],
    span: f64,
    iterations: usize,
    delta: f64,
) -> Result<Vec<Option<f64>>, String> {
    fit_ordered(a, b, span, iterations, delta, true)
}

fn fit_ordered(
    a: &[f64],
    b: &[f64],
    span: f64,
    iterations: usize,
    delta: f64,
    legacy_ties: bool,
) -> Result<Vec<Option<f64>>, String> {
    if a.len() != b.len()
        || !(0.0 < span && span <= 1. && 0.01 <= delta && delta <= 1.)
        || iterations > 10
    {
        return Err(
            "Choose X and Y, span in (0,1], delta in [0.01,1] and up to 10 iterations".into(),
        );
    }
    let mut ids: Vec<_> = (0..a.len())
        .filter(|&i| a[i].is_finite() && b[i].is_finite())
        .collect();
    let n = ids.len();
    if n < 2 {
        return Err("LOWESS needs two complete pairs".into());
    }
    if legacy_ties {
        let mut order: Vec<_> = ids.iter().map(|&i| (i, 0, a[i])).collect();
        crate::legacy_tie_order::order_edges(&mut order, 2 * n.ilog2(), None);
        for (slot, item) in ids.iter_mut().zip(order) {
            *slot = item.0;
        }
    } else {
        ids.sort_by(|&i, &j| a[i].partial_cmp(&a[j]).unwrap());
    }
    let x: Vec<_> = ids.iter().map(|&i| a[i]).collect();
    let y: Vec<_> = ids.iter().map(|&i| b[i]).collect();
    let width = ((span * n as f64 + 1e-7) as usize).clamp(2, n);
    let step = delta * (x[n - 1] - x[0]);
    let mut rw = vec![1.; n];
    let mut weights = vec![0.; n];
    let mut curve = vec![0.; n];
    let mut budget = 250_000_000usize;
    for pass in 0..=iterations {
        let (mut left, mut prev, mut i) = (0, 0, 0);
        while i < n {
            budget = budget
                .checked_sub(width)
                .ok_or("Reduce the span or the number of LOWESS iterations")?;
            while left + width < n && x[i] - x[left] > x[left + width] - x[i] {
                left += 1;
            }
            curve[i] = estimate(&x, &y, &rw, &mut weights, left, width, i);
            for j in prev + 1..i {
                let u = (x[j] - x[prev]) / (x[i] - x[prev]);
                curve[j] = u * curve[i] + (1. - u) * curve[prev];
            }
            prev = i;
            while prev + 1 < n && x[prev + 1] == x[i] {
                prev += 1;
                curve[prev] = curve[i];
            }
            let mut next = prev + 1;
            while next < n && x[next] <= x[i] + step {
                next += 1;
            }
            i = (prev + 1).max(next - 1);
        }
        if pass == iterations {
            break;
        }
        let errors: Vec<_> = curve.iter().zip(&y).map(|(a, b)| (a - b).abs()).collect();
        let scale = robust_scale(&errors);
        if scale < 1e-7 * errors.iter().sum::<f64>() / (n as f64) {
            break;
        }
        for (w, &r) in rw.iter_mut().zip(&errors) {
            *w = if r <= 0.001 * scale {
                1.
            } else if r <= 0.999 * scale {
                (1. - (r / scale).powi(2)).powi(2)
            } else {
                0.
            };
        }
    }
    let mut result = vec![None; a.len()];
    for (i, v) in ids.into_iter().zip(curve) {
        if !v.is_finite() {
            return Err("Non-finite LOWESS estimate".into());
        }
        result[i] = Some(v);
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn chicago_matches_original_lowess() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap();
        let original: serde_json::Value = serde_json::from_slice(include_bytes!(
            "../../../tests/reference/chicago-legacy.json"
        ))
        .unwrap();
        let curve = fit(&ds, &["unemprt".into(), "medinc".into()], 0.2, 5, 0.02).unwrap();
        assert_eq!(curve.len(), 77);
        for (i, value) in curve.iter().enumerate() {
            assert!((value.unwrap() - original["lowess"][i].as_f64().unwrap()).abs() < 1e-7);
        }
    }
    #[test]
    fn preserve_ties_missing_and_source_order() {
        let ds = crate::csv::read(b"x,y\n3,7\n2,4\n1,3\n0,\n2,6\n", &Default::default()).unwrap();
        let curve = fit(&ds, &["x".into(), "y".into()], 0.5, 0, 0.02).unwrap();
        assert_eq!(curve, vec![Some(7.), Some(5.), Some(3.), None, Some(5.)]);
    }
}
