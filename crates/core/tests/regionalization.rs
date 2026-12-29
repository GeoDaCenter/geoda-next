//! Compare contiguity-constrained partitions and spanning trees with GeoDa.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};
use std::collections::BTreeSet;
const REF: &str = include_str!("../../../tests/reference/regional21-legacy.json");
fn run(ds: &Dataset, options: Value) -> Result<Value, String> {
    let r: Value = serde_json::from_str(include_str!(
        "../../../tests/reference/spatial21-legacy.json"
    ))
    .unwrap();
    Spec::parse(
        json!({"model":"cluster_tool","method":"regional21","x":r["fields"],"options":options}),
    )?
    .run(ds, None)
}
fn edges(v: &Value) -> BTreeSet<(u64, u64)> {
    v.as_array()
        .unwrap()
        .iter()
        .map(|row| {
            let a = row[0].as_u64().unwrap();
            let b = row[1].as_u64().unwrap();
            (a.min(b), a.max(b))
        })
        .collect()
}
fn canonical(v: &Value) -> Vec<usize> {
    let ids = v.as_array().unwrap();
    ids.iter()
        .map(|n| ids.iter().position(|p| p == n).unwrap())
        .collect()
}
#[test]
fn chapter10_twelve_geoda_spanning_trees_and_partitions() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
    let reference: Value = serde_json::from_str(REF).unwrap();
    let cases = reference["cases"].as_object().unwrap();
    assert_eq!(cases.len(), 12);
    for (name, c) in cases {
        let r = run(&ds, c["options"].clone()).unwrap();
        assert_eq!(edges(&r["edges"]).len(), 183);
        assert_eq!(edges(&r["edges"]), edges(&c["edges"]), "{name}");
        assert_eq!(canonical(&r["values"]), canonical(&c["labels"]), "{name}");
        let m = &r["metrics"];
        assert!(
            (m["betweenRatio"].as_f64().unwrap() - c["ratio"].as_f64().unwrap()).abs() < 1e-9,
            "{name}"
        );
        assert!(m["components"].as_array().unwrap().iter().all(|n| n == 1));
        if name == "population" {
            assert_eq!(r["requested"], 7);
            assert_eq!(r["k"], 6);
            assert!(r["boundSums"]
                .as_array()
                .unwrap()
                .iter()
                .all(|n| n.as_f64().unwrap() >= 845238.));
        }
        if name == "size" {
            assert!(m["sizes"]
                .as_array()
                .unwrap()
                .iter()
                .all(|n| n.as_u64().unwrap() >= 10));
        }
        if name.starts_with("schc") {
            assert_eq!(r["merges"].as_array().unwrap().len(), 183);
            assert_eq!(r["cuts"].as_array().unwrap().len(), 19);
        }
    }
}
#[test]
fn invalid_tree_settings() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
    for o in [
        json!({"k":1}),
        json!({"weights":"active"}),
        json!({"linkage":"first"}),
        json!({"method":"skater","minSize":185}),
        json!({"method":"redcap","bound":1,"boundField":"none"}),
        json!({"method":"schc","bound":1,"boundField":"pop"}),
        json!({"method":"redcap","linkage":"ward","distance":"manhattan"}),
    ] {
        assert!(run(&ds, o).is_err());
    }
}
