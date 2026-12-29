//! Unweighted, complete-case inputs only. Preserve source slots in every
//! partition. Labels are canonicalized by the first source row of a cluster.
use crate::dataset::Dataset;
use serde_json::{json, Value};
pub(crate) mod hierarchy;
pub(crate) mod partition;
pub(crate) mod spatial_clustering;
pub(crate) mod regionalization;
pub(crate) mod partition_validation;
pub(crate) mod density;
mod index;
mod lloyd;
mod ward;
use lloyd::kmeans;
use ward::ward;

type Rows = Vec<Vec<f64>>;
const STARTS: usize = 150;
const ITERATIONS: usize = 1000;

fn squared(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| (x - y) * (x - y)).sum()
}

// Fixed width integer arithmetic keeps bootstrap choices identical on Wasm.
pub(crate) fn uniform(seed: &mut u64) -> f64 {
    *seed = seed.wrapping_add(0x9e3779b97f4a7c15);
    let mut x = *seed;
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d049bb133111eb);
    ((x ^ (x >> 31)) >> 11) as f64 / 9007199254740992.0
}

fn initialize(rows: &Rows, k: usize, seed: &mut u64) -> Result<Rows, String> {
    let mut next = (uniform(seed) * rows.len() as f64) as usize;
    let mut centers = Vec::new();
    let mut distances = vec![f64::INFINITY; rows.len()];
    for step in 0..k {
        centers.push(rows[next].clone());
        if step + 1 == k {
            break;
        }
        for (d, row) in distances.iter_mut().zip(rows) {
            *d = d.min(squared(row, &rows[next]));
        }
        let total = distances.iter().sum::<f64>();
        if total == 0. {
            return Err("Fewer distinct observations than clusters".into());
        }
        let mut draw = uniform(seed) * total;
        // On a rounded upper endpoint choose the last positive mass.
        for (i, &weight) in distances.iter().enumerate() {
            if weight == 0. {
                continue;
            }
            next = i;
            draw -= weight;
            if draw < 0. {
                break;
            }
        }
    }
    Ok(centers)
}

pub(crate) fn means(rows: &Rows, groups: &[usize], k: usize) -> (Rows, Vec<usize>) {
    let mut centers = vec![vec![0.; rows[0].len()]; k];
    let mut sizes = vec![0; k];
    for (row, &g) in rows.iter().zip(groups) {
        sizes[g] += 1;
        for (c, v) in centers[g].iter_mut().zip(row) {
            *c += v;
        }
    }
    for (c, &s) in centers.iter_mut().zip(&sizes) {
        if s > 0 {
            for v in c {
                *v /= s as f64;
            }
        }
    }
    (centers, sizes)
}

type Merge = (usize, usize, f64);

pub fn fit(ds: &Dataset, method: &str, x: &[String], k: usize, seed: u64) -> Result<Value, String> {
    let n = ds.keys.len();
    if !matches!(method, "kmeans" | "ward") {
        return Err("Expected kmeans or ward".into());
    }
    if k < 2 || k > n || k > 20 {
        return Err("Choose 2–20 clusters, no more than the number of rows".into());
    }
    if x.is_empty() || x.len() > 32 || x.iter().enumerate().any(|(i, col)| x[..i].contains(col)) {
        return Err("Choose 1–32 distinct numeric variables".into());
    }
    if n > 1_000_000 / x.len() {
        return Err("Use at most 1 million clustering cells".into());
    }
    let mut z = vec![Vec::with_capacity(x.len()); n];
    let mut offsets = Vec::new();
    let mut scales = Vec::new();
    for name in x {
        let col = ds.numeric(name);
        if col.iter().any(|v| !v.is_finite()) {
            return Err(format!("Expected complete numeric values in {name}"));
        }
        let offset = col[0] + col.iter().map(|v| v - col[0]).sum::<f64>() / n as f64;
        let scale = (col.iter().map(|v| (v - offset).powi(2)).sum::<f64>() / (n - 1) as f64).sqrt();
        if scale == 0. || !scale.is_finite() {
            return Err(format!(
                "Cannot standardize {name}. Check variation and range."
            ));
        }
        for (row, value) in z.iter_mut().zip(col) {
            row.push((value - offset) / scale);
        }
        offsets.push(offset);
        scales.push(scale);
    }
    let (mut labels, merges) = if method == "ward" {
        ward(&z, k)
    } else {
        (kmeans(&z, k, seed)?, vec![])
    };
    let mut canonical = vec![None; 2 * n];
    let mut seen = 0;
    for g in &mut labels {
        *g = *canonical[*g].get_or_insert_with(|| {
            seen += 1;
            seen - 1
        });
    }
    if seen != k {
        return Err("Unexpected empty cluster".into());
    }
    let (mut centers, sizes) = means(&z, &labels, k);
    let mut groups = vec![0.; k];
    let mut total = 0.;
    for (row, g) in z.iter().zip(&mut labels) {
        total += row.iter().map(|v| v * v).sum::<f64>();
        groups[*g] += squared(row, &centers[*g]);
        *g += 1;
    }
    let within = groups.iter().sum::<f64>();
    let between = total - within;
    for center in &mut centers {
        for (i, c) in center.iter_mut().enumerate() {
            *c = *c * scales[i] + offsets[i];
        }
    }
    Ok(json!({
        "model":method,"n":n,"x":x,"k":k,
        "seed":(method=="kmeans").then_some(seed),
        "starts":(method=="kmeans").then_some(STARTS),
        "max_iterations":(method=="kmeans").then_some(ITERATIONS),
        "labels":labels,"sizes":sizes,"centers":centers,"groups":groups,
        "within":within,"total":total,"between":between,"ratio":between/total,
        "merges":merges
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn data() -> Dataset {
        crate::csv::read(
            b"x,y,z\n0,10,2\n10,40,2\n1,13,2\n11,43,2\n",
            &Default::default(),
        )
        .unwrap()
    }
    #[test]
    fn known_partition_and_objective() {
        let ds = data();
        for method in ["kmeans", "ward"] {
            let result = fit(&ds, method, &["x".into(), "y".into()], 2, 12345).unwrap();
            assert_eq!(result["labels"], json!([1, 2, 1, 2]));
            assert_eq!(result["sizes"], json!([2, 2]));
            assert!((result["total"].as_f64().unwrap() - 6.).abs() < 1e-12);
            assert!((result["ratio"].as_f64().unwrap() - 100. / 101.).abs() < 1e-12);
            assert!((result["centers"][0][0].as_f64().unwrap() - 0.5).abs() < 1e-12);
            if method == "ward" {
                let gain = result["merges"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|m| m[2].as_f64().unwrap() / 2.)
                    .sum::<f64>();
                assert!((gain - 6.).abs() < 1e-12);
            }
        }
    }
    #[test]
    fn same_seed_same_source_slots() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
        let x = ["Litercy".into(), "Crm_prs".into()];
        let a = fit(&ds, "kmeans", &x, 4, 12345).unwrap();
        assert_eq!(a, fit(&ds, "kmeans", &x, 4, 12345).unwrap());
        assert_eq!(
            a["sizes"]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| v.as_u64().unwrap())
                .sum::<u64>(),
            85
        );
    }
    #[test]
    fn invalid_input() {
        let ds = data();
        for (method, cols, k) in [
            ("ward", vec!["z"], 2),
            ("kmeans", vec!["x"], 5),
            ("ward", vec!["x"], 1),
            ("kmeans", vec!["y", "y"], 2),
            ("kmeans", vec!["unknown"], 2),
        ] {
            assert!(fit(
                &ds,
                method,
                &cols.into_iter().map(String::from).collect::<Vec<_>>(),
                k,
                1
            )
            .is_err());
        }
        let ds = crate::csv::read(b"x\n0\n0\n1\n1\n", &Default::default()).unwrap();
        assert!(fit(&ds, "kmeans", &["x".into()], 3, 1).is_err());
    }
}
