//! Vol. I, §§13.4–13.5.2.1. Sparse moments on the *same* induced graph
//! as the Moran scatter. Keep three extreme edges and aggregate by sign.
//! Directed endpoints need only ten bits per observation, even for dense weights.
use serde_json::{json, Value};

fn approximation(i: f64, expected: f64, second: f64) -> Value {
    let var = second - expected * expected;
    if !var.is_finite() || var <= 64. * f64::EPSILON * second.abs().max(expected * expected) {
        return Value::Null;
    }
    let sd = var.sqrt();
    let z = (i - expected) / sd;
    let p = libm::erfc(z.abs() / std::f64::consts::SQRT_2);
    json!({"variance":var,"sd":sd,"z":z,"twoSided":p,"lower":if z<=0. {p/2.}else{1.-p/2.},"upper":if z>=0. {p/2.}else{1.-p/2.}})
}

pub(super) fn report(
    raw: &[f64],
    neighbors: &[Vec<usize>],
    missing: &[bool],
) -> Result<Value, String> {
    let count = missing.iter().filter(|&&m| !m).count();
    if count < 4 {
        return Err(
            "Analytical inference requires four or more valid observations with neighbors.".into(),
        );
    }
    let n = count as f64;
    let mut z = raw.to_vec();
    super::standardize(&mut z, missing)?;
    let mut rows = Vec::with_capacity(raw.len());
    for (i, row) in neighbors.iter().enumerate() {
        let mut valid = Vec::new();
        if !missing[i] {
            for &j in row {
                if j >= raw.len() || i == j {
                    return Err("Choose weights without self-neighbors.".into());
                }
                if !missing[j] {
                    valid.push(j);
                }
            }
            if valid.is_empty() {
                return Err("An observation lost every neighbor to missing values. Filter missing data before analytical inference.".into());
            }
            valid.sort_unstable();
            if valid.windows(2).any(|a| a[0] == a[1]) {
                return Err("Duplicate neighbor in weights.".into());
            }
        }
        rows.push(valid);
    }
    let mut columns = vec![0.; raw.len()];
    let (mut cross, mut diffs, mut absolute, mut s1) = (0., 0., 0., 0.);
    // Rows are HH, LL, HL, LH and pairs with either endpoint at the mean.
    // A directed incidence bit in each half distinguishes sources and targets.
    let mut incidence = vec![0u16; raw.len()];
    let mut totals = [[0.; 4]; 5];
    let mut links = [0usize; 5];
    let mut extreme = [(f64::NEG_INFINITY, 0, 0); 3];
    for (i, row) in rows.iter().enumerate() {
        if row.is_empty() {
            continue;
        }
        let w = 1. / row.len() as f64;
        for &j in row {
            columns[j] += w;
            let reverse = if rows[j].binary_search(&i).is_ok() {
                1. / rows[j].len() as f64
            } else {
                0.
            };
            s1 += w * (w + reverse);
            let product = z[i] * z[j];
            let gap = (raw[i] - raw[j]).abs();
            cross += w * product;
            let difference = (z[i] - z[j]).powi(2);
            diffs += w * difference;
            let group = if z[i] == 0. || z[j] == 0. {
                4
            } else {
                match (z[i] > 0., z[j] > 0.) {
                    (true, true) => 0,
                    (false, false) => 1,
                    (true, false) => 2,
                    (false, true) => 3,
                }
            };
            links[group] += 1;
            incidence[i] |= 1 << group;
            incidence[j] |= 1 << (group + 5);
            for (sum, term) in totals[group].iter_mut().zip([1., product, difference, gap]) {
                *sum += w * term;
            }
            absolute += w * gap;
            for (record, val) in extreme.iter_mut().zip([product, -product, gap]) {
                if val > record.0 {
                    *record = (val, i, j);
                }
            }
        }
    }
    let s0 = n;
    let s2 = columns
        .iter()
        .zip(missing)
        .filter(|(_, m)| !**m)
        .map(|(c, _)| (1. + c).powi(2))
        .sum::<f64>();
    let ss = z
        .iter()
        .filter(|v| v.is_finite())
        .map(|v| v * v)
        .sum::<f64>();
    let b2 = n * z
        .iter()
        .filter(|v| v.is_finite())
        .map(|v| v.powi(4))
        .sum::<f64>()
        / (ss * ss);
    let i = cross / ss;
    let c = diffs * (n - 1.) / (2. * s0 * ss);
    let expected = -1. / (n - 1.);
    let sq = s0 * s0;
    let normal = (n * n * s1 - n * s2 + 3. * sq) / (sq * (n * n - 1.));
    let random = (n * ((n * n - 3. * n + 3.) * s1 - n * s2 + 3. * sq)
        - b2 * ((n * n - n) * s1 - 2. * n * s2 + 6. * sq))
        / ((n - 1.) * (n - 2.) * (n - 3.) * sq);
    let signs: Vec<_> = totals
        .into_iter()
        .enumerate()
        .map(|(k, [weight, prod, squared, gap])| {
            json!({"links":links[k],"weight":weight,"moran":prod/ss,
         "geary":squared*(n-1.)/(2.*s0*ss),"gap":gap/s0})
        })
        .collect();
    let pairs=extreme.map(|(_,a,b)|json!({"slots":[a,b],"values":[raw[a],raw[b]],"product":z[a]*z[b],"gap":(raw[a]-raw[b]).abs(),"weight":1./rows[a].len() as f64}));
    Ok(
        json!({"n":count,"s0":s0,"s1":s1,"s2":s2,"b2":b2,"i":i,"c":c,
        "meanGap":absolute/s0,"expected":expected,"pairs":pairs,"incidence":incidence,"signs":signs,
        "normal":approximation(i,expected,normal),"random":approximation(i,expected,random)}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    fn enumerate(x: &mut [f64], k: usize, w: &[Vec<usize>], out: &mut Vec<f64>) {
        if k == x.len() {
            let mean = x.iter().sum::<f64>() / x.len() as f64;
            let v = x.iter().map(|v| v - mean).collect::<Vec<_>>();
            out.push(
                w.iter()
                    .enumerate()
                    .map(|(i, r)| v[i] * r.iter().map(|&j| v[j]).sum::<f64>() / r.len() as f64)
                    .sum::<f64>()
                    / v.iter().map(|a| a * a).sum::<f64>(),
            );
            return;
        }
        for j in k..x.len() {
            x.swap(k, j);
            enumerate(x, k + 1, w, out);
            x.swap(k, j);
        }
    }
    #[test]
    fn asymmetric_random_moments() {
        let w = [vec![2, 1], vec![2], vec![4, 3, 0], vec![0], vec![1, 3]];
        let mut x = [-4., 3., 1., 7., 0.];
        let mut all = Vec::new();
        enumerate(&mut x, 0, &w, &mut all);
        assert_eq!(all.len(), 120);
        let r = report(&x, &w, &[false; 5]).unwrap();
        let e = all.iter().sum::<f64>() / 120.;
        let v = all.iter().map(|x| (x - e).powi(2)).sum::<f64>() / 120.;
        assert!((e - r["expected"].as_f64().unwrap()).abs() < 1e-14);
        assert!((v - r["random"]["variance"].as_f64().unwrap()).abs() < 1e-14);
        assert!((all[0] - r["i"].as_f64().unwrap()).abs() < 1e-14);
    }
    #[test]
    fn signed_pairs_with_mean_and_missing() {
        let raw = [-3., -1., 0., 4., 77.];
        let rows = vec![vec![1, 2, 4], vec![3], vec![0], vec![1, 0], vec![3]];
        let r = report(&raw, &rows, &[false, false, false, false, true]).unwrap();
        let groups = r["signs"].as_array().unwrap();
        assert_eq!(
            groups
                .iter()
                .map(|s| s["links"].as_u64().unwrap())
                .collect::<Vec<_>>(),
            [0, 1, 2, 1, 2]
        );
        assert_eq!(r["incidence"][4], 0);
        assert_eq!(r["incidence"][3], 4 + (8 << 5));
        for (k, total) in [
            ("weight", "s0"),
            ("moran", "i"),
            ("geary", "c"),
            ("gap", "meanGap"),
        ] {
            let s = groups.iter().map(|v| v[k].as_f64().unwrap()).sum::<f64>();
            assert!((s - r[total].as_f64().unwrap()).abs() < 1e-12);
        }
    }
    #[test]
    fn non_identifiable() {
        let w = [vec![1, 2, 3], vec![0, 2, 3], vec![1, 3, 0], vec![0, 1, 2]];
        let x = [1., 2., 3., 4.];
        let r = report(&x, &w, &[false; 4]).unwrap();
        assert!(r["normal"].is_null() && r["random"].is_null());
        assert!(report(&x, &w, &[true, false, false, false]).is_err());
        assert!(report(&[3.; 4], &w, &[false; 4]).is_err());
        let mut diag = w;
        diag[0].push(0);
        assert!(report(&x, &diag, &[false; 4]).is_err());
    }
}
