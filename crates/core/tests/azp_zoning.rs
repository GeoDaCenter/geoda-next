//! Exercise AZP initialization and tabu search options.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};
const REF: &str = include_str!("../../../tests/reference/zoning22-legacy.json");
fn run(d: &Dataset, method: &str, mut options: Value) -> Result<Value, String> {
    options["statistics"] = json!(true);
    let base: Value = serde_json::from_str(include_str!(
        "../../../tests/reference/spatial21-legacy.json"
    ))
    .unwrap();
    Spec::parse(
        json!({"model":"cluster_tool","method":method,"x":base["fields"],"options":options}),
    )?
    .run(d, None)
}
#[test]
fn two_tabu_searches_and_schc_start() {
    let d = Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
    let r: Value = serde_json::from_str(REF).unwrap();
    for key in ["greedy", "tabu", "tabu50", "max10", "schc"] {
        let c = &r["cases"][key];
        let mut settings = c["options"].clone();
        if key == "schc" {
            settings["initialField"] = json!("");
            settings["initialSchc"] = json!(true);
        }
        let result = run(&d, c["method"].as_str().unwrap(), settings).unwrap();
        let m = &result["metrics"];
        assert!(m["components"].as_array().unwrap().iter().all(|v| v == 1));
        assert_eq!(m["sizes"].as_array().unwrap().len() as u64, c["regions"]);
        if key != "max10" {
            assert!(
                (m["initialSS"].as_f64().unwrap() - c["initialSS"].as_f64().unwrap()).abs() < 1e-8
            );
        }
        if key != "schc" {
            assert!(
                (m["withinSS"].as_f64().unwrap() - c["withinSS"].as_f64().unwrap()).abs() < 1e-8
            );
        }
    }
}
#[test]
fn disallow_conflicting_initializations_and_out_of_range_searches() {
    let d = Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
    for s in [
        json!({"k":12,"starts":2,"initialSchc":true}),
        json!({"k":12,"initialField":"code7","initialSchc":true}),
        json!({"k":12,"starts":101}),
    ] {
        assert!(run(&d, "azp", s).is_err());
    }
    assert!(run(&d, "maxp", json!({"starts":10000,"minSize":5})).is_err());
}
