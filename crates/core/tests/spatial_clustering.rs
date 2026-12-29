//! Verify spatial clustering on Ceará and reject invalid spatial inputs.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};
const REF: &str = include_str!("../../../tests/reference/spatial21-legacy.json");
fn ds() -> Dataset {
    Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap()
}
fn run(ds: &Dataset, options: Value) -> Result<Value, String> {
    let r: Value = serde_json::from_str(REF).unwrap();
    Spec::parse(
        json!({"model":"cluster_tool","method":"spatial21","x":r["fields"],"options":options}),
    )?
    .run(ds, None)
}
#[test]
fn chapter9_geoda_ceara() {
    let d = ds();
    let reference: Value = serde_json::from_str(REF).unwrap();
    for (mode, c) in reference["cases"].as_object().unwrap() {
        let r = run(&d, json!({"mode":mode,"weight":0.5})).unwrap();
        assert_eq!(r["values"], c["labels"], "{mode}");
        let m = &r["metrics"];
        assert!((m["betweenRatio"].as_f64().unwrap() - c["ratio"].as_f64().unwrap()).abs() < 1e-8);
        if mode == "repair" {
            assert_eq!(m["components"], json!([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]));
            assert_eq!(
                r["spatial"]["before"]["values"],
                reference["cases"]["attributes"]["labels"]
            );
        } else {
            assert_eq!(m["components"], c["components"]);
        }
        if mode == "auto" {
            assert_eq!(r["spatial"]["weight"], reference["autoWeight"]);
            assert_eq!(r["spatial"]["applied"], 0.89);
        }
    }
}
#[test]
fn spatial_inputs_are_validated() {
    let d = ds();
    for options in [
        json!({"mode":"only","epsg":4326}),
        json!({"mode":"manual","weight":1.1}),
        json!({"mode":"repair","indicator":"housing"}),
        json!({"mode":"repair","indicator":"code7"}),
        json!({"mode":"auto","weights":"active"}),
        json!({"mode":"repair","indicator":"missing"}),
        json!({"mode":"attributes","k":1}),
    ] {
        assert!(run(&d, options).is_err());
    }
}
