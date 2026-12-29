//! Check density clustering against GeoDa and exercise ties and invalid inputs.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};
fn run(d: &Dataset, options: Value) -> Result<Value, String> {
    Spec::parse(
        json!({"model":"cluster_tool","method":"density30","x":["XKM","YKM"],"options":options}),
    )?
    .run(d, None)
}
#[test]
fn classic_edge_order_matches_original_geoda() {
    let d =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ItalyBanks.geojson")).unwrap();
    let reference: Value = serde_json::from_str(include_str!(
        "../../../tests/reference/density30-classic.json"
    ))
    .unwrap();
    let r = run(
        &d,
        json!({"method":"hdbscan","minPts":10,"minSize":10,"tieOrder":"classic"}),
    )
    .unwrap();
    assert_eq!(r["values"], reference["labels"]);
    assert_eq!(r["metrics"]["sizes"], reference["metrics"]["sizes"]);
    assert_eq!(r["metrics"]["noise"], 69);
    assert!(
        (r["metrics"]["fit"].as_f64().unwrap() - reference["metrics"]["fit"].as_f64().unwrap())
            .abs()
            < 1e-12
    );
    let edges = r["edges"].as_array().unwrap();
    assert_eq!(edges.len(), reference["edges"].as_array().unwrap().len());
    for (i, edge) in edges.iter().enumerate() {
        assert_eq!(json!([edge[0], edge[1]]), reference["edges"][i]);
    }
    assert_eq!(r["tiedEdges"], 16);
    assert!(run(&d, json!({"method":"dbscan","tieOrder":"classic"})).is_err());
    assert!(run(&d, json!({"method":"hdbscan","tieOrder":"unknown"})).is_err());
}

#[test]
fn banks_reference() {
    let d =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ItalyBanks.geojson")).unwrap();
    let reference: Value = serde_json::from_str(include_str!(
        "../../../tests/reference/density30-legacy.json"
    ))
    .unwrap();
    let heat = run(&d, json!({"method":"heat","radius":73})).unwrap();
    assert_eq!(heat["counts"], reference["heat73"]);
    for method in ["dbscan", "star", "hdbscan"] {
        let result = run(
            &d,
            json!({"method":method,"radius":50,"minPts":10,"minSize":10}),
        )
        .unwrap();
        assert_eq!(result["values"], reference["cases"]["fifty"][method]);
    }
    let legacy = run(
        &d,
        json!({"method":"hdbscan","minPts":10,"minSize":10,"legacyScores":true}),
    )
    .unwrap();
    for key in ["membership", "outlier"] {
        for (i, v) in legacy["hierarchy"][key]
            .as_array()
            .unwrap()
            .iter()
            .enumerate()
        {
            assert!(
                (v.as_f64().unwrap() - reference["cases"]["fifty"][key][i].as_f64().unwrap()).abs()
                    < 1e-9
            );
        }
    }
}
#[test]
fn density_input_contract() {
    let d =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ItalyBanks.geojson")).unwrap();
    for options in [
        json!({"minPts":0}),
        json!({"minPts":262}),
        json!({"method":"hdbscan","minSize":1}),
        json!({"method":"star","radius":-1}),
        json!({"alpha":0}),
        json!({"distance":"unknown"}),
        json!({"method":"heat","coreField":"invalid"}),
        json!({"method":"heat","transform":"zscore"}),
        json!({"method":"star","mds":true}),
        json!({"epsg":3857}),
    ] {
        assert!(run(&d, options).is_err());
    }
}
#[test]
fn coincident_observations_and_noise() {
    let features=(0..8).map(|i|json!({"type":"Feature","geometry":{"type":"Point","coordinates":[i,0]},"properties":{"XKM":i/4,"YKM":i/4}})).collect::<Vec<_>>();
    let d = Dataset::from_geojson(
        &serde_json::to_vec(&json!({"type":"FeatureCollection","features":features})).unwrap(),
    )
    .unwrap();
    let r = run(&d, json!({"method":"hdbscan","minSize":3,"minPts":3})).unwrap();
    assert_eq!(r["metrics"]["sizes"], json!([4, 4]));
    for v in r["hierarchy"]["membership"].as_array().unwrap() {
        assert_eq!(v, 1.);
    }
    let empty = run(&d, json!({"method":"dbscan","minPts":5,"radius":0})).unwrap();
    assert_eq!(empty["metrics"]["noise"], 8);
    assert!(empty["metrics"]["fit"].is_null());
}
