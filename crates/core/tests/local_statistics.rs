use geoda_plot_core::{
    dataset::Dataset,
    lisa::local_statistics::run,
    weights::{Contiguity, Weights},
};
use serde_json::{json, Value};

fn names(v: &[&str]) -> Vec<String> {
    v.iter().map(|s| s.to_string()).collect()
}

fn oaxaca() -> (Dataset, Weights) {
    let bytes = std::fs::read(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../assets/demo/Oaxaca.geojson"
    ))
    .unwrap();
    let ds = Dataset::from_geojson(&bytes).unwrap();
    let weights = Weights::build(&ds, Contiguity::Queen).unwrap();
    (ds, weights)
}

fn cluster_counts(v: &Value) -> Vec<usize> {
    let mut counts = vec![0; 5];
    for i in 0..570 {
        let k = if v["p"][i].as_f64().unwrap() <= 0.05 {
            v["quadrant"][i].as_u64().unwrap() as usize
        } else {
            0
        };
        counts[k] += 1;
    }
    counts
}

#[test]
fn oaxaca_rows_match_classic_geoda() {
    let (ds, w) = oaxaca();
    let bytes = std::fs::read(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/reference/lisa27-legacy.json"
    ))
    .unwrap();
    let reference: Value = serde_json::from_slice(&bytes).unwrap();
    for kind in ["medianLocal", "gearyLocal", "getis", "getisStar"] {
        let r = run(
            &ds,
            &w,
            kind,
            &names(&["p_PHA10"]),
            999,
            123456789,
            0.05,
            &json!({}),
        )
        .unwrap();
        let expected = &reference["cases"][kind];
        eprintln!("{kind} {:?} {}", cluster_counts(&r), r["center"]);
        for field in ["local", "p", "quadrant"] {
            for i in 0..570 {
                let a = r[field][i].as_f64().unwrap();
                let b = expected[field][i].as_f64().unwrap();
                assert!((a - b).abs() <= 1e-11, "{kind} {field} row {i}: {a} vs {b}");
            }
        }
    }
}

#[test]
fn rejects_invalid_inputs_and_distinguishes_islands_from_missing_values() {
    let ds = Dataset::from_geojson(br#"{"type":"FeatureCollection","features":[
    {"type":"Feature","geometry":{"type":"Point","coordinates":[0,0]},"properties":{"x":1,"y":2,"zero":0}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[1,0]},"properties":{"x":3,"y":4,"zero":0}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[2,0]},"properties":{"x":5,"y":2,"zero":0}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[3,0]},"properties":{"x":4,"y":6,"zero":0}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[4,0]},"properties":{"x":null,"y":7,"zero":0}}
    ]}"#).unwrap();
    let w = Weights::from_gal(&ds, b"5\n1 2\n2 3\n2 1\n1\n3 1\n1\n4 0\n\n5 0\n\n").unwrap();
    let query =
        |kind: &str, field: &[&str], p: &Value| run(&ds, &w, kind, &names(field), 99, 123, 0.05, p);
    assert!(query("gearyLocal", &["zero"], &json!({})).is_err());
    assert!(query("getis", &["zero"], &json!({})).is_err());
    assert!(query("medianLocal", &["x"], &json!({"ranges":0})).is_err());
    assert!(query("diffLocal", &["x", "x"], &json!({})).is_err());
    assert!(query("ebLocal", &["x", "zero"], &json!({})).is_err());
    for kind in ["medianLocal", "gearyLocal", "getis", "getisStar"] {
        let a = query(kind, &["x"], &json!({})).unwrap();
        assert_eq!(a["quadrant"][3], -1);
        assert_eq!(a["quadrant"][4], -2);
        for i in [3, 4] {
            assert!(a["local"][i].is_null() && a["p"][i].is_null())
        }
    }
    let g = query("getisStar", &["x"], &json!({"standard":false})).unwrap();
    assert_eq!(g["local"][0], 1.);
    let directed = Weights::from_gal(&ds, b"5\n1 2\n2 3\n2 0\n\n3 0\n\n4 0\n\n5 0\n\n").unwrap();
    let r = run(
        &ds,
        &directed,
        "medianLocal",
        &names(&["x"]),
        99,
        123,
        0.05,
        &json!({}),
    )
    .unwrap();
    assert_eq!(r["quadrant"][1], -1);
    assert_eq!(r["quadrant"][2], -1);
    assert_eq!(r["lag"][0], 0.5);
    assert!(r["p"][0].is_number());
}
