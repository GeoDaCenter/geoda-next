//! Volume I §§12.2–4. Distance functions, calculator lags and spatial rates.
//! Support (including zero-weight k-th neighbors) and values are kept separate.
use crate::{
    dataset::Dataset,
    distance22,
    weights22::{Entry, Matrix},
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Clone, Copy, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Kernel {
    Uniform,
    Triangular,
    #[default]
    Epanechnikov,
    Quartic,
    Gaussian,
}
impl Kernel {
    fn at(self, z: f64) -> f64 {
        match self {
            Self::Uniform => 0.5,
            Self::Triangular => 1. - z,
            Self::Epanechnikov => 0.75 * (1. - z * z),
            Self::Quartic => (15. / 16.) * (1. - z * z).powi(2),
            Self::Gaussian => (-0.5 * z * z).exp() / std::f64::consts::TAU.sqrt(),
        }
    }
}

#[derive(Deserialize, Default, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Bandwidth {
    #[default]
    Manual,
    Adaptive,
    Maximum,
}
#[derive(Deserialize, Default, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Family {
    #[default]
    Inverse,
    Kernel,
}
#[derive(Deserialize, Default)]
#[serde(default)]
struct Options {
    family: Family,
    power: Option<f64>,
    kernel: Kernel,
    bandwidth: Bandwidth,
    diagonal: bool,
    #[serde(flatten)]
    distance: serde_json::Map<String, Value>,
}

pub fn build(ds: &Dataset, _entries: &[Entry], params: &Value) -> Result<Matrix, String> {
    let Options {
        family,
        power,
        kernel,
        bandwidth,
        diagonal,
        mut distance,
    } = serde_json::from_value(params.clone())
        .map_err(|e| format!("Invalid distance function: {e}"))?;
    let inverse = family == Family::Inverse;
    let power = power.unwrap_or(1.);
    if inverse && (!power.is_finite() || power <= 0.) {
        return Err("Use a positive distance power.".into());
    }
    if !inverse {
        if bandwidth == Bandwidth::Manual {
            distance.insert("method".into(), json!("band"));
            distance.remove("k");
        } else {
            distance.insert("method".into(), json!("knn"));
            distance.remove("threshold");
            let k = (ds.keys.len() as f64).cbrt().ceil() as usize;
            distance
                .entry("k")
                .or_insert(json!(k.min(ds.keys.len().saturating_sub(1))));
        }
    }
    let request = Value::Object(distance);
    let graph = distance22::distances(ds, &request)?;
    // Max-min for a default distance band is its largest retained nearest
    // distance. With max-KNN use the same k-neighbor support in each row.
    let max = graph
        .iter()
        .filter_map(|row| row.last())
        .fold(0f64, |m, x| m.max(x.1));
    let mut neighbors = Vec::with_capacity(graph.len());
    let mut values = Vec::with_capacity(graph.len());
    for (i, row) in graph.into_iter().enumerate() {
        let band = match bandwidth {
            Bandwidth::Adaptive => row.last().map_or(0., |x| x.1),
            Bandwidth::Maximum => max,
            Bandwidth::Manual => request["threshold"].as_f64().unwrap_or(max),
        };
        let n = row.len() + usize::from(!inverse);
        let mut members = Vec::with_capacity(n);
        let mut weights = Vec::with_capacity(n);
        for (j, d) in row {
            let w = if inverse {
                if d <= 0. {
                    return Err(format!(
                        "Rows {} and {} coincide. Choose distinct coordinates or use a kernel.",
                        ds.keys[i], ds.keys[j]
                    ));
                }
                let x = d.powf(-power);
                if !x.is_finite() || x == 0. {
                    return Err(
                        "Inverse weight is out of range. Rescale coordinates or reduce the power."
                            .into(),
                    );
                }
                x
            } else {
                kernel.at(if band > 0. { (d / band).min(1.) } else { 0. })
            };
            members.push(j);
            weights.push(w);
        }
        if !inverse {
            members.push(i);
            weights.push(if diagonal { kernel.at(0.) } else { 1. });
        }
        neighbors.push(members);
        values.push(weights);
    }
    Ok(Matrix {
        neighbors,
        values: Some(values),
    })
}

#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Lag {
    x: String,
    op: String,
    median: bool,
    standard: Option<bool>,
    diagonal: Option<bool>,
    binary: bool,
}
pub fn transform(ds: &Dataset, entry: &Entry, params: &Value) -> Result<Value, String> {
    if matches!(params["op"].as_str(), Some("spatialrate" | "spatialeb")) {
        return crate::lesson_spatial::spatial_rates(ds, entry, params);
    }
    let opts: Lag =
        serde_json::from_value(params.clone()).map_err(|e| format!("Invalid spatial lag: {e}"))?;
    if opts.op != "lag" {
        return Err("Unknown spatial transformation".into());
    }
    let x = ds
        .numeric_buffer(&opts.x)
        .ok_or("Choose a numeric variable.")?;
    let kernel = entry.params["family"] == "kernel" || entry.params["format"] == "kwt";
    let continuous = entry.matrix.values.is_some()
        && (entry.kind != "distance" || entry.params["method"] == "average")
        && !opts.binary;
    let standard = opts.standard.unwrap_or(!continuous);
    let diagonal = opts.diagonal.unwrap_or(kernel);
    if kernel && (standard || !diagonal || opts.binary || opts.median) {
        return Err(
            "Kernel weights use the original weights and diagonal without row standardization."
                .into(),
        );
    }
    let mut out = Vec::with_capacity(x.len());
    let mut sample = Vec::new();
    for (i, row) in entry.matrix.neighbors.iter().enumerate() {
        if row.is_empty() {
            out.push(None);
            continue;
        }
        let mut sum = 0.;
        let mut norm = 0.;
        let mut own = if kernel { None } else { Some(1.) };
        sample.clear();
        let mut valid = 0;
        for (pos, &j) in row.iter().enumerate() {
            let w = if continuous {
                entry.matrix.values.as_ref().unwrap()[i][pos]
            } else {
                1.
            };
            if j == i {
                own = Some(w);
                continue;
            }
            if !x[j].is_finite() {
                continue;
            }
            valid += 1;
            if opts.median {
                sample.push(x[j]);
            } else {
                sum += w * x[j];
                norm += w;
            }
        }
        if opts.median {
            sample.sort_unstable_by(f64::total_cmp);
            let n = sample.len();
            out.push((n > 0).then(|| sample[(n - 1) / 2] * 0.5 + sample[n / 2] * 0.5));
            continue;
        }
        if diagonal && !x[i].is_finite() {
            out.push(None);
            continue;
        }
        if diagonal && !continuous {
            sum += x[i];
            norm += 1.;
        }
        if (valid == 0 && !diagonal) || (standard && norm == 0.) {
            out.push(None);
            continue;
        }
        if standard {
            sum /= norm;
        }
        // Inverse lags add the unweighted focal value AFTER normalization;
        // kernel lags retain the actual diagonal, even in sorted slot zero.
        if diagonal && continuous {
            sum += own.ok_or("Kernel weights need a diagonal for each observation.")? * x[i];
        }
        if !sum.is_finite() || !norm.is_finite() {
            return Err("Lag outside numeric range".into());
        }
        out.push(Some(sum));
    }
    Ok(json!({"keys":ds.keys,"values":out}))
}
