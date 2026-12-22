//! Numeric classification shared by native and Wasm maps and the language
//! adapters. These functions have no knowledge of projects, UI or host buffers.

pub mod classic;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Method {
    Quantile(usize),
    Natural(usize),
    Equal(usize),
    Hinge15,
    Hinge30,
    Percentile,
    StdDev,
}

/// Calculate cut points on finite ascending values. Constant quantiles are
/// retained here. Each map decides whether to collapse its empty intervals.
pub fn breaks(method: Method, sorted: &[f64]) -> Result<Vec<f64>, String> {
    use Method::*;
    if sorted.is_empty() || sorted.iter().any(|v| !v.is_finite()) || !sorted.is_sorted() {
        return Err("Expected sorted finite values".into());
    }
    if let Natural(k) | Quantile(k) | Equal(k) = method {
        if !(2..=256).contains(&k) {
            return Err("Choose 2 to 256 classes".into());
        }
    }
    let (min, max) = (sorted[0], sorted[sorted.len() - 1]);
    let result: Vec<f64> = match method {
        Hinge15 => box_breaks(sorted, 1.5)?,
        Hinge30 => box_breaks(sorted, 3.)?,
        Equal(k) => (1..k)
            .map(|i| {
                let t = i as f64 / k as f64;
                // Interpolate without overflowing opposite-sign extremes.
                if min < 0. && max > 0. {
                    min * (1. - t) + max * t
                } else {
                    min + (max - min) * t
                }
            })
            .collect(),
        Percentile => [1, 10, 50, 90, 99]
            .into_iter()
            .map(|p| quantile(sorted, p, 100))
            .collect(),
        StdDev => {
            // Sample standard deviation (Bessel correction). Center first
            // to avoid subtracting two large, nearly equal squares.
            let mean = if min == max {
                min
            } else {
                sorted.iter().sum::<f64>() / sorted.len() as f64
            };
            let variance = sorted.iter().map(|v| (v - mean) * (v - mean)).sum::<f64>()
                / (sorted.len() - 1).max(1) as f64;
            let sd = variance.sqrt();
            (-2..=2).map(|j| mean + sd * j as f64).collect()
        }
        Quantile(k) => (1..k).map(|i| quantile(sorted, i, k)).collect(),
        Natural(k) => jenks(sorted, k)
            .into_iter()
            .map(|v| sorted[sorted.partition_point(|&x| x <= v)])
            .collect(),
    };
    if result.iter().any(|v| !v.is_finite()) {
        return Err("Classification outside supported numeric range".into());
    }
    Ok(result)
}

/// Gda::percentile (GenUtils.cpp) interpolates adjacent center ranks.
pub fn quantile(sorted: &[f64], i: usize, k: usize) -> f64 {
    let n = sorted.len();
    let q = 100. * i as f64 / k as f64;
    let step = 100. / n as f64;
    let j = (((q / step) + 0.5).floor() as usize).min(n);
    if j < n && q == step * (j as f64 + 0.5) {
        return sorted[j];
    }
    if j > 0 && q == step * (j as f64 - 0.5) {
        return sorted[j - 1];
    }
    if j == 0 {
        return sorted[0];
    }
    if j == n {
        return sorted[n - 1];
    }
    let p = step * (j as f64 - 0.5);
    let t = (n as f64 * ((q - p) / 100.)).clamp(0., 1.);
    let (a, b) = (sorted[j - 1], sorted[j]);
    if a < 0. && b > 0. {
        a * (1. - t) + b * t
    } else {
        a + t * (b - a)
    }
}

// HingeStats in GenUtils.cpp includes the middle observation in both halves.
pub fn box_breaks(sorted: &[f64], hinge: f64) -> Result<Vec<f64>, String> {
    if sorted.is_empty() {
        return Err("No finite box values".into());
    }
    let median = |s: &[f64]| s[(s.len() - 1) / 2].midpoint(s[s.len() / 2]);
    let q1 = median(&sorted[..sorted.len().div_ceil(2)]);
    let q3 = median(&sorted[sorted.len() / 2..]);
    let spread = hinge * (q3 - q1);
    let fences = vec![q1 - spread, q1, median(sorted), q3, q3 + spread];
    if !fences.iter().all(|v| v.is_finite()) {
        return Err("Box Map fence outside supported numeric range".into());
    }
    Ok(fences)
}

// Fisher-Jenks. Work on distinct values with their observation weights.
// Optimal last split indices are monotone for sorted 1-D squared distances,
// so each DP row takes O(m log m) for m distinct values, not O(m²).
#[derive(Default, Clone, Copy)]
struct Prefix {
    n: f64,
    sum: f64,
    squares: f64,
}
impl Prefix {
    fn sse(self, start: Self) -> f64 {
        let diff = self.sum - start.sum;
        (self.squares - start.squares - diff * diff / (self.n - start.n)).max(0.)
    }
}
fn optimize(
    prefix: &[Prefix],
    previous: &[f64],
    cost: &mut [f64],
    split: &mut [u32],
    ends: std::ops::Range<usize>,
    starts: std::ops::Range<usize>,
) {
    if ends.is_empty() {
        return;
    }
    let end = ends.start + ends.len() / 2;
    let mut best = starts.start;
    for start in starts.start..starts.end.min(end) {
        let next = previous[start] + prefix[end].sse(prefix[start]);
        if next < cost[end] {
            best = start;
            cost[end] = next;
        }
    }
    split[end] = best as u32;
    optimize(
        prefix,
        previous,
        cost,
        split,
        ends.start..end,
        starts.start..best + 1,
    );
    optimize(
        prefix,
        previous,
        cost,
        split,
        end + 1..ends.end,
        best..starts.end,
    );
}
pub fn jenks(sorted: &[f64], k: usize) -> Vec<f64> {
    if sorted.is_empty() || k < 2 {
        return Vec::new();
    }
    let mut unique = Vec::new();
    let mut prefix = vec![Prefix::default()];
    let scale = sorted[0].abs().max(sorted[sorted.len() - 1].abs());
    if scale == 0. {
        return vec![];
    }
    let center = sorted[sorted.len() / 2] / scale;
    for group in sorted.chunk_by(|a, b| a == b) {
        let mut p = *prefix.last().unwrap();
        let x = group[0] / scale - center;
        let weight = group.len() as f64;
        p.n += weight;
        p.sum += weight * x;
        p.squares += weight * x * x;
        prefix.push(p);
        unique.push(group[0]);
    }
    let m = unique.len();
    if m <= k {
        unique.pop();
        return unique;
    }
    let mut previous = vec![f64::INFINITY; m + 1];
    previous[0] = 0.;
    let mut splits = Vec::with_capacity(k);
    for groups in 1..=k {
        let mut cost = vec![f64::INFINITY; m + 1];
        let mut split = vec![0; m + 1];
        optimize(
            &prefix,
            &previous,
            &mut cost,
            &mut split,
            groups..m + 1,
            groups - 1..m,
        );
        splits.push(split);
        previous = cost;
    }
    let mut end = m;
    let mut cuts = Vec::with_capacity(k - 1);
    for split in splits[1..].iter().rev() {
        end = split[end] as usize;
        cuts.push(unique[end - 1]);
    }
    cuts.reverse();
    cuts
}
