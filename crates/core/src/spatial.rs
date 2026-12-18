//! Row-keyed diagnostics shared by the native host and the browser Worker.
use crate::{
    dataset::Dataset,
    weights::{Contiguity, Weights},
};
use serde_json::{json, Value};

pub fn diagnostics(ds: &Dataset, field: &str, kind: Contiguity) -> Result<Value, String> {
    let w = Weights::build(ds, kind)?;
    let lag = w.lag(ds, field)?;
    let moran = w.moran(ds, field)?;
    let neighbors: Vec<Vec<&str>> = w
        .neighbors
        .iter()
        .map(|row| row.iter().map(|&i| ds.keys[i].as_str()).collect())
        .collect();
    Ok(json!({"neighbors":neighbors,"lag":lag,"moran":moran}))
}
