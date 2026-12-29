//! Univariate Moran diagnostics. Match the single CPU range in GeoDa's
//! AbstractCoordinator, LisaCoordinator and RandomizationPanel. Sequencing is
//! part of the format: changing summation or pop order can break permutation ties.
use super::permutations::{draw, pseudo_p, Randik};
use crate::{dataset::Dataset, weights::Weights};
use serde::Serialize;

/// Global and row-level diagnostics for a single variable in dataset order.
#[derive(Clone, Debug, Serialize)]
pub struct Analysis {
    /// Missing values and islands have no numeric test result (JSON null).
    pub z: Vec<f64>,
    pub lag: Vec<f64>,
    pub local: Vec<f64>,
    pub p: Vec<f64>,
    /// 0 non-significant, 1 HH, 2 LL, 3 LH, 4 HL, 5 island, 6 missing.
    pub cluster: Vec<u8>,
    pub quadrant: Vec<u8>,
    /// Absolute p bands before applying alpha; 6 island, 7 missing.
    pub significance: Vec<u8>,
    pub moran: f64,
    pub global_p: f64,
    /// Raw counts before folding the smaller tail.
    pub exceed: Vec<usize>,
    pub global_le: usize,
    /// Deterministic fingerprints of all sampled slots, including draw order.
    pub local_hash: String,
    pub global_hash: String,
}

const OFFSET: u64 = 14695981039346656037;
fn extend(hash: u64, slot: usize) -> u64 {
    (hash ^ slot as u64).wrapping_mul(1099511628211)
}

fn cutoff(p: f64) -> u8 {
    if p <= 0.00001 {
        5
    } else if p <= 0.0001 {
        4
    } else if p <= 0.001 {
        3
    } else if p <= 0.01 {
        2
    } else if p <= 0.05 {
        1
    } else {
        0
    }
}

// LisaCoordinator::Calc uses strict signs and falls through to HH on
// either zero. Changing this to >= sign tests changes Guerry MainCty.
pub(crate) fn quadrant(z: f64, lag: f64) -> u8 {
    if z > 0. && lag < 0. {
        4
    } else if z < 0. && lag > 0. {
        3
    } else if z < 0. && lag < 0. {
        2
    } else {
        1
    }
}

/// Compute Moran's I, local clusters and significance for the linked views.
pub fn analyze(
    ds: &Dataset,
    w: &Weights,
    field: &str,
    permutations: usize,
    seed: u64,
    alpha: f64,
) -> Result<Analysis, String> {
    analyze_with_progress(ds, w, field, permutations, seed, alpha, |_, _| true)
}

/// Report completed rows and global permutations. Return `false` from the
/// callback to stop before publishing a partial analysis.
pub fn analyze_with_progress(
    ds: &Dataset,
    w: &Weights,
    field: &str,
    permutations: usize,
    seed: u64,
    alpha: f64,
    mut progress: impl FnMut(usize, usize) -> bool,
) -> Result<Analysis, String> {
    if !(9..=99999).contains(&permutations) {
        return Err("Choose 9 to 99999 permutations".into());
    }
    if !(alpha > 0. && alpha <= 0.05) {
        return Err("Choose a significance cutoff in (0, 0.05]".into());
    }
    let n = ds.keys.len();
    if w.keys != ds.keys || w.neighbors.len() != n {
        return Err("Weights row keys or order do not match this dataset".into());
    }
    let work = n + w.neighbors.iter().map(Vec::len).sum::<usize>();
    if work > 200_000_000 / permutations {
        return Err(
            "Permutation work limit exceeded. Reduce permutations or use sparser weights.".into(),
        );
    }
    let total = n + permutations;
    if !progress(0, total) {
        return Err("Cancelled".into());
    }

    // Standardize with the sample standard deviation over all observations
    // having data and at least one original neighbor. Drop missing neighbors
    // from each row before computing either observed or permuted lags.
    let mut z = ds.numeric(field);
    let undefined: Vec<bool> = (0..n)
        .map(|i| !z[i].is_finite() || w.neighbors[i].is_empty())
        .collect();
    let mut quadrant_codes: Vec<u8> = z
        .iter()
        .map(|v| if v.is_finite() { 5 } else { 6 })
        .collect();
    let eligible = undefined.iter().filter(|&&b| !b).count();
    if eligible < 2 {
        return Err("Need at least two observations with numeric values and neighbors".into());
    }
    let mean = z
        .iter()
        .zip(&undefined)
        .filter_map(|(&x, &u)| (!u).then_some(x))
        .sum::<f64>()
        / eligible as f64;
    let mut ss = 0.;
    for (v, &u) in z.iter_mut().zip(&undefined) {
        if u {
            *v = f64::NAN;
        } else {
            *v -= mean;
            ss += *v * *v;
        }
    }
    let sd = (ss / (eligible - 1) as f64).sqrt();
    if !sd.is_finite() || sd == 0. {
        return Err("Moran analysis requires a non-constant field with finite variance".into());
    }
    for v in &mut z {
        *v /= sd;
    }
    let neighbors: Vec<Vec<usize>> = w
        .neighbors
        .iter()
        .map(|row| row.iter().copied().filter(|&j| !undefined[j]).collect())
        .collect();
    let active: Vec<usize> = (0..n)
        .filter(|&i| !undefined[i] && !neighbors[i].is_empty())
        .collect();
    if active.len() < 2 {
        return Err("Too few observations remain after excluding missing neighbors".into());
    }
    let mut lag = vec![f64::NAN; n];
    let mut local = lag.clone();
    let mut sx = 0.;
    let mut sy = 0.;
    let mut sxx = 0.;
    let mut sxy = 0.;
    for &i in &active {
        let row = &neighbors[i];
        let x = z[i];
        let y = row.iter().map(|&j| z[j]).sum::<f64>() / row.len() as f64;
        lag[i] = y;
        local[i] = x * y;
        quadrant_codes[i] = quadrant(x, y);
        sx += x;
        sy += y;
        sxx += x * x;
        sxy += x * y;
    }
    // GeoDa's global observed statistic is the Moran scatterplot slope.
    let m = active.len() as f64;
    let variance = sxx / m - (sx / m) * (sx / m);
    if variance <= 0. {
        return Err("No variation among observations with neighbors".into());
    }
    let moran = (sxy / m - (sx / m) * (sy / m)) / variance;
    if !moran.is_finite() {
        return Err("Non-finite Moran slope".into());
    }

    // Local inference holds the focal value fixed and resamples its neighbors.
    let mut p = vec![f64::NAN; n];
    let mut cluster = quadrant_codes.clone();
    let mut significance: Vec<u8> = cluster
        .iter()
        .map(|&c| if c == 6 { 7 } else { 6 })
        .collect();
    let mut seen = vec![false; n];
    let mut sample = Vec::new();
    let mut exceed = vec![0; n];
    let mut local_hash = OFFSET;
    let mut counter = seed;
    let pool = neighbors.iter().filter(|r| !r.is_empty()).count();
    // A sparse graph with very few eligible candidates can require far
    // more draws than the accepted samples. Bound the rejection loop.
    let mut draws_left = 500_000_000usize;
    for (i, row) in neighbors.iter().enumerate() {
        if row.is_empty() {
            continue;
        }
        if row.len() >= pool {
            return Err("Too few eligible rows for conditional permutations".into());
        }
        for _ in 0..permutations {
            while sample.len() < row.len() {
                if draws_left == 0 {
                    return Err(
                        "Too many rejected draws. Reduce permutations or remove empty rows.".into(),
                    );
                }
                draws_left -= 1;
                let j = draw(counter, n);
                counter = counter.wrapping_add(1);
                if j != i && !seen[j] && !neighbors[j].is_empty() {
                    seen[j] = true;
                    sample.push(j);
                }
            }
            let mut sum = 0.;
            let mut count = 0;
            while let Some(j) = sample.pop() {
                local_hash = extend(local_hash, j);
                seen[j] = false;
                if !undefined[j] {
                    sum += z[j];
                    count += 1;
                }
            }
            if count > 0 {
                sum /= count as f64;
            }
            if sum * z[i] >= local[i] {
                exceed[i] += 1;
            }
        }
        if !undefined[i] {
            p[i] = pseudo_p(exceed[i], permutations);
            if p[i] > alpha {
                cluster[i] = 0;
            }
            significance[i] = cutoff(p[i]);
        }
        if !progress(i + 1, total) {
            return Err("Cancelled".into());
        }
    }

    // Global inference shuffles all defined values together.
    let mut rng = Randik::new(seed);
    let mut perm = vec![0; n];
    let mut keys = vec![0; n];
    let mut pos = vec![0; n];
    let mut global_hash = OFFSET;
    let mut global_le = 0;
    for trial in 0..permutations {
        rng.shuffle(&mut perm, &mut keys, &undefined, &mut pos);
        let mut sum = 0.;
        for &j in &perm {
            global_hash = extend(global_hash, j);
        }
        for &i in &active {
            let row = &neighbors[i];
            let lag = row.iter().map(|&j| z[perm[j]]).sum::<f64>() / row.len() as f64;
            sum += lag * z[perm[i]];
        }
        if sum / (m - 1.) <= moran {
            global_le += 1;
        }
        if !progress(n + trial + 1, total) {
            return Err("Cancelled".into());
        }
    }
    for i in 0..n {
        if lag[i].is_nan() {
            z[i] = f64::NAN;
        }
    }
    Ok(Analysis {
        z,
        lag,
        local,
        p,
        cluster,
        quadrant: quadrant_codes,
        significance,
        moran,
        global_p: pseudo_p(global_le, permutations),
        exceed,
        global_le,
        local_hash: format!("{local_hash:016x}"),
        global_hash: format!("{global_hash:016x}"),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{csv, weights::Contiguity};
    #[test]
    fn guerry_queen() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Guerry.geojson"))
            .unwrap();
        let w = Weights::build(&ds, Contiguity::Queen).unwrap();
        let a = analyze(&ds, &w, "Litercy", 999, 12345, 0.05).unwrap();
        assert!((a.moran - 0.7176052628091361).abs() < 1e-14);
        assert!((a.local.iter().sum::<f64>() / 84. - a.moran).abs() < 1e-14);
        assert_eq!(a.global_hash, "8af080e373978761");
        assert_eq!(a.global_le, 999);
        assert_eq!(a.global_p, 0.001);
        assert_eq!(a.z.len(), 85);
        let mut f = [0; 7];
        for &c in &a.cluster {
            f[c as usize] += 1;
        }
        // Pinned to GeoDa's single CPU range, LIFO samples, seed 12345.
        assert_eq!(a.local_hash, "11bcd960a32ec5a8");
        assert_eq!(f, [47, 18, 20, 0, 0, 0, 0]);
        assert_eq!(&a.exceed[..5], &[738, 9, 7, 341, 454]);
        assert_eq!(&a.p[..5], &[0.262, 0.01, 0.008, 0.342, 0.455]);

        // A variable with many ties exercises the comparison direction;
        // the global pseudo-p is well above the minimum attainable value.
        let tied = analyze(&ds, &w, "MainCty", 999, 12345, 0.05).unwrap();
        assert!((tied.moran - 0.027142857142857121).abs() < 1e-14);
        assert_eq!(tied.global_le, 711);
        assert_eq!(tied.global_p, 0.289);
        assert_eq!(&tied.p[..5], &[0.001, 0.001, 0.001, 0.253, 0.254]);
        let mut f = [0; 7];
        for &c in &tied.cluster {
            f[c as usize] += 1;
        }
        assert_eq!(f, [18, 65, 0, 1, 1, 0, 0]);
    }

    #[test]
    fn legacy_rng_sequences() {
        // Pinned from Gda::ThomasWangHashDouble and ShapeOperations/Randik.cpp.
        let seq: Vec<_> = (12345..12355).map(|key| draw(key, 85)).collect();
        assert_eq!(seq, [35, 68, 14, 43, 72, 18, 47, 76, 50, 2]);
        let mut rng = Randik::new(12345);
        let mut slots = [0; 85];
        let mut keys = [0; 85];
        let mut pos = [0; 85];
        let mut undefined = [false; 85];
        for i in [0, 6, 19, 57] {
            undefined[i] = true;
        }
        let mut hash = OFFSET;
        for _ in 0..999 {
            rng.shuffle(&mut slots, &mut keys, &undefined, &mut pos);
            for (i, &s) in slots.iter().enumerate() {
                if undefined[i] {
                    assert_eq!(s, i);
                }
                hash = extend(hash, s);
            }
        }
        assert_eq!(hash, 0xdd894d5f95711ec5);
    }

    #[test]
    fn smaller_tail_and_inclusive_cutoffs() {
        for (c, t) in [(1, 0.05), (2, 0.01), (3, 0.001), (4, 0.0001), (5, 0.00001)] {
            assert_eq!(cutoff(t), c);
            assert_eq!(cutoff(t + 1e-12), c - 1);
        }
        assert_eq!(pseudo_p(49, 999), 0.05);
        assert_eq!(pseudo_p(950, 999), 0.05);
        assert_eq!(pseudo_p(0, 999), 0.001);
        assert_eq!(pseudo_p(999, 999), 0.001);
        assert_eq!(quadrant(0., -1.), 1);
        assert_eq!(quadrant(1., -1.), 4);
        assert_eq!(quadrant(-1., 1.), 3);
        assert_eq!(quadrant(-1., -1.), 2);
    }

    #[test]
    fn missing_and_islands_do_not_affect_sample_moments() {
        let ds = csv::read(b"x,y\n1,2\n2,3\n3,4\n,5\n1000,6\n", &Default::default()).unwrap();
        let w = Weights {
            numeric: None,
            keys: ds.keys.clone(),
            neighbors: vec![vec![1, 3], vec![0, 2], vec![1], vec![0], vec![]],
        };
        let a = analyze(&ds, &w, "x", 99, 12345, 0.05).unwrap();
        assert_eq!(&a.z[..3], &[-1., 0., 1.]);
        assert_eq!(&a.lag[..3], &[0.; 3]);
        assert_eq!(&a.cluster[3..], &[6, 5]);
        assert_eq!(&a.significance[3..], &[7, 6]);
        assert_eq!(a.moran, 0.);
        assert_eq!(a.exceed[1], 99);
        assert_eq!(a.p[1], 0.01);
        assert_eq!(a.cluster[1], 1);
        let serialized = serde_json::to_value(a).unwrap();
        for field in ["z", "lag", "local", "p"] {
            assert!(serialized[field][3].is_null() && serialized[field][4].is_null());
        }
        let strict = analyze(&ds, &w, "x", 99, 12345, 0.001).unwrap();
        assert_eq!(strict.cluster[1], 0);
    }

    #[test]
    fn reject_bad_inputs_and_cancel() {
        let ds = csv::read(b"x,y\n1,1\n2,1\n3,1\n", &Default::default()).unwrap();
        let mut w = Weights {
            numeric: None,
            keys: ds.keys.clone(),
            neighbors: vec![vec![1], vec![0, 2], vec![1]],
        };
        for (field, perms, alpha) in [
            ("x", 0, 0.05),
            ("x", 100000, 0.05),
            ("x", 99, f64::NAN),
            ("y", 99, 0.01),
            ("unknown", 99, 0.01),
        ] {
            assert!(analyze(&ds, &w, field, perms, 1, alpha).is_err());
        }
        for stop in [0, 2, 9] {
            assert_eq!(
                analyze_with_progress(&ds, &w, "x", 99, 1, 0.05, |done, _| done < stop)
                    .unwrap_err(),
                "Cancelled"
            );
        }
        w.keys.swap(0, 1);
        assert!(analyze(&ds, &w, "x", 99, 1, 0.05).is_err());
    }
}
