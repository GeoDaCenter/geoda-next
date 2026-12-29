//! Compare partitions with GeoDa and check iteration limits and invalid options.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};
const REF: &str = include_str!("../../../tests/reference/partition18-legacy.json");
fn spec() -> Value {
    let cases: Value = serde_json::from_str(REF).unwrap();
    json!({"model":"kmeans","k":8,"seed":1,"x":cases["fields"],
    "options":{"init":"kmeans++","transform":"zscore","distance":"euclidean","starts":150,"iterations":1000,"components":4,"boundField":"Pop2014"}})
}
fn run(ds: &Dataset, s: Value) -> Result<Value, String> {
    Spec::parse(s)?.run(ds, None)
}
#[test]
fn sdoh_matches_original_geoda() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ChicagoSDOH.geojson")).unwrap();
    let cases: Value = serde_json::from_str(REF).unwrap();
    for name in ["default", "bound", "k15", "alt"] {
        let c = &cases["cases"][name];
        let mut req = spec();
        req["k"] = c["k"].clone();
        req["seed"] = c["seed"].clone();
        req["options"]["starts"] = c["starts"].clone();
        req["options"]["bound"] = c["bound"].clone();
        let r = run(&ds, req).unwrap();
        assert_eq!(r["labels"], c["labels"], "{name}");
        assert_eq!(r["converged"], true);
        for field in ["within", "ratio"] {
            assert!((r[field].as_f64().unwrap() - c[field].as_f64().unwrap()).abs() < 1e-8);
        }
        assert!((r["total"].as_f64().unwrap() - 3160.).abs() < 1e-8);
        if name == "bound" {
            assert_eq!(r["accepted"], 8);
            for i in 0..8 {
                assert_eq!(r["boundSums"][i].as_f64(), c["populations"][i].as_f64());
            }
        }
    }
    let mut high = spec();
    high["options"]["bound"] = json!(271050);
    assert!(run(&ds, high).unwrap_err().contains("minimum bound"));
}
#[test]
fn reject_invalid_partition_settings_and_handle_iteration_limit() {
    let ds = geoda_plot_core::csv::read(
        b"x,y,p\n1,3,1\n2,4,2\n3,2,3\n4,1,6\n5,9,1\n",
        &Default::default(),
    )
    .unwrap();
    let mut req = spec();
    req["x"] = json!(["x", "y"]);
    req["k"] = json!(2);
    let o = &mut req["options"];
    o["components"] = json!(0);
    o["starts"] = json!(3);
    o["iterations"] = json!(1);
    o["init"] = json!("random");
    let r = run(&ds, req.clone()).unwrap();
    assert_eq!(r["iterations"], 1);
    assert_eq!(r["sizes"].as_array().unwrap().len(), 2);
    for edit in [
        json!({"starts":0}),
        json!({"iterations":0}),
        json!({"components":3}),
        json!({"bound":1}),
        json!({"bound":15,"boundField":"p"}),
        json!({"distance":"unknown"}),
    ] {
        let mut s = req.clone();
        s["options"]
            .as_object_mut()
            .unwrap()
            .extend(edit.as_object().unwrap().clone());
        assert!(run(&ds, s).is_err());
    }
}
