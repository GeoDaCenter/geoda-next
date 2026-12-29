//! Check k-medians and medoid partitions against reference distances and costs.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};

const REF: &str = include_str!("../../../tests/reference/medians18-legacy.json");
fn medians() -> Value {
    let base: Value = serde_json::from_str(include_str!(
        "../../../tests/reference/partition18-legacy.json"
    ))
    .unwrap();
    json!({"model":"kmedians","x":base["fields"],"k":8,"seed":1,
           "options":{"transform":"zscore","distance":"manhattan","init":"random","starts":150,"iterations":1000,"components":4}})
}
fn pam(init: &str) -> Value {
    json!({"model":"cluster_tool","method":"pam","x":[],
       "options":{"k":8,"iterations":100,"fastSwap":"on","distance":"manhattan","transform":"zscore",
                  "centroid":3435,"initialization":init,"seed":123456789}})
}
fn run(ds: &Dataset, s: Value) -> Result<Value, String> {
    Spec::parse(s)?.run(ds, None)
}
#[test]
fn sdoh_matches_geoda_and_independent_manhattan_sums() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ChicagoSDOH.geojson")).unwrap();
    let reference: Value = serde_json::from_str(REF).unwrap();
    for (name, spec) in [
        ("medians", medians()),
        ("lab", pam("lab")),
        ("build", pam("build")),
    ] {
        let r = run(&ds, spec).unwrap();
        let c = &reference["cases"][name];
        let m = name == "medians";
        assert_eq!(r[if m { "labels" } else { "values" }], c["labels"]);
        if !m {
            assert_eq!(r["medoids"], c["medoids"]);
        }
        let d = &r["distances"];
        for (actual, key) in [
            (&d["total"], "total"),
            (&d["within"], "within"),
            (&d["ratio"], "distanceRatio"),
            (if m { &r["ratio"] } else { &d["betweenRatio"] }, "ratio"),
        ] {
            assert!(
                (actual.as_f64().unwrap() - c[key].as_f64().unwrap()).abs() < 1e-8,
                "{name} {key}"
            );
        }
    }
}
#[test]
fn require_supported_initializers_distances_and_inputs() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ChicagoSDOH.geojson")).unwrap();
    for (key, val) in [
        ("distance", json!("euclidean")),
        ("init", json!("kmeans++")),
        ("elbow", json!(true)),
    ] {
        let mut s = medians();
        s["options"][key] = val;
        assert!(run(&ds, s).is_err());
    }
    let mut both = pam("lab");
    both["x"] = json!(["Pop2014"]);
    assert!(run(&ds, both).is_err());
    let mut bad = pam("lab");
    bad["options"]["centroid"] = json!(987654);
    assert!(run(&ds, bad).is_err());
    assert!(run(&ds, pam("other")).is_err());
    // A tiny sample should not request a larger LAB subsample than n.
    let tiny =
        geoda_plot_core::csv::read(b"x,y\n1,3\n1,3\n4,2\n4,2\n", &Default::default()).unwrap();
    let mut s = pam("lab");
    s["x"] = json!(["x", "y"]);
    s["options"]["centroid"] = json!(null);
    s["options"]["k"] = json!(2);
    let r = run(&tiny, s.clone()).unwrap();
    assert_eq!(r["distances"]["within"], 0.);
    s["options"]["k"] = json!(3);
    assert!(run(&tiny, s).is_err());
}
