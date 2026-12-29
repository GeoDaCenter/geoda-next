//! One-predictor LOESS for the GeoDa distance plot. Match the 0.2 cell
//! fraction, bisquare updates and the 20 evaluation points in LoessPlotCanvas.
//! Fit in a coordinate system local to each knot to keep meters and miles
//! numerically interchangeable.
use super::Pair;

#[derive(Clone, Copy)]
struct Knot {
    x: f64,
    y: f64,
    slope: f64,
}

fn interior(x: &[Pair], leaf: usize, knots: &mut Vec<f64>) {
    if x.len() <= leaf || x.first().unwrap().d == x.last().unwrap().d {
        return;
    }
    let m = x.len().div_ceil(2);
    let Some(split) = (0..x.len())
        .flat_map(|j| [m + j, m.saturating_sub(j)])
        .find(|&k| k > 0 && k < x.len() && x[k - 1].d < x[k].d)
    else {
        return;
    };
    interior(&x[..split], leaf, knots);
    knots.push(x[split - 1].d);
    interior(&x[split..], leaf, knots);
}

fn local(pairs: &[Pair], rw: &[f64], x: f64, span: usize, degree: usize) -> Knot {
    // Find the consecutive nearest neighbors in the sorted sample.
    let (mut lo, mut hi) = (0, pairs.len() - span);
    while lo < hi {
        let m = (lo + hi) / 2;
        if x - pairs[m].d > pairs[m + span].d - x {
            lo = m + 1
        } else {
            hi = m
        }
    }
    let hi = lo + span;
    let h = (pairs[lo].d - x).abs().max((pairs[hi - 1].d - x).abs());
    let mut s = [0.; 5];
    let mut y = [0.; 3];
    for i in lo..hi {
        let u = if h > 0. { (pairs[i].d - x) / h } else { 0. };
        let mut a = (1. - u.abs().powi(3)).powi(3) * rw[i];
        for j in 0..=2 * degree {
            s[j] += a;
            if j <= degree {
                y[j] += a * pairs[i].y
            }
            a *= u;
        }
    }
    if s[0] <= 1e-25 {
        let mean = pairs[lo..hi].iter().map(|p| p.y).sum::<f64>() / span as f64;
        return Knot {
            x,
            y: mean,
            slope: 0.,
        };
    }
    // Eliminate the intercept first, then solve the centered 2x2
    // system. Ties may leave only a line or a constant identifiable.
    let a = s[2] - s[1] * s[1] / s[0];
    let b = s[3] - s[1] * s[2] / s[0];
    let c = s[4] - s[2] * s[2] / s[0];
    let t = y[1] - s[1] * y[0] / s[0];
    let z = y[2] - s[2] * y[0] / s[0];
    let det = a * c - b * b;
    let (linear, square) = if degree == 2 && det > 1e-13 * a * c && a > 0. && c > 0. {
        ((t * c - z * b) / det, (a * z - b * t) / det)
    } else if a > 1e-14 * s[0] {
        (t / a, 0.)
    } else {
        (0., 0.)
    };
    Knot {
        x,
        y: (y[0] - s[1] * linear - s[2] * square) / s[0],
        slope: if h > 0. { linear / h } else { 0. },
    }
}
fn predict(model: &[Knot], x: f64) -> f64 {
    let i = model.partition_point(|p| p.x < x).clamp(1, model.len() - 1);
    let (a, b) = (model[i - 1], model[i]);
    let width = b.x - a.x;
    let u = (x - a.x) / width;
    let v = 1. - u;
    a.y * v * v * (1. + 2. * u)
        + b.y * u * u * (1. + 2. * v)
        + width * u * v * (v * a.slope - u * b.slope)
}
fn update(pairs: &[Pair], model: &[Knot], rw: &mut [f64]) {
    for (p, w) in pairs.iter().zip(rw.iter_mut()) {
        *w = (p.y - predict(model, p.d)).abs();
    }
    let mid = rw.len() / 2;
    let mut sorted = rw.to_vec();
    let (left, v, _) = sorted.select_nth_unstable_by(mid, f64::total_cmp);
    let scale = if rw.len() % 2 == 0 {
        3. * (*v + left.iter().copied().fold(0., f64::max))
    } else {
        6. * *v
    };
    for w in rw {
        *w = if scale <= f64::MIN_POSITIVE || *w <= scale * 0.001 {
            1.
        } else if *w > scale * 0.999 {
            0.
        } else {
            (1. - (*w / scale).powi(2)).powi(2)
        };
    }
}

pub(super) fn fit(
    pairs: &[Pair],
    span: f64,
    degree: usize,
    robust: bool,
) -> Result<Vec<[f64; 2]>, String> {
    if !(0.01..=1.).contains(&span) || !(1..=2).contains(&degree) {
        return Err("Use a span from 0.01 to 1 and degree 1 or 2".into());
    }
    let n = pairs.len();
    let nf = (n as f64 * span) as usize;
    if nf < degree + 2 {
        return Err("Too few pairs for LOESS. Increase the span or distance".into());
    }
    let (min, max) = (pairs[0].d, pairs[n - 1].d);
    if max == min {
        return Err("LOESS needs distinct geographic distances".into());
    }
    let margin = (max - min) * 0.005;
    let mut knots = vec![min - margin];
    interior(pairs, ((n as f64 * span * 0.2) as usize).max(1), &mut knots);
    knots.push(max + margin);
    let mut rw = vec![1.; n];
    let mut model = vec![];
    for pass in 0..=if robust { 4 } else { 0 } {
        if pass > 0 {
            update(pairs, &model, &mut rw)
        }
        model = knots
            .iter()
            .map(|&x| local(pairs, &rw, x, nf, degree))
            .collect();
    }
    let mut result = vec![];
    for i in 0..20 {
        let x = min + ((max - min) / 20.) * i as f64;
        let y = predict(&model, x);
        if !y.is_finite() {
            return Err("The local fit is not finite".into());
        }
        result.push([x, y]);
    }
    Ok(result)
}
