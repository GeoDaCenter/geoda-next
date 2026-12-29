//! Interactive LISA requests for the weights manager (GeoDa I §§16.3–16.6).
//! A filter change reuses the saved probabilities without resampling.
use super::{clusters, join_counts, local_statistics};
use crate::{
    dataset::Dataset, global_moran::analysis_weights, lesson_spatial::geoda_fdr, weights::Weights,
    weights_manager::Manager,
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
struct Config {
    kind: String,
    fields: Vec<String>,
    permutations: Option<usize>,
    seed: Option<u64>,
    alpha: Option<f64>,
}

fn inference(
    n: usize,
    values: &Value,
    alpha: f64,
    join_population: Option<&Value>,
) -> Result<Value, String> {
    if !(alpha > 0. && alpha <= 1.) {
        return Err("Enter a significance level in (0,1].".into());
    }
    let rows = values
        .as_array()
        .filter(|v| v.len() == n)
        .ok_or("Expected one p-value per record.")?;
    let mut p = Vec::with_capacity(n);
    for v in rows.iter().filter(|v| !v.is_null()) {
        p.push(
            v.as_f64()
                .filter(|x| (0.0..=1.).contains(x))
                .ok_or("Invalid local probability.")?,
        );
    }
    let tested = p.len();
    if let Some(value) = join_population {
        let count = value
            .as_u64()
            .filter(|count| (tested as u64..=n as u64).contains(count))
            .ok_or("Invalid join count correction population.")?;
        // Classic MLJC uses zero for no joins when ranking for FDR only.
        // Keep the original p vector nullable for classification and export.
        p.resize(count as usize, 0.);
    }
    // A nonempty binary group can have no adjacent pairs. MLJC still
    // reports the zero counts and keeps all exported p values missing.
    if p.is_empty() {
        return Err("None of the local statistics has a valid p-value.".into());
    }
    let bonferroni = alpha / p.len() as f64;
    let fdr = geoda_fdr(&p, alpha);
    let mut result = json!({"alpha":alpha,"tested":tested,"bonferroni":bonferroni,"fdr":fdr});
    if join_population.is_some() {
        result["joinPopulation"] = json!(p.len());
    }
    Ok(result)
}

fn graph(ds: &Dataset, weights: &Weights, params: &Value) -> Result<Value, String> {
    if weights.neighbors.iter().map(Vec::len).sum::<usize>() > 1_000_000 {
        return Err("Too many links to display. Choose sparser weights.".into());
    }
    if params["centroids"] == true {
        // Rate maps have the original rings, but no projected centers.
        // Preserve all slots, even when a row has no usable geometry.
        let centers: Vec<_> = ds
            .geometries
            .iter()
            .map(|g| crate::dataset::planar_geometry::center(g, false).ok())
            .collect();
        return Ok(json!({"neighbors":weights.neighbors,"centers":centers}));
    }
    Ok(json!({"neighbors":weights.neighbors}))
}

/// Return both selections in dataset order, even when the input cores are unsorted.
fn select_neighbors(rows: &[Vec<usize>], params: &Value) -> Result<Value, String> {
    let n = rows.len();
    let cores = params["cores"].as_array().ok_or("Choose cluster cores.")?;
    let mut selected = vec![false; n];
    let mut neighbors = vec![false; n];
    for v in cores {
        let i = v
            .as_u64()
            .filter(|&v| v < n as u64)
            .ok_or("Unknown core.")? as usize;
        if selected[i] {
            return Err("Duplicate core.".into());
        }
        selected[i] = true;
        for &j in &rows[i] {
            neighbors[j] = true;
        }
    }
    let neighbors_only = (0..n)
        .filter(|&i| neighbors[i] && !selected[i])
        .collect::<Vec<_>>();
    let union = (0..n)
        .filter(|&i| neighbors[i] || selected[i])
        .collect::<Vec<_>>();
    Ok(json!({"neighbors":neighbors_only,"both":union}))
}

/// Dispatch a map action. Only a new analysis needs to run permutations.
pub fn run(ds: &Dataset, manager: &Manager, options: &Value) -> Result<Value, String> {
    let params = &options["params"];
    let action = options["action"].as_str().unwrap_or("lisa");
    if action == "lisaFilter" {
        return inference(
            ds.keys.len(),
            &params["p"],
            params["alpha"].as_f64().ok_or("Set a target alpha.")?,
            params.get("joinPopulation"),
        );
    }

    // Match the statistic's weights, including directed and temporary kNN links.
    let name = options["name"].as_str().unwrap_or_default();
    let weights = analysis_weights(ds, manager, name, params.get("knn"))?;
    match action {
        "lisaGraph" => graph(ds, &weights, params),
        "lisaBox" => local_statistics::box_map(ds, &weights, params),
        "lisaGroups" => clusters::components(&weights.neighbors, params),
        "lisaSelect" => select_neighbors(&weights.neighbors, params),
        _ => analyze(ds, &weights, name, params),
    }
}

fn analyze(ds: &Dataset, weights: &Weights, name: &str, params: &Value) -> Result<Value, String> {
    let config: Config = serde_json::from_value(params.clone())
        .map_err(|e| format!("Invalid local analysis: {e}"))?;
    let alpha = config.alpha.unwrap_or(0.05);
    let seed = config.seed.unwrap_or(123456789);
    let permutations = config.permutations.unwrap_or(999);
    let statistic = if join_counts::handles(&config.kind) {
        join_counts::run
    } else {
        local_statistics::run
    };
    let mut result = statistic(
        ds,
        weights,
        &config.kind,
        &config.fields,
        permutations,
        seed,
        alpha,
        params,
    )?;
    result["inference"] = inference(
        ds.keys.len(),
        &result["p"],
        alpha,
        result.get("joinPopulation"),
    )?;
    result["name"] = json!(name);
    result["kind"] = json!(config.kind);
    result["fields"] = json!(config.fields);
    result["permutations"] = json!(permutations);
    result["seed"] = json!(seed);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn selection_preserves_row_order_and_excludes_cores_from_neighbors() {
        let rows = [vec![1, 2], vec![], vec![0, 3], vec![]];
        let selection = select_neighbors(&rows, &json!({"cores": [2, 0]})).unwrap();
        assert_eq!(
            selection,
            json!({"neighbors": [1, 3], "both": [0, 1, 2, 3]})
        );
        for cores in [json!([0, 0]), json!([4])] {
            assert!(select_neighbors(&rows, &json!({"cores": cores})).is_err());
        }
    }

    #[test]
    fn join_adjustments_include_zero_joins_without_marking_them_tested() {
        let p = json!([0.018, null, 0.4, null, null]);
        let adjusted = inference(5, &p, 0.05, Some(&json!(4))).unwrap();
        assert_eq!(adjusted["tested"], 2);
        assert_eq!(adjusted["joinPopulation"], 4);
        assert_eq!(adjusted["bonferroni"], 0.0125);
        assert_eq!(adjusted["fdr"], 3. * 0.05 / 4.);
        for invalid in [1, 6] {
            assert!(inference(5, &p, 0.05, Some(&json!(invalid))).is_err());
        }
    }

    #[test]
    fn no_adjacent_pairs_still_produce_a_join_map() {
        let p = json!([null, null, null, null]);
        let result = inference(4, &p, 0.05, Some(&json!(2))).unwrap();
        assert_eq!(result["tested"], 0);
        assert_eq!(result["joinPopulation"], 2);
        assert_eq!(result["bonferroni"], 0.025);
        assert_eq!(result["fdr"], 0.05);
        assert!(inference(4, &p, 0.05, Some(&json!(0))).is_err());
        assert!(inference(4, &p, 0.05, None).is_err());
    }

    #[test]
    fn adjusted_cutoffs_count_only_valid_tests() {
        let x = inference(5, &json!([0.001, 0.018, null, 0.45, 0.048]), 0.05, None).unwrap();
        assert_eq!(x["tested"], 4);
        assert_eq!(x["bonferroni"], 0.0125);
        assert_eq!(x["fdr"], 0.025);
        assert!(inference(1, &json!([1.2]), 0.05, None).is_err());
        assert!(inference(1, &json!([null]), 0.05, None).is_err());
    }
}
