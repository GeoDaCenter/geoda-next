//! Keyed calculator operations shared by the native and Wasm study adapters.
use crate::cluster::uniform;
use crate::dataset::Dataset;
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "lowercase", deny_unknown_fields)]
enum Operation {
    Normal {
        seed: u32,
        mean: f64,
        deviation: f64,
    },
    Uniform {
        seed: u32,
    },
    Enumerate {
        #[serde(rename = "sortField")]
        sort_field: Option<String>,
        #[serde(default)]
        descending: bool,
    },
}

pub(crate) fn calculate(ds: &Dataset, options: &Value) -> Result<Value, String> {
    let op: Operation = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    let n = ds.keys.len();
    let values: Vec<f64> = match op {
        Operation::Normal {
            seed,
            mean,
            deviation,
        } => {
            if deviation <= 0.0 {
                return Err("Standard deviation must be positive.".into());
            }
            // 1-U prevents a zero logarithm argument. Use the same math on both hosts.
            let mut state = u64::from(seed);
            (0..n)
                .map(|_| {
                    let r = libm::sqrt(-2.0 * libm::log(1.0 - uniform(&mut state)));
                    let z = r * libm::cos(std::f64::consts::TAU * uniform(&mut state));
                    mean + deviation * z
                })
                .collect()
        }
        Operation::Uniform { seed } => {
            let mut state = u64::from(seed);
            (0..n).map(|_| uniform(&mut state)).collect()
        }
        Operation::Enumerate {
            sort_field,
            descending,
        } => {
            if let Some(field) = sort_field {
                let column = ds
                    .columns
                    .iter()
                    .position(|s| s == &field)
                    .ok_or("Unknown sort field")?;
                let mut values = vec![0.; n];
                for (i, slot) in ds.sorted(column, descending).into_iter().enumerate() {
                    values[slot] = (i + 1) as f64;
                }
                values
            } else if descending {
                return Err("Choose a sort field".into());
            } else {
                (1..=n).map(|i| i as f64).collect()
            }
        }
    };
    if values.iter().any(|v| !v.is_finite()) {
        return Err("Result exceeds numeric range.".into());
    }
    Ok(json!({"keys":ds.keys,"values":values}))
}
