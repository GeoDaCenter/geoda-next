//! GeoDa's normalized spectral embedding, followed by seeded multi-start
//! K-means. All row positions remain indices into the source dataset.
use crate::dataset::Dataset;
use serde::Deserialize;
use serde_json::{json, Value};

type Rows = Vec<Vec<f64>>;
mod eigen;
mod knn;
mod eigenmodes;
mod partition;
mod projection;
use projection::Graph;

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
    statistics: bool,
    inspect: Option<usize>,
    #[serde(rename = "modeDetails")]
    mode_details: bool,
    #[serde(rename = "singleProjection")]
    single_projection: bool,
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
            statistics: false,
            inspect: None,
            mode_details: false,
            single_projection: false,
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
    transform_with_scales(ds, fields, mode).map(|(rows, _)| rows)
}

pub(crate) type Scales = Vec<(f64, f64)>;

pub(crate) fn transform_with_scales(
    ds: &Dataset,
    fields: &[String],
    mode: &Transform,
) -> Result<(Rows, Scales), String> {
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
    let mut scales = Vec::with_capacity(fields.len());
    for f in fields {
        let col = ds.numeric(f);
        let (offset, scale) = transformation(&col, n, f, mode)?;
        scales.push((offset, scale));
        for (r, v) in rows.iter_mut().zip(col) {
            r.push((v - offset) / scale)
        }
    }
    Ok((rows, scales))
}

pub(crate) fn transformation(
    col: &[f64],
    n: usize,
    f: &str,
    mode: &Transform,
) -> Result<(f64, f64), String> {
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

    Ok((offset, scale))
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

// Decompose transformed source variables, not the normalized spectral
// coordinates. This is the distinct BSS/TSS reported in GeoDa Chapter 8.
fn statistics(
    ds: &Dataset,
    x: &[String],
    o: &Options,
    groups: &[Vec<usize>],
    graph: &Graph,
    degrees: &[f64],
) -> Result<Value, String> {
    let n = ds.keys.len();
    let mut centers = vec![Vec::new(); o.k];
    let mut original_centers = vec![Vec::new(); o.k];
    let mut parts = vec![0.; o.k];
    let mut total = 0.;
    for name in x {
        let mut values = ds.numeric(name);
        let (a, b) = transformation(&values, n, name, &o.transform)?;
        for v in &mut values {
            *v = (*v - a) / b;
        }
        let mean = values.iter().sum::<f64>() / n as f64;
        total += values.iter().map(|v| (v - mean).powi(2)).sum::<f64>();
        for (i, slots) in groups.iter().enumerate() {
            let m = slots.iter().map(|&j| values[j]).sum::<f64>() / slots.len() as f64;
            centers[i].push(m);
            // Invert the affine input transform for the classic summary.
            original_centers[i].push(m * b + a);
            parts[i] += slots.iter().map(|&j| (values[j] - m).powi(2)).sum::<f64>();
        }
    }
    if !total.is_finite() || total <= 0. {
        return Err("Select variables with finite, positive variance.".into());
    }
    let within = parts.iter().sum::<f64>();
    let (components, edges) = graph.components(degrees);
    Ok(
        json!({"components":components,"edges":edges,"fields":x,"centers":centers,"originalCenters":original_centers,
       "groups":parts,"total":total,"within":within,"between":total-within,"ratio":1.-within/total}),
    )
}

pub fn run(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    let o: Options =
        serde_json::from_value(options.clone()).map_err(|e| format!("Spectral settings: {e}"))?;
    let n = ds.keys.len();
    if !(2..=100_000).contains(&n) {
        return Err("Spectral clustering requires 2–100,000 rows".into());
    }
    if (o.mode_details || o.single_projection) && (n > 512 || o.affinity == Affinity::Gaussian) {
        return Err(
            "Compare spectral modes on K-NN or Mutual K-NN graphs of at most 512 observations."
                .into(),
        );
    }
    if o.inspect.is_some_and(|slot| slot >= n || n > 512) {
        return Err(
            "Select a valid graph row from a dataset with at most 512 observations.".into(),
        );
    }
    if o.affinity == Affinity::Gaussian && n > 3072 {
        return Err(
            "The full Gaussian graph supports up to 3,072 rows. Use K-NN for larger datasets."
                .into(),
        );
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
    if o.affinity != Affinity::Gaussian && n > 2_000_000 / o.neighbors {
        return Err("Reduce neighbors to fit the 2,000,000 directed edge budget".into());
    }
    let graph = {
        let rows = transform(ds, x, &o.transform)?;
        if n > 1024 && o.affinity != Affinity::Gaussian {
            Graph::Knn(knn::symmetric(&rows, &o)?)
        } else {
            Graph::Full(affinity(&rows, &o)?)
        }
    };
    let degrees = graph.degrees();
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
    let mut mode_details = None;
    let (eigenvalues, mut vectors) = match &graph {
        Graph::Full(a) if n <= 1024 => {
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
            if o.mode_details || o.single_projection {
                let audit = eigenmodes::solve(laplacian, a, &degrees, o.k, o.single_projection)?;
                mode_details = Some(audit.diagnostics);
                (audit.spectrum, audit.vectors)
            } else {
                eigen::smallest(laplacian, o.k)?
            }
        }
        _ => projection::smallest(&graph, &degrees, &inv, o.k)?,
    };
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
            let cut: f64 = group.iter().map(|&i| graph.cut(i, &labels)).sum();
            cut / volume
        })
        .sum();
    let summary = if o.statistics {
        Some(statistics(ds, x, &o, &groups, &graph, &degrees)?)
    } else {
        None
    };
    let groups: Vec<_> = groups
        .into_iter()
        .enumerate()
        .map(|(i, slots)| json!({"label":format!("Cluster {}",i+1),"slots":slots}))
        .collect();
    let mut out = json!({"metrics":{"sizes":sizes,"eigenvalues":eigenvalues,"within":within,"ncut":ncut,"isolates":isolates},
        "values":values,"groups":groups});
    if let (Some(slot), Graph::Full(weights)) = (o.inspect, &graph) {
        // One inspectable affinity row, with raw and symmetric-normalized
        // Laplacians. Preserve GeoDa's unit diagonal for isolated vertices.
        let mut raw = vec![0.; n];
        let mut normalized = vec![0.; n];
        for (j, &value) in weights[slot].iter().enumerate() {
            raw[j] = if j == slot { degrees[slot] } else { -value };
            normalized[j] = if j == slot {
                1.
            } else if value == 0. {
                0.
            } else {
                -value / degrees[slot].sqrt() / degrees[j].sqrt()
            };
        }
        out["graphRow"] = json!({"slot":slot,"weights":weights[slot],"degrees":degrees,
            "raw":raw,"normalized":normalized,"embedding":vectors});
    }
    if let Some(mut audit) = mode_details {
        audit["embedding"] = json!(vectors);
        audit["degrees"] = json!(degrees);
        out["modes"] = audit;
    }
    if let Some(summary) = summary {
        out["statistics"] = summary;
    }
    Ok(out)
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
    fn places_match_original() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Places.geojson")).unwrap();
        assert_eq!(ds.keys.len(), 1251);
        let expected: Value = serde_json::from_str(include_str!(
            "../../../tests/reference/spectral11-legacy.json"
        ))
        .unwrap();
        let cases = expected["cases"].as_array().unwrap();
        assert_eq!(cases.len(), 4);
        for case in cases {
            let x: Vec<String> = serde_json::from_value(case["x"].clone()).unwrap();
            let out = run(&ds, &x, &case["options"]).unwrap();
            let m = &out["metrics"];
            assert_eq!(out["values"], case["values"], "{}", case["options"]);
            let within = m["within"].as_f64().unwrap();
            if case["options"]["affinity"] == "mutual" {
                let full = case["fullSS"].as_f64().unwrap();
                assert!((within - full).abs() < 1e-9);
                if case["options"]["neighbors"] == 32 {
                    // Three disconnected components; the original iterative
                    // solver returns two of three zero modes. Its map labels
                    // are still identical, but its within SS must differ.
                    let zeros = |v: &Value| {
                        v.as_array()
                            .unwrap()
                            .iter()
                            .filter(|x| x.as_f64().unwrap().abs() < 1e-12)
                            .count()
                    };
                    assert_eq!(zeros(&case["eigenvalues"]), 3);
                    assert_eq!(zeros(&case["rayleigh"]), 2);
                    assert!((within - case["within"].as_f64().unwrap()).abs() > 0.03);
                } else {
                    assert!((within - case["within"].as_f64().unwrap()).abs() < 1e-9);
                }
            } else {
                assert!((within - case["within"].as_f64().unwrap()).abs() < 1e-9);
            }
            assert_eq!(
                m["eigenvalues"].as_array().unwrap().len(),
                case["options"]["k"].as_u64().unwrap() as usize
            );
            for (a, b) in m["eigenvalues"]
                .as_array()
                .unwrap()
                .iter()
                .zip(case["eigenvalues"].as_array().unwrap())
            {
                assert!((a.as_f64().unwrap() - b.as_f64().unwrap()).abs() < 1e-9);
            }
        }
    }

    #[test]
    fn resource_guards_and_disconnected_sparse_graph() {
        let n = 2048;
        let mut csv = String::from("x\n");
        for i in 0..n {
            csv += &format!("{}\n", i + (i / (n / 2)) * n);
        }
        let ds = crate::csv::read(csv.as_bytes(), &Default::default()).unwrap();
        let x = ["x".into()];
        let out = run(&ds, &x, &json!({"k":2,"neighbors":4,"starts":2})).unwrap();
        assert_eq!(out["metrics"]["sizes"], json!([1024, 1024]));
        assert_eq!(out["metrics"]["ncut"], json!(0.));
        assert_eq!(out["metrics"]["eigenvalues"], json!([0., 0.]));
        assert!(run(&ds, &x, &json!({"neighbors":1024}))
            .unwrap_err()
            .contains("edge budget"));
        assert!(run(&ds, &x, &json!({"neighbors":0})).is_err());
        assert!(run(&ds, &x, &json!({"k":2,"neighbors":1,"affinity":"mutual"})).is_err());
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
