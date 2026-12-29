//! Compare dendrograms with GeoDa and save a tree cut back to the table.
use geoda_plot_core::{dataset::Dataset, model::Data, project::DataEdit, study::Spec};
use serde_json::{json, Value};
const GEO: &[u8] = include_bytes!("../../../assets/demo/ChicagoCCA.geojson");
const LEGACY: &str = include_str!("../../../tests/reference/hierarchy18-legacy.json");
fn fit(ds: &Dataset, x: &Value, k: usize, options: Value) -> Result<Value, String> {
    Spec::parse(json!({"model":"ward","k":k,"x":x,"options":options}))?.run(ds, None)
}
#[test]
fn seven_complete_dendrograms_from_geoda_fastcluster() {
    let ds = Dataset::from_geojson(GEO).unwrap();
    let reference: Value = serde_json::from_str(LEGACY).unwrap();
    for (name, case) in reference["cases"].as_object().unwrap() {
        let (linkage, distance) = name.split_once('-').unwrap();
        let r = fit(
            &ds,
            &reference["fields"],
            5,
            json!({"linkage":linkage,"distance":distance}),
        )
        .unwrap();
        assert_eq!(r["labels"], case["labels"], "{name}");
        let a = r["merges"].as_array().unwrap();
        assert_eq!(a.len(), 76);
        for (i, pair) in a.iter().enumerate() {
            let want = &case["merges"][i];
            for j in 0..2 {
                assert_eq!(pair[j].as_f64(), want[j].as_f64(), "{name} at {i}");
            }
            assert!((pair[2].as_f64().unwrap().sqrt() - want[2].as_f64().unwrap()).abs() < 1e-10);
        }
        for metric in ["within", "ratio"] {
            assert!((r[metric].as_f64().unwrap() - case[metric].as_f64().unwrap()).abs() < 1e-9);
        }
        assert_eq!(r["cuts"].as_array().unwrap().len(), 19);
        for k in 2usize..=20 {
            let cut = &r["cuts"][k - 2];
            assert_eq!(cut["k"], k);
            assert_eq!(cut["labels"].as_array().unwrap().len(), 77);
            assert_eq!(cut["sizes"].as_array().unwrap().len(), k);
        }
    }
}
#[test]
fn save_ward_cut_to_chicago_table_without_losing_selection() {
    let ds = Dataset::from_geojson(GEO).unwrap();
    let reference: Value = serde_json::from_str(LEGACY).unwrap();
    let r = fit(&ds, &reference["fields"], 2, json!({"linkage":"ward"})).unwrap();
    let cut = &r["cuts"][3];
    assert_eq!(cut["sizes"], json!([21, 15, 15, 13, 13]));
    let labels: Vec<usize> = serde_json::from_value(cut["labels"].clone()).unwrap();
    let keys: Vec<_> = labels
        .iter()
        .zip(&ds.keys)
        .filter_map(|(c, key)| (*c == 3).then_some(key.clone()))
        .collect();
    let edit: DataEdit = serde_json::from_value(
        json!({"fields":[{"field":"CLward","values":labels}],"keys":ds.keys}),
    )
    .unwrap();
    let mut data = Data::new("ChicagoCCA".into(), ds).unwrap();
    data.table.rows("0", "replace", &keys).unwrap();
    data.apply_data(edit).unwrap();
    let d = Data::from_project(&data.save().unwrap()).unwrap();
    assert_eq!(d.table.store.count(), 15);
    assert_eq!(d.table.store.bits(), d.plot.selection());
    let ds = d.table.dataset();
    assert_eq!(ds.numeric("CLward"), ds.numeric("CLhc5"));
}
#[test]
fn invalid_settings_ties_and_transforms() {
    let ds = geoda_plot_core::csv::read(
        b"x,y,z\n0,1,3\n0,1,3\n1,0,3\n1,0,3\n2,1,3\n",
        &Default::default(),
    )
    .unwrap();
    let x = json!(["x", "y"]);
    for method in ["single", "complete", "average", "ward"] {
        for transform in ["raw", "zscore", "range", "adjust", "demean", "mad"] {
            let options = json!({"linkage":method,"transform":transform});
            let a = fit(&ds, &x, 3, options.clone()).unwrap();
            assert_eq!(a["sizes"], json!([2, 2, 1]));
            assert_eq!(a["labels"], json!([1, 1, 2, 2, 3]));
            assert_eq!(a["merges"], fit(&ds, &x, 5, options).unwrap()["merges"]);
        }
    }
    for bad in [
        json!({"linkage":"ward","distance":"manhattan"}),
        json!({"linkage":"bogus"}),
        json!({"linkage":"single","order":"nonsense"}),
    ] {
        assert!(fit(&ds, &x, 2, bad).is_err());
    }
    for k in [0, 1, 6, 22] {
        assert!(fit(&ds, &x, k, json!({"linkage":"single"})).is_err());
    }
    for bad in [json!(["z"]), json!(["x", "x"]), json!([])] {
        assert!(fit(&ds, &bad, 2, json!({"linkage":"single"})).is_err());
    }
}
