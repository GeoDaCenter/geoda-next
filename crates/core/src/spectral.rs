//! GeoDa's normalized spectral embedding, followed by seeded multi-start
//! K-means. All row positions remain indices into the source dataset.
use crate::dataset::Dataset;
use serde::Deserialize;
use serde_json::{json, Value};

type Rows = Vec<Vec<f64>>;
mod eigen;
mod partition;

#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Affinity {
    Knn,
    Mutual,
    Gaussian,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Transform {
    Zscore,
    Raw,
    Demean,
    Range,
    Mad,
    Adjust,
}

#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Distance {
    Euclidean,
    Manhattan,
}

#[derive(Deserialize, PartialEq)]
enum Init {
    #[serde(rename = "kmeans++")]
    Plus,
    #[serde(rename = "random")]
    Random,
}

#[derive(Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Options {
    k: usize,
    affinity: Affinity,
    neighbors: usize,
    sigma: f64,
    transform: Transform,
    init: Init,
    starts: usize,
    iterations: usize,
    distance: Distance,
    seed: u64,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            k: 3,
            affinity: Affinity::Knn,
            neighbors: 8,
            sigma: 1.,
            transform: Transform::Zscore,
            init: Init::Plus,
            starts: 150,
            iterations: 300,
            distance: Distance::Euclidean,
            seed: 12345,
        }
    }
}

fn distance(x: &[f64], y: &[f64], metric: &Distance) -> f64 {
    match metric {
        Distance::Euclidean => x.iter().zip(y).map(|(a, b)| (a - b) * (a - b)).sum(),
        Distance::Manhattan => x.iter().zip(y).map(|(a, b)| (a - b).abs()).sum(),
    }
}

pub(crate) fn transform(ds: &Dataset, fields: &[String], mode: &Transform) -> Result<Rows, String> {
    let n = ds.keys.len();
    if fields.is_empty()
        || fields.len() > 32
        || fields
            .iter()
            .enumerate()
            .any(|(i, f)| fields[..i].contains(f))
    {
        return Err("Choose 1–32 distinct numeric variables".into());
    }
    let mut rows = vec![Vec::with_capacity(fields.len()); n];
    for f in fields {
        let col = ds.numeric(f);
        if col.len() != n || col.iter().any(|v| !v.is_finite()) {
            return Err(format!("Choose a complete numeric column for {f}"));
        }
        let mean = col.iter().sum::<f64>() / n as f64;
        let (offset, scale) = match mode {
            Transform::Zscore => (
                mean,
                (col.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / (n - 1) as f64).sqrt(),
            ),
            Transform::Mad => (
                mean,
                col.iter().map(|v| (v - mean).abs()).sum::<f64>() / n as f64,
            ),
            Transform::Raw => (0., 1.),
            Transform::Demean => (mean, 1.),
            Transform::Range | Transform::Adjust => {
                let min = col.iter().copied().fold(f64::INFINITY, f64::min);
                let max = col.iter().copied().fold(f64::NEG_INFINITY, f64::max);
                (
                    if matches!(mode, Transform::Range) {
                        min
                    } else {
                        0.
                    },
                    max - min,
                )
            }
        };
        if scale <= 0. || !scale.is_finite() {
            return Err(format!("Cannot scale {f}. Check variation and range."));
        }
        for (r, v) in rows.iter_mut().zip(col) {
            r.push((v - offset) / scale)
        }
    }
    Ok(rows)
}

fn affinity(rows: &Rows, o: &Options) -> Result<Rows, String> {
    let n = rows.len();
    let mut a = vec![vec![0.; n]; n];
    // As in SpectralClusteringDlg, input affinities are Euclidean.
    // The distance menu applies to K-means in the embedding.
    for i in 0..n {
        for j in 0..i {
            let d = distance(&rows[i], &rows[j], &Distance::Euclidean);
            if !d.is_finite() {
                return Err("Pairwise distance overflow. Standardize first.".into());
            }
            let v = if o.affinity == Affinity::Gaussian {
                libm::exp(-d / (2. * o.sigma * o.sigma))
            } else {
                d
            };
            a[i][j] = v;
            a[j][i] = v;
        }
    }
    if o.affinity != Affinity::Gaussian {
        for (i, row) in a.iter_mut().enumerate() {
            let mut order: Vec<_> = (0..n).filter(|&j| i != j).collect();
            order.sort_by(|&x, &y| row[x].total_cmp(&row[y]));
            row.fill(0.);
            for &j in &order[..o.neighbors] {
                row[j] = 1.;
            }
        }
        for i in 0..n {
            for j in 0..i {
                let v = if o.affinity == Affinity::Mutual {
                    a[i][j] * a[j][i]
                } else {
                    (a[i][j] + a[j][i]) * 0.5
                };
                a[i][j] = v;
                a[j][i] = v;
            }
        }
    }
    Ok(a)
}

pub fn run(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    let o: Options =
        serde_json::from_value(options.clone()).map_err(|e| format!("Spectral settings: {e}"))?;
    let n = ds.keys.len();
    if !(2..=1024).contains(&n) {
        return Err("Dense spectral clustering requires 2–1,024 rows".into());
    }
    if !(2..=20.min(n)).contains(&o.k) {
        return Err("Choose 2–20 clusters, no more than the number of rows".into());
    }
    if o.affinity != Affinity::Gaussian && !(1..n).contains(&o.neighbors) {
        return Err("Neighbors must be between 1 and the number of rows minus one".into());
    }
    if o.affinity == Affinity::Gaussian && (!(2. * o.sigma * o.sigma).is_normal() || o.sigma <= 0.)
    {
        return Err("Use a positive finite Gaussian sigma".into());
    }
    if !(1..=1000).contains(&o.starts)
        || !(1..=10000).contains(&o.iterations)
        || o.seed > 9007199254740991
    {
        return Err(
            "Choose 1–1,000 starts, 1–10,000 iterations and a nonnegative safe integer seed".into(),
        );
    }
    let a = affinity(&transform(ds, x, &o.transform)?, &o)?;
    let degrees: Vec<f64> = a.iter().map(|r| r.iter().sum()).collect();
    let isolates = degrees.iter().filter(|&&v| v == 0.).count();
    if degrees.iter().any(|&v| v > 0. && v < 1e-200)
        || isolates == n
        || (o.affinity == Affinity::Gaussian && isolates > 0)
    {
        return Err("Insufficient affinity. Increase sigma or the number of neighbors.".into());
    }
    let inv: Vec<_> = degrees
        .iter()
        .map(|&v| if v > 0. { 1. / v.sqrt() } else { 1. })
        .collect();
    // Diagonal is 1 even for isolates, matching GeoDa's ARPACK path.
    let mut laplacian = vec![vec![0.; n]; n];
    for i in 0..n {
        laplacian[i][i] = 1.;
        for j in 0..i {
            let v = -a[i][j] * inv[i] * inv[j];
            laplacian[i][j] = v;
            laplacian[j][i] = v;
        }
    }
    let (eigenvalues, mut vectors) = eigen::smallest(laplacian, o.k)?;
    // Include the constant mode, apply D^-1/2, do not unit-normalize rows.
    for (row, scale) in vectors.iter_mut().zip(inv) {
        for v in row {
            *v *= scale;
        }
    }
    let (labels, within) = partition::fit(&vectors, &o)?;
    let mut groups = vec![Vec::new(); o.k];
    let mut ids = vec![None; o.k];
    let mut seen = 0;
    let mut values = vec![0; n];
    for (i, &label) in labels.iter().enumerate() {
        let g = *ids[label].get_or_insert_with(|| {
            seen += 1;
            seen - 1
        });
        groups[g].push(i);
    }
    if seen != o.k {
        return Err("Could not form the requested number of clusters".into());
    }
    // SpectralClusteringDlg::Run numbers the largest group first.
    groups.sort_by_key(|g| std::cmp::Reverse(g.len()));
    for (id, members) in groups.iter().enumerate() {
        for &i in members {
            values[i] = id + 1;
        }
    }
    let sizes: Vec<_> = groups.iter().map(Vec::len).collect();
    let ncut: f64 = groups
        .iter()
        .map(|group| {
            let volume: f64 = group.iter().map(|&i| degrees[i]).sum();
            if volume == 0. {
                return 0.;
            }
            let cut: f64 = group
                .iter()
                .map(|&i| {
                    a[i].iter()
                        .enumerate()
                        .filter(|(j, _)| labels[*j] != labels[i])
                        .map(|(_, w)| w)
                        .sum::<f64>()
                })
                .sum();
            cut / volume
        })
        .sum();
    let groups: Vec<_> = groups
        .into_iter()
        .enumerate()
        .map(|(i, slots)| json!({"label":format!("Cluster {}",i+1),"slots":slots}))
        .collect();
    Ok(
        json!({"metrics":{"sizes":sizes,"eigenvalues":eigenvalues,"within":within,"ncut":ncut,"isolates":isolates},
        "values":values,"groups":groups}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chicago_partitions_match_original() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap();
        let expected: Value = serde_json::from_str(include_str!(
            "../../../tests/reference/spectral-legacy.json"
        ))
        .unwrap();
        for c in expected["cases"].as_array().unwrap() {
            let x: Vec<String> = serde_json::from_value(c["x"].clone()).unwrap();
            let result = run(&ds, &x, &c["options"]).unwrap();
            let m = &result["metrics"];
            for (a, b) in m["eigenvalues"]
                .as_array()
                .unwrap()
                .iter()
                .zip(c["eigenvalues"].as_array().unwrap())
            {
                assert!((a.as_f64().unwrap() - b.as_f64().unwrap()).abs() < 1e-9);
            }
            assert_eq!(result["values"], c["values"]);
            assert!((m["within"].as_f64().unwrap() - c["within"].as_f64().unwrap()).abs() < 1e-9);
        }
    }

    #[test]
    fn disconnected_pairs_and_settings() {
        let ds = crate::csv::read(b"x,y\n0,0\n10,10\n1,1\n11,11\n", &Default::default()).unwrap();
        let fields = ["x".to_string()];
        for affinity in ["knn", "mutual"] {
            for init in ["random", "kmeans++"] {
                let settings = json!({"k":2,"neighbors":1,"affinity":affinity,"init":init,"distance":"manhattan","starts":10});
                let a = run(&ds, &fields, &settings).unwrap();
                assert_eq!(a, run(&ds, &fields, &settings).unwrap());
                assert_eq!(a["values"], json!([1, 2, 1, 2]));
                assert_eq!(a["metrics"]["ncut"], json!(0.));
            }
        }
        for bad in [
            json!({"k":5}),
            json!({"neighbors":0}),
            json!({"affinity":"gaussian","sigma":0}),
            json!({"starts":0}),
            json!({"seed":-1}),
            json!({"affinity":"oops"}),
        ] {
            assert!(run(&ds, &fields, &bad).is_err())
        }
    }

    #[test]
    fn spirals_transfer() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Spirals.geojson")).unwrap();
        let x = ["x".into(), "y".into()];
        let classes = ds.numeric("cl");
        for neighbors in [3, 6] {
            let result = run(
                &ds,
                &x,
                &json!({"k":2,"neighbors":neighbors,"transform":"raw"}),
            )
            .unwrap();
            let labels = result["values"].as_array().unwrap();
            let wrong = labels
                .iter()
                .zip(&classes)
                .filter(|(v, c)| (labels[0] == **v) != (classes[0] == **c))
                .count();
            println!(
                "Neighbors {neighbors}, mismatches {wrong}, {:?}",
                result["metrics"]
            );
            if neighbors == 3 {
                assert_eq!(wrong, 0);
                assert_eq!(result["metrics"]["ncut"], json!(0.));
            } else {
                assert!(result["metrics"]["ncut"].as_f64().unwrap() > 0.);
            }
        }
    }
}
