//! Exercise spectral clustering with different affinities on the spirals dataset.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};
const REF: &str = include_str!("../../../tests/reference/spectral18-legacy.json");
fn spirals() -> Dataset {
    Dataset::from_geojson(include_bytes!("../../../assets/demo/Spirals.geojson")).unwrap()
}
fn run(ds: &Dataset, mut options: Value) -> Result<Value, String> {
    options["statistics"] = json!(true);
    Spec::parse(
        json!({"model":"cluster_tool","method":"spectral","x":["x","y"],"options":options}),
    )?
    .run(ds, None)
}
#[test]
fn chapter8_default_and_affinity_examples() {
    let ds = spirals();
    let reference: Value = serde_json::from_str(REF).unwrap();
    let mut matched = 0;
    for (name, c) in reference["cases"].as_object().unwrap() {
        let r = run(&ds, c["options"].clone()).unwrap();
        let s = &r["statistics"];
        assert!((s["total"].as_f64().unwrap() - 598.).abs() < 1e-9);
        for i in 0..2 {
            assert!(
                (r["metrics"]["eigenvalues"][i].as_f64().unwrap()
                    - c["eigenvalues"][i].as_f64().unwrap())
                .abs()
                    < 1e-9
            );
        }
        if name == "mutual3" {
            // Multiple valid partial bases. No claim of C++ labels in this case.
            assert_eq!(s["components"], 10);
            assert_eq!(s["edges"], 368);
            assert_eq!(r["metrics"]["isolates"], 3);
            assert!(s["ratio"].as_f64().unwrap() < 0.04);
        } else {
            assert_eq!(r["values"], c["values"], "{name}");
            assert!(
                (r["metrics"]["within"].as_f64().unwrap() - c["within"].as_f64().unwrap()).abs()
                    < 1e-9
            );
            matched += 1;
        }
        match name.as_str() {
            "knn3" | "sigma0.08" | "sigma0.07" => {
                assert_eq!(r["metrics"]["sizes"], json!([150, 150]));
                let cl = ds.numeric("cl");
                for (i, &value) in cl.iter().enumerate() {
                    assert_eq!(r["values"][i], value as u64);
                }
                assert!((s["ratio"].as_f64().unwrap() - 0.04).abs() < 0.005);
            }
            "sigma0.707107" => assert!((s["ratio"].as_f64().unwrap() - 0.39).abs() < 0.005),
            _ => {}
        }
    }
    assert_eq!(matched, 8);
}
#[test]
fn validate_affinity_inputs() {
    let ds = spirals();
    for bad in [
        json!({"neighbors":0}),
        json!({"neighbors":300}),
        json!({"affinity":"gaussian","sigma":0.}),
        json!({"affinity":"gaussian","sigma":1e-15}),
    ] {
        assert!(run(&ds, bad).is_err());
    }
}
