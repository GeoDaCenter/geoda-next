//! GeoDa I §18.5 Local Neighbor Match Test.
//! Compare geographic and attribute kNN sets in the same row space.
use crate::{dataset::Dataset, distance22::distances, weights::Weights};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Geographic {
    k: usize,
    metric: String,
    epsg: Option<u32>,
}
impl Geographic {
    fn graph(&self, ds: &Dataset) -> Result<Vec<Vec<usize>>, String> {
        if !matches!(self.metric.as_str(), "euclidean" | "mi" | "km") {
            return Err("Choose Euclidean or arc distance.".into());
        }
        knn(
            ds,
            &json!({"method":"knn","k":self.k,"metric":self.metric,"epsg":self.epsg}),
        )
    }
}
pub fn geographic(ds: &Dataset, params: &Value) -> Result<Weights, String> {
    let spec: Geographic = serde_json::from_value(params.clone()).map_err(|e| e.to_string())?;
    Ok(Weights {
        keys: ds.keys.clone(),
        neighbors: spec.graph(ds)?,
    })
}
fn knn(ds: &Dataset, params: &Value) -> Result<Vec<Vec<usize>>, String> {
    Ok(distances(ds, params)?
        .into_iter()
        .map(|r| {
            let mut slots = r.into_iter().map(|(i, _)| i).collect::<Vec<_>>();
            slots.sort_unstable();
            slots
        })
        .collect())
}

// Hypergeometric mass, not a cumulative tail. Normalize around the mode
// to avoid overflowing factorials. The full-match endpoint is attainable.
fn mass(n: usize, k: usize) -> Vec<f64> {
    let m = n - 1;
    let lo = k.saturating_sub(m - k);
    let mode = (((k + 1) as u128 * (k + 1) as u128) / (m as u128 + 2)) as usize;
    let mut p = vec![0.; k + 1];
    p[mode] = 1.;
    let ratio =
        |i: usize| ((k - i) as f64).powi(2) / ((i + 1) as f64 * (m - k - (k - i) + 1) as f64);
    for i in mode..k {
        p[i + 1] = p[i] * ratio(i)
    }
    for i in (lo..mode).rev() {
        p[i] = p[i + 1] / ratio(i)
    }
    let total = p.iter().sum::<f64>();
    for v in &mut p {
        *v /= total
    }
    p
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Config {
    fields: Vec<String>,
    geographic: Geographic,
    distance: String,
    transform: String,
}
pub fn run(ds: &Dataset, params: &Value) -> Result<Value, String> {
    let config: Config = serde_json::from_value(params.clone()).map_err(|e| e.to_string())?;
    let k = config.geographic.k;
    if config.fields.is_empty() || !matches!(config.distance.as_str(), "euclidean" | "manhattan") {
        return Err("Choose variables and Euclidean or Manhattan distance.".into());
    }
    let spatial = config.geographic.graph(ds)?;
    let attribute = knn(
        ds,
        &json!({"method":"knn","k":k,"metric":config.distance,
        "fields":config.fields,"transform":config.transform}),
    )?;
    let probabilities = mass(ds.keys.len(), k);
    let matches: Vec<Vec<_>> = spatial
        .iter()
        .zip(&attribute)
        .map(|(a, b)| {
            a.iter()
                .copied()
                .filter(|j| b.binary_search(j).is_ok())
                .collect()
        })
        .collect();
    let card: Vec<_> = matches.iter().map(Vec::len).collect();
    let p: Vec<_> = card
        .iter()
        .map(|&v| (v > 0).then(|| probabilities[v]))
        .collect();
    let graph = Weights {
        keys: ds.keys.clone(),
        neighbors: matches,
    };
    let gal = graph.to_gal("Intersection", "__key__")?;
    Ok(
        json!({"spatial":spatial,"attribute":attribute,"matches":graph.neighbors,"card":card,"p":p,
        "gal":gal,"fields":config.fields,"k":k}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn probability_includes_perfect_match_and_dense_graphs() {
        assert_eq!(mass(4, 3), vec![0., 0., 0., 1.]);
        assert!((mass(5, 2)[2] - 1. / 6.).abs() < 1e-14);
        assert!((mass(6, 4)[3] - 0.8).abs() < 1e-14);
        for (n, k) in [(791, 6), (3000, 1500), (2000, 1900)] {
            let p = mass(n, k);
            assert!((p.iter().sum::<f64>() - 1.).abs() < 1e-12);
            assert!(
                (p.iter()
                    .enumerate()
                    .map(|(i, p)| *p * (i as f64))
                    .sum::<f64>()
                    - (k * k) as f64 / (n - 1) as f64)
                    .abs()
                    < 1e-9
            );
        }
    }
}
