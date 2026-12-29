//! Check partition comparisons and optional geographic validation.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::{json, Value};
const GEO: &[u8] = include_bytes!("../../../assets/demo/Ceara.geojson");
fn run(ds: &Dataset, x: Value, options: Value) -> Result<Value, String> {
    Spec::parse(json!({"model":"cluster_tool","method":"validity22","x":x,"options":options}))?
        .run(ds, None)
}
#[test]
fn match_by_indicator_id_without_spatial_weights() {
    let mut features: Value = serde_json::from_slice(GEO).unwrap();
    for (i, row) in features["features"]
        .as_array_mut()
        .unwrap()
        .iter_mut()
        .enumerate()
    {
        row["properties"]["A"] = json!(if i % 2 == 0 { 50 } else { -2 });
        row["properties"]["B"] = json!(10 * (i % 3));
    }
    let d = Dataset::from_geojson(&serde_json::to_vec(&features).unwrap()).unwrap();
    let match_ids = |ids: Value| {
        Spec::parse(
            json!({"model":"cluster_tool","method":"match22","x":[],"options":{
                "origin":"field:A","target":"field:B","originIds":ids,"weights":"active"
            }}),
        )
        .unwrap()
        .run(&d, None)
    };
    let r = match_ids(json!([-2])).unwrap();
    assert_eq!(r["origin"]["ids"], json!([-2, 50]));
    assert_eq!(r["target"]["ids"], json!([0, 10, 20]));
    assert_eq!(r["comparison"]["counts"][0], json!([31, 31, 30]));
    for bad in [json!([]), json!([1]), json!([50, 50])] {
        assert!(match_ids(bad).is_err());
    }
}

#[test]
fn geographic_compactness_is_opt_in_and_keeps_the_same_graph() {
    let d = Dataset::from_geojson(GEO).unwrap();
    let solve = |epsg: u32| {
        run(
            &d,
            json!([]),
            json!({"origin":"field:micro_code","target":"","epsg":epsg}),
        )
        .unwrap()["origin"]
            .clone()
    };
    let planar = solve(3857);
    let degrees = solve(4326);
    assert_eq!(degrees["connected"], true);
    assert_eq!(degrees["joins"], planar["joins"]);
    let area = |v: &Value| v["detail"][0]["area"].as_f64().unwrap();
    assert!(area(&degrees) > 0. && area(&planar) > 1e9 * area(&degrees));
}

#[test]
fn chapter12_variation_and_match() {
    let d = Dataset::from_geojson(GEO).unwrap();
    let reference: Value = serde_json::from_str(include_str!(
        "../../../tests/reference/validity22-legacy.json"
    ))
    .unwrap();
    let x = reference["fields"].clone();
    let a = run(&d, x.clone(), json!({})).unwrap();
    let first = &a["origin"]["detail"][0];
    assert_eq!(first["fragmentation"]["n"], 9);
    assert!((first["ratio"].as_f64().unwrap() - 0.405).abs() < 0.0005);
    assert!((a["comparison"]["ari"].as_f64().unwrap() - 0.352).abs() < 0.0005);
    let b = run(&d, x.clone(), json!({"origin":"skater"})).unwrap();
    assert_eq!(
        b["comparison"]["counts"][1],
        json!([6, 4, 11, 10, 8, 1, 0, 0, 0, 1, 0, 0])
    );
    let c = run(&d, x, json!({"origin":"schc","target":"redcap"})).unwrap();
    assert_eq!(c["origin"]["detail"][0]["diameter"], 19);
    assert!((c["comparison"]["ari"].as_f64().unwrap() - 0.910).abs() < 0.0005);
}
#[test]
fn compare_arbitrary_saved_ids_and_degenerate_partitions() {
    let mut features: Value = serde_json::from_slice(GEO).unwrap();
    for (i, f) in features["features"]
        .as_array_mut()
        .unwrap()
        .iter_mut()
        .enumerate()
    {
        f["properties"]["A"] = json!(if i % 2 == 0 { 99 } else { -12 });
        f["properties"]["B"] = json!(i % 2);
        f["properties"]["C"] = json!(i % 3);
    }
    let d = Dataset::from_geojson(&serde_json::to_vec(&features).unwrap()).unwrap();
    let a = run(
        &d,
        json!([]),
        json!({"origin":"field:A","target":"field:B"}),
    )
    .unwrap();
    assert_eq!(a["origin"]["ids"], json!([-12, 99]));
    assert_eq!(a["comparison"]["ari"], 1.);
    assert!(a["comparison"]["nid"].as_f64().unwrap() < 1e-12);
    let b = run(
        &d,
        json!([]),
        json!({"origin":"field:B","target":"field:C"}),
    )
    .unwrap();
    assert_eq!(
        b["comparison"]["counts"],
        json!([[31, 30, 31], [31, 31, 30]])
    );
    for bad in [
        "field:state_code",
        "field:gdpcap",
        "field:unknown",
        "field:code7",
        "ward",
        "unknown",
    ] {
        assert!(run(&d, json!([]), json!({"origin":bad,"target":"field:A"})).is_err());
    }
    for bad in [
        json!({"epsg":4325}),
        json!({"weights":"active"}),
        json!({"k":0}),
        json!({"target":"unknown"}),
        json!({"x":1}),
    ] {
        assert!(run(&d, json!(["mobility", "housing"]), bad).is_err());
    }
}
