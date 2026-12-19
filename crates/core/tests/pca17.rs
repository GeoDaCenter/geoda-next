use geoda_plot_core::{dataset::Dataset, model::Data, project::DataEdit, study::Spec};
use serde_json::{json, Value};

fn banks() -> Data {
    let geo = include_bytes!("../../../assets/demo/ItalyBanks.geojson");
    Data::new("ItalyBanks".into(), Dataset::from_geojson(geo).unwrap()).unwrap()
}

fn spec(solver: &str) -> Value {
    json!({"model":"cluster_tool","method":"pca",
        "x":["CAPRAT13","Z_13","LIQASS_13","NPL_13","LLP_13","INTR_13","DEPO_13","EQLN_13","SERV_13","EXPE_13"],
        "options":{"solver":solver,"transform":"z"}})
}

fn close(v: &Value, expected: f64, tol: f64) {
    assert!(
        (v.as_f64().unwrap() - expected).abs() < tol,
        "{v} vs {expected}"
    );
}

#[test]
fn italy_banks_textbook_2013() {
    // https://lanselin.github.io/introbook_vol2/principal-components.html §2.3.2
    let d = banks();
    let ds = d.table.dataset();
    assert_eq!(ds.keys.len(), 261);
    for solver in ["SVD", "Eigen"] {
        let r = Spec::parse(spec(solver)).unwrap().run(ds, None).unwrap();
        let p = &r["pca"];
        assert_eq!(p["solver"], solver);
        assert_eq!(p["recommended"], 7);
        assert_eq!(p["reaches95"], 8);
        close(&p["cumulative"][6], 0.91632012, 1e-8);
        close(&p["cumulative"][7], 0.95869320, 1e-8);
        assert_eq!(p["kaiser"], 3);
        close(&p["eigenvalues"][0], 2.98675, 5e-6);
        close(&p["proportion"][0], 0.2987, 5e-5);
        close(&p["proportion"][1], 0.1763, 5e-5);
        close(&p["cumulative"][9], 1., 1e-13);
        close(&r["values"][0], 2.2624, 5e-5);
        close(&r["values"][1], 1.1769, 5e-5);
        for (i, j, v) in [
            (0, 5, 0.617),
            (0, 7, 0.573),
            (0, 0, 0.518),
            (1, 3, 0.526),
            (1, 1, 0.311),
        ] {
            close(&p["squared"][i][j], v, 0.0006);
        }
        let loading: Vec<Vec<f64>> = serde_json::from_value(p["loadings"].clone()).unwrap();
        let scores: Vec<Vec<f64>> = serde_json::from_value(p["remaining"].clone()).unwrap();
        for (j, name) in spec(solver)["x"].as_array().unwrap().iter().enumerate() {
            let col = ds.numeric(name.as_str().unwrap());
            let mean = col.iter().sum::<f64>() / 261.;
            let sd = (col.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / 260.).sqrt();
            for (i, raw) in col.iter().enumerate() {
                let z = loading
                    .iter()
                    .enumerate()
                    .map(|(pc, weights)| {
                        let score = if pc < 2 {
                            r["coordinates"][i][pc].as_f64().unwrap()
                        } else {
                            scores[pc - 2][i]
                        };
                        score * weights[j]
                    })
                    .sum::<f64>();
                assert!((z - (raw - mean) / sd).abs() < 1e-11);
            }
        }
    }
}

#[test]
fn save_components_is_atomic_and_preserves_selection() {
    let mut d = banks();
    let s = spec("SVD");
    d.table.rows("0", "replace", &["1".into()]).unwrap();
    let before = d.save().unwrap();
    let edit = |names: Value| {
        serde_json::from_value::<DataEdit>(
            json!({"components":names,"x":s["x"],"options":s["options"]}),
        )
        .unwrap()
    };
    for bad in [json!([]), json!(["PC1", "pc1"]), json!(["PC1", "BankName"])] {
        assert!(d.apply_data(edit(bad)).is_err());
        assert_eq!(d.save().unwrap(), before);
    }
    d.apply_data(edit(json!([
        "PC1", "PC2", "PC3", "PC4", "PC5", "PC6", "PC7"
    ])))
    .unwrap();
    let restored = Data::from_project(&d.save().unwrap()).unwrap();
    assert_eq!(restored.table.store.count(), 1);
    let ds = restored.table.dataset();
    assert_eq!(ds.columns.len(), 108);
    assert!((ds.numeric("PC1")[0] - 2.2624).abs() < 5e-5);
    assert_eq!(restored.table.store.bits(), d.table.store.bits());
}

#[test]
fn reject_bad_inputs() {
    let ds =
        geoda_plot_core::csv::read(b"x,y,z\n1,2,1\n2,,1\n3,4,1\n", &Default::default()).unwrap();
    for x in [
        json!(["x", "y"]),
        json!(["x", "z"]),
        json!(["x", "x"]),
        json!(["x"]),
        json!(["x", "w"]),
    ] {
        let mut s = spec("SVD");
        s["x"] = x;
        assert!(Spec::parse(s).unwrap().run(&ds, None).is_err());
    }
    assert!(Spec::parse(spec("invalid"))
        .unwrap()
        .run(banks().table.dataset(), None)
        .is_err());
}
