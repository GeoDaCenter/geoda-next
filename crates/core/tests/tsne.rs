//! Check t-SNE replay, iteration costs and the allowed neighborhood sizes.
use geoda_plot_core::{dataset::Dataset, study::Spec, weights::Weights};
use serde_json::{json, Value};
fn run(ds: &Dataset, options: Value) -> Result<Value, String> {
    let x = "CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13"
        .split_whitespace()
        .collect::<Vec<_>>();
    Spec::parse(json!({"model":"cluster_tool","method":"tsne","x":x,"options":options}))?
        .run(ds, None)
}
fn options() -> Value {
    json!({"perplexity":30,"theta":0.5,"iterations":301,"learningRate":200,
        "momentum":0.5,"finalMomentum":0.8,"switch":250,"seed":12345})
}
#[test]
fn iteration_costs_local_fit_and_replay() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ItalyBanks.geojson")).unwrap();
    let mut opts = options();
    let legacy = run(&ds, opts.clone()).unwrap();
    opts["trace"] = json!(true);
    opts["localFit"] = json!(true);
    opts["matchTest"] = json!({"match":"dimensions","neighbors":6});
    let r = run(&ds, opts.clone()).unwrap();
    for key in ["points", "values", "metrics", "groups"] {
        assert_eq!(legacy[key], r[key]);
    }
    let frames = r["frames"].as_array().unwrap();
    assert_eq!(frames.len(), 8);
    for (i, t) in [50, 100, 150, 200, 250, 300, 301].iter().enumerate() {
        assert_eq!(frames[i + 1]["iteration"], *t);
        assert_eq!(r["trace"][i]["iteration"], *t);
    }
    assert!((r["trace"][0]["error"].as_f64().unwrap() - 55.2816620684916).abs() < 1e-10);
    assert!(r["trace"][4]["error"].as_f64().unwrap() > 20.);
    assert!(r["trace"][5]["error"].as_f64().unwrap() < 2.);
    assert_eq!(frames.last().unwrap()["points"], r["points"]);
    let fit = &r["intersection"];
    for key in ["attribute", "intersection"] {
        Weights::from_gal(&ds, fit[key].as_str().unwrap().as_bytes()).unwrap();
    }
    let rows = fit["neighbors"].as_array().unwrap();
    assert_eq!(rows.len(), 261);
    for (i, row) in rows.iter().enumerate() {
        assert!(!row.as_array().unwrap().contains(&json!(i)));
        assert_eq!(
            row.as_array().unwrap().len(),
            fit["card"][i].as_u64().unwrap() as usize
        );
    }
    for (i, k) in [1, 2, 4, 6, 8].iter().enumerate() {
        assert_eq!(r["localFit"][i]["k"], *k);
    }
    opts["matchTest"] = json!({"match":"variables","neighbors":6,"ties":"last"});
    let other = run(&ds, opts).unwrap();
    assert_eq!(other["intersection"]["links"], 136);
    assert_eq!(r["points"], other["points"]);
}
#[test]
fn invalid_neighbor_and_perplexity_options() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ItalyBanks.geojson")).unwrap();
    let mut opts = options();
    opts["iterations"] = json!(2);
    opts["switch"] = json!(1);
    for edit in [
        json!({"perplexity":87}),
        json!({"matchTest":{"neighbors":0,"match":"dimensions"}}),
        json!({"matchTest":{"match":"nonsense"}}),
        json!({"matchTest":{"match":"dimensions","compare":["Z_13","Z_13"]}}),
        json!({"localFit":"false"}),
        json!({"trace":1}),
    ] {
        let mut next = opts.clone();
        next.as_object_mut()
            .unwrap()
            .extend(edit.as_object().unwrap().clone());
        assert!(run(&ds, next).is_err(), "{edit}");
    }
}
