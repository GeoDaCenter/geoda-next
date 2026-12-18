//! Multi-start K-means on the spectral coordinates. Keep every cluster
//! nonempty and compare results by the objective at the final means.
use super::{distance, Init, Options, Rows};

// Random initialization follows the C clustering library used by GeoDa.
// Include its attribution and permission notice with this adaptation.
/* The C clustering library.
* Copyright (C) 2002 Michiel Jan Laurens de Hoon.
*
* This library was written at the Laboratory of DNA Information Analysis,
* Human Genome Center, Institute of Medical Science, University of Tokyo,
* 4-6-1 Shirokanedai, Minato-ku, Tokyo 108-8639, Japan.
* Contact: mdehoon 'AT' gsc.riken.jp
*
* Permission to use, copy, modify, and distribute this software and its
* documentation with or without modifications and for any purpose and
* without fee is hereby granted, provided that any copyright notices
* appear in all copies and that both those copyright notices and this
* permission notice appear in supporting documentation, and that the
* names of the contributors or copyright holders not be used in
* advertising or publicity pertaining to distribution of the software
* without specific prior permission.
*
* THE CONTRIBUTORS AND COPYRIGHT HOLDERS OF THIS SOFTWARE DISCLAIM ALL
* WARRANTIES WITH REGARD TO THIS SOFTWARE, INCLUDING ALL IMPLIED
* WARRANTIES OF MERCHANTABILITY AND FITNESS, IN NO EVENT SHALL THE
* CONTRIBUTORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY SPECIAL, INDIRECT
* OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
* OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE
* OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE
* OR PERFORMANCE OF THIS SOFTWARE.
*

*/

struct Random(i64, i64);

impl Random {
    // The desktop GeoDa solver warms the user seed twice: first in
    // Spectral::kmeans, then in each pass of Algorithms/cluster.cpp.
    fn init(seed: u64, n: usize) -> Self {
        let seed = (seed % 2147483647) as i64;
        let first = (if seed == 0 { 123459876 } else { seed }) * 16807 % 2147483647;
        let mut rng = Self(first, first + n as i64);
        rng.warm(n);
        rng
    }
    fn warm(&mut self, n: usize) {
        for _ in 0..n {
            self.next();
        }
    }
    fn next(&mut self) -> f64 {
        self.0 = self.0 * 40014 % 2147483563;
        self.1 = self.1 * 40692 % 2147483399;
        let mut z = self.0 - self.1;
        if z < 1 {
            z += 2147483562;
        }
        z as f64 * (1. / 2147483563.)
    }
    // Binomial variate for GeoDa's random-partition option. Inversion for
    // small means, otherwise the BTPE proposal (Kachitvichyanukul & Schmeiser,
    // 1988). With n <= 1024 we can evaluate probability ratios directly.
    fn binomial(&mut self, n: usize, p: f64) -> usize {
        let q = 1. - p;
        let odds = p / q;
        let coeff = (n + 1) as f64 * odds;
        let np = n as f64 * p;
        if np < 30. {
            let mut mass = libm::exp(n as f64 * libm::log(q));
            let mut draw = self.next();
            for i in 0..n {
                if draw < mass {
                    return i;
                }
                draw -= mass;
                mass *= coeff / (i + 1) as f64 - odds;
            }
            return n;
        }
        let mean = np + p;
        let mode = mean.floor();
        let width = (2.195 * (np * q).sqrt() - 4.6 * q).floor() + 0.5;
        let center = mode + 0.5;
        let left = center - width;
        let right = center + width;
        let c = 0.134 + 20.5 / (15.3 + mode);
        let lambda = |x: f64| x * (1. + 0.5 * x);
        let l = lambda((mean - left) / (mean - left * p));
        let r = lambda((right - mean) / (right * q));
        let body = width * (1. + 2. * c);
        let left_tail = body + c / l;
        loop {
            let u = self.next() * (left_tail + c / r);
            let mut v = self.next();
            if u <= width {
                return (center - width * v + u) as usize;
            }
            let x = if u <= body {
                let x = left + (u - width) / c;
                v = v * c + 1. - (center - x).abs() / width;
                x
            } else if u <= left_tail {
                let x = left + libm::log(v) / l;
                v *= (u - body) * l;
                x
            } else {
                let x = right - libm::log(v) / r;
                v *= (u - left_tail) * r;
                x
            };
            let y = x.trunc();
            if y < 0. || y > n as f64 {
                continue;
            }
            let mut ratio = 1.;
            for i in mode as usize + 1..=y as usize {
                ratio *= coeff / i as f64 - odds;
            }
            for i in y as usize + 1..=mode as usize {
                ratio /= coeff / i as f64 - odds;
            }
            if v <= ratio {
                return y as usize;
            }
        }
    }
}

fn start(rows: &Rows, rng: &mut Random, o: &Options) -> Result<Vec<usize>, String> {
    let n = rows.len();
    let mut labels = vec![0; n];
    if o.init == Init::Random {
        let mut remaining = n - o.k;
        let mut offset = 0;
        for group in 0..o.k - 1 {
            let count = rng.binomial(remaining, 1. / (o.k - group) as f64);
            remaining -= count;
            labels[offset..offset + count + 1].fill(group);
            offset += count + 1;
        }
        labels[offset..].fill(o.k - 1);
        for i in 0..n {
            labels.swap(i, i + (rng.next() * (n - i) as f64) as usize)
        }
        return Ok(labels);
    }
    let first = (rng.next() * n as f64) as usize;
    let mut costs: Vec<_> = rows
        .iter()
        .map(|p| distance(p, &rows[first], &o.distance))
        .collect();
    for g in 1..o.k {
        let sum: f64 = costs.iter().sum();
        if !sum.is_finite() || sum <= 0. {
            return Err("Insufficient distinct spectral coordinates".into());
        }
        let mut best = f64::INFINITY;
        let mut next = first;
        // Greedy KMeans++ using the same number of local trials as GeoDa.
        for _ in 0..(2 + libm::log(o.k as f64) as usize) {
            let mut goal = rng.next() * sum;
            let mut index = first;
            for (i, &cost) in costs.iter().enumerate() {
                if cost <= 0. {
                    continue;
                }
                goal -= cost;
                index = i;
                if goal <= 0. {
                    break;
                }
            }
            let potential: f64 = rows
                .iter()
                .zip(&costs)
                .map(|(x, &p)| distance(x, &rows[index], &o.distance).min(p))
                .sum();
            if potential < best {
                best = potential;
                next = index;
            }
        }
        for (i, cost) in costs.iter_mut().enumerate() {
            let d = distance(&rows[i], &rows[next], &o.distance);
            if d < *cost {
                *cost = d;
                labels[i] = g;
            }
        }
    }
    Ok(labels)
}

fn centers(rows: &Rows, labels: &[usize], sizes: &[usize]) -> Rows {
    let k = sizes.len();
    let mut means = vec![vec![0.; k]; k];
    for (row, &label) in rows.iter().zip(labels) {
        for (v, &x) in means[label].iter_mut().zip(row) {
            *v += x;
        }
    }
    for (row, &n) in means.iter_mut().zip(sizes) {
        for v in row {
            *v /= n as f64;
        }
    }
    means
}

pub(super) fn fit(rows: &Rows, o: &Options) -> Result<(Vec<usize>, f64), String> {
    let n = rows.len();
    let seed = Random::init(o.seed, n).0;
    let mut best = (Vec::new(), f64::INFINITY);
    let mut work = 0_u64;
    for pass in 0..o.starts {
        let value = seed + pass as i64;
        let mut rng = Random(value, value);
        rng.warm(n);
        let mut labels = start(rows, &mut rng, o)?;
        let mut sizes = vec![0; o.k];
        for &id in &labels {
            sizes[id] += 1;
        }
        let mut previous = f64::INFINITY;
        for _ in 0..o.iterations {
            work += (n * o.k * o.k) as u64;
            if work > 500_000_000 {
                return Err("Iteration budget exceeded. Reduce reruns or clusters.".into());
            }
            let means = centers(rows, &labels, &sizes);
            let mut total = 0.;
            let mut moved = false;
            for (x, label) in rows.iter().zip(&mut labels) {
                if sizes[*label] == 1 {
                    continue;
                }
                let mut cost = distance(x, &means[*label], &o.distance);
                let mut next = *label;
                for (j, c) in means.iter().enumerate() {
                    if j == *label {
                        continue;
                    }
                    let d = distance(x, c, &o.distance);
                    if d < cost {
                        next = j;
                        cost = d;
                    }
                }
                if next != *label {
                    sizes[*label] -= 1;
                    sizes[next] += 1;
                    *label = next;
                    moved = true;
                }
                total += cost;
            }
            if !moved || total >= previous {
                break;
            }
            previous = total;
        }
        let means = centers(rows, &labels, &sizes);
        let score: f64 = rows
            .iter()
            .zip(&labels)
            .map(|(x, &g)| distance(x, &means[g], &o.distance))
            .sum();
        if score < best.1 {
            best = (labels, score);
        }
    }
    if !best.1.is_finite() {
        return Err("Non-finite objective. Adjust the affinity.".into());
    }
    Ok(best)
}
