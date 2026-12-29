//! GeoDa I §18.5 Local Neighbor Match Test.
//! Compare geographic and attribute kNN sets in the same row space.
use crate::{dataset::Dataset, distance_search::distances, weights::Weights};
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
/// Build geographic k-nearest-neighbor weights in dataset order.
pub fn geographic(ds: &Dataset, params: &Value) -> Result<Weights, String> {
    let spec: Geographic = serde_json::from_value(params.clone()).map_err(|e| e.to_string())?;
    Ok(Weights {
        numeric: None,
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
fn overlap_probabilities(n: usize, k: usize) -> Vec<f64> {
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
    inspect: Option<usize>,
}

// Describe only the union of one site's two kNN sets. Using the same
// distance searches as the maps preserves source-order tie breaking.
fn boundary_tie(order: &[(usize, f64)], k: usize) -> bool {
    k < order.len() && order[k - 1].1 == order[k].1
}

fn inspect(ds: &Dataset, config: &Config, slot: usize) -> Result<Value, String> {
    use crate::distance_search::Search;
    let k = config.geographic.k;
    let supports_geary = config.transform == "standardize"
        && config.distance == "euclidean"
        && config.fields.len() >= 2;
    let (geo, spatial) = Search::focal_order(
        ds,
        &json!({"metric":config.geographic.metric,"epsg":config.geographic.epsg}),
        slot,
        k,
    )?;
    let (attributes, attribute) = Search::focal_order(
        ds,
        &json!({"fields":config.fields,"transform":config.transform,"metric":config.distance}),
        slot,
        k,
    )?;
    let mut ids = std::collections::BTreeMap::<usize, [Option<usize>; 2]>::new();
    let mut overall = vec![[0; 2]; ds.keys.len()];
    let mut sums = [0., 0.];
    for (j, row) in [&spatial, &attribute].iter().enumerate() {
        for (rank, &(i, _)) in row.iter().enumerate() {
            overall[i][j] = rank + 1;
            if rank >= k {
                continue;
            }
            ids.entry(i).or_default()[j] = Some(rank + 1);
            sums[j] += attributes.distance(slot, i).powi(2);
        }
    }
    let mut rows: Vec<_> = ids.into_iter().collect();
    rows.sort_unstable_by_key(|(_, rank)| rank[0].unwrap_or(k + rank[1].unwrap_or(0)));
    let rows: Vec<_> = rows
        .iter()
        .map(|&(i, ranks)| {
            let distance = attributes.distance(slot, i);
            json!({
                "slot": i,
                "ranks": ranks,
                "overallRanks": overall[i],
                "geographic": geo.distance(slot, i),
                "attributeDistance": distance,
                "squared": distance.powi(2),
            })
        })
        .collect();
    Ok(json!({
        "slot": slot, "rows": rows, "units": geo.units, "k": k,
        "candidates": spatial.len(),
        "boundaryTies": [boundary_tie(&spatial, k), boundary_tie(&attribute, k)],
        "spatial": sums[0] / k as f64,
        "attribute": sums[1] / k as f64,
        "geary": supports_geary.then(|| sums[0] / (k * config.fields.len()) as f64),
    }))
}

/// Compare geographic and attribute neighbors for all rows, or inspect
/// distances and ranks for one requested row.
pub fn run(ds: &Dataset, params: &Value) -> Result<Value, String> {
    let config: Config = serde_json::from_value(params.clone()).map_err(|e| e.to_string())?;
    let k = config.geographic.k;
    if config.fields.is_empty() || !matches!(config.distance.as_str(), "euclidean" | "manhattan") {
        return Err("Choose variables and Euclidean or Manhattan distance.".into());
    }
    if let Some(slot) = config.inspect {
        return inspect(ds, &config, slot);
    }
    let spatial = config.geographic.graph(ds)?;
    let attribute = knn(
        ds,
        &json!({"method":"knn","k":k,"metric":config.distance,
        "fields":config.fields,"transform":config.transform}),
    )?;
    let probabilities = overlap_probabilities(ds.keys.len(), k);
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
    let match_counts: Vec<_> = matches.iter().map(Vec::len).collect();
    let p: Vec<_> = match_counts
        .iter()
        .map(|&v| (v > 0).then(|| probabilities[v]))
        .collect();
    let graph = Weights {
        numeric: None,
        keys: ds.keys.clone(),
        neighbors: matches,
    };
    let gal = graph.to_gal("Intersection", "__key__")?;
    Ok(
        json!({"spatial":spatial,"attribute":attribute,"matches":graph.neighbors,"card":match_counts,"p":p,
        "gal":gal,"fields":config.fields,"k":k,"keys":ds.keys}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn inspect_match_and_multivariate_geary() {
        let ds = Dataset::from_geojson(include_bytes!(
            "../../../../assets/demo/ChicagoSDOH.geojson"
        ))
        .unwrap();
        let mut spec = json!({"fields":["ChldPvt14","EP_CROWD","EP_UNINSUR"],"geographic":{"k":6,"metric":"euclidean","epsg":3435},
            "distance":"euclidean","transform":"standardize","inspect":285});
        let row = run(&ds, &spec).unwrap();
        assert_eq!(row["rows"].as_array().unwrap().len(), 10);
        assert_eq!(row["units"], "US survey feet");
        assert_eq!(row["candidates"], 790);
        for pair in row["rows"].as_array().unwrap() {
            for side in 0..2 {
                let rank = pair["overallRanks"][side].as_u64().unwrap();
                assert!((1..=790).contains(&rank));
                assert_eq!(pair["ranks"][side].as_u64(), (rank <= 6).then_some(rank));
            }
        }
        let tied = [(0, 1.), (1, 1.), (2, 2.)];
        assert!(boundary_tie(&tied, 1));
        assert!(!boundary_tie(&tied, 2));
        assert!(!boundary_tie(&tied, 3));
        let geary = row["geary"].as_f64().unwrap();
        assert!((geary - 3.1179394060830212).abs() < 1e-11);
        assert!(row["spatial"].as_f64().unwrap() > row["attribute"].as_f64().unwrap());
        spec["inspect"] = json!(791);
        assert!(run(&ds, &spec).is_err());
    }
    #[test]
    fn inspect_single_raw_manhattan_without_geary() {
        let ds = Dataset::from_geojson(include_bytes!(
            "../../../../assets/demo/ChicagoSDOH.geojson"
        ))
        .unwrap();
        let mut spec = json!({"fields":["EP_CROWD"],"geographic":{"k":6,"metric":"km"},
            "distance":"manhattan","transform":"raw"});
        let map = run(&ds, &spec).unwrap();
        spec["inspect"] = json!(285);
        let detail = run(&ds, &spec).unwrap();
        assert!(detail["geary"].is_null());
        let values = ds.numeric_buffer("EP_CROWD").unwrap();
        for row in detail["rows"].as_array().unwrap() {
            let i = row["slot"].as_u64().unwrap() as usize;
            assert_eq!(row["attributeDistance"], (values[285] - values[i]).abs());
            for (side, field) in ["spatial", "attribute"].iter().enumerate() {
                assert_eq!(
                    map[*field][285].as_array().unwrap().contains(&row["slot"]),
                    row["ranks"][side].is_number()
                );
            }
        }
    }
    #[test]
    fn neighbor_candidate_ties_and_missing_fields() {
        let ds = Dataset::from_geojson(br#"{"type":"FeatureCollection","features":[
            {"type":"Feature","geometry":{"type":"Point","coordinates":[0,0]},"properties":{"x":0,"y":0,"gap":0}},
            {"type":"Feature","geometry":{"type":"Point","coordinates":[1,0]},"properties":{"x":1,"y":1,"gap":null}},
            {"type":"Feature","geometry":{"type":"Point","coordinates":[1,0]},"properties":{"x":1,"y":1,"gap":2}},
            {"type":"Feature","geometry":{"type":"Point","coordinates":[3,0]},"properties":{"x":3,"y":3,"gap":3}}
        ]}"#).unwrap();
        let mut spec = json!({"fields":["x","y"],"geographic":{"k":1,"metric":"euclidean","epsg":4326},
            "distance":"euclidean","transform":"standardize"});
        assert_eq!(run(&ds, &spec).unwrap()["matches"][0], json!([1]));
        spec["inspect"] = json!(0);
        let detail = run(&ds, &spec).unwrap();
        assert_eq!(detail["boundaryTies"], json!([true, true]));
        assert_eq!(detail["rows"][0]["slot"], 1);
        assert_eq!(detail["rows"][0]["overallRanks"], json!([1, 1]));
        spec["fields"] = json!(["x", "gap"]);
        for mode in [json!(0), Value::Null] {
            spec["inspect"] = mode;
            assert_eq!(run(&ds, &spec).unwrap_err(), "gap contains missing values");
        }
    }

    #[test]
    fn probability_includes_perfect_match_and_dense_graphs() {
        assert_eq!(overlap_probabilities(4, 3), vec![0., 0., 0., 1.]);
        assert!((overlap_probabilities(5, 2)[2] - 1. / 6.).abs() < 1e-14);
        assert!((overlap_probabilities(6, 4)[3] - 0.8).abs() < 1e-14);
        for (n, k) in [(791, 6), (3000, 1500), (2000, 1900)] {
            let p = overlap_probabilities(n, k);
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
