//! Reproduce the Italy Banks and Oaxaca multidimensional scaling examples.
use geoda_plot_core::{dataset::Dataset, study::Spec};
use serde_json::json;

#[test]
fn banks_mds_figures_3_3_3_8_3_9() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/ItalyBanks.geojson")).unwrap();
    let x = [
        "CAPRAT13",
        "Z_13",
        "LIQASS_13",
        "NPL_13",
        "LLP_13",
        "INTR_13",
        "DEPO_13",
        "EQLN_13",
        "SERV_13",
        "EXPE_13",
    ];
    for (method, distance, stress, rank, it) in [
        ("classic", "euclidean", 0.3940827362, 0.80365188, 0),
        ("smacof", "euclidean", 0.5927578793, 0.90992263, 421),
        ("smacof", "manhattan", 0.3634796398, 0.78208828, 713),
    ] {
        let s = json!({"model":"cluster_tool","method":"mds","x":x,"options":{"algorithm":method,"distance":distance,"match":"dimensions","neighbors":6}});
        let r = Spec::parse(s).unwrap().run(&ds, None).unwrap();
        let overlap = &r["mds"]["intersection"];
        let expected = match it {
            0 => 97,
            421 => 109,
            _ => 108,
        };
        assert_eq!(overlap["links"], expected);
        geoda_plot_core::weights::Weights::from_gal(
            &ds,
            overlap["intersection"].as_str().unwrap().as_bytes(),
        )
        .unwrap();
        let m = &r["metrics"];
        assert!((m["stress"].as_f64().unwrap() - stress).abs() < 1e-7, "{m}");
        assert!((m["rank"].as_f64().unwrap() - rank).abs() < 1e-7, "{m}");
        assert_eq!(m["iterations"].as_u64().unwrap_or(0), it);
        assert_eq!(r["mds"]["converged"], true);
    }
    let s = json!({"model":"cluster_tool","method":"mds","x":x,"options":{"algorithm":"classic","power":true,"match":"variables","neighbors":6,"ties":"last"}});
    let r = Spec::parse(s).unwrap().run(&ds, None).unwrap();
    assert_eq!(r["mds"]["converged"], true);
    assert!((r["metrics"]["stress"].as_f64().unwrap() - 0.3940827362).abs() < 1e-8);
    let cards = r["mds"]["intersection"]["card"].as_array().unwrap();
    for (m, n) in [155, 82, 18, 6].iter().enumerate() {
        assert_eq!(cards.iter().filter(|v| **v == m).count(), *n);
    }
    let s = json!({"model":"cluster_tool","method":"mds","x":x,"options":{"algorithm":"classic","match":"variables","neighbors":6}});
    let r = Spec::parse(s).unwrap().run(&ds, None).unwrap();
    let counts = r["mds"]["intersection"]["card"].as_array().unwrap();
    for (m, n) in [155, 81, 19, 6].iter().enumerate() {
        assert_eq!(counts.iter().filter(|v| **v == m).count(), *n);
    }
    for options in [
        json!({"match":"variables","ties":"no"}),
        json!({"power":true,"algorithm":"smacof"}),
        json!({"neighbors":0,"match":"variables"}),
        json!({"distance":"manhattan"}),
        json!({"dimensions":4}),
        json!({"iterations":0}),
        json!({"epsilon":0}),
    ] {
        let spec = json!({"model":"cluster_tool","method":"mds","x":x,"options":options});
        assert!(Spec::parse(spec).unwrap().run(&ds, None).is_err());
    }
}

#[test]
fn oaxaca_metric_transforms_and_centering() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Oaxaca.geojson")).unwrap();
    let run = |method: &str| {
        let s = json!({"model":"cluster_tool","method":"mds","x":["ALTID","ppov_10","ppov_20"],
            "options":{"algorithm":"classic","transform":method}});
        Spec::parse(s).unwrap().run(&ds, None).unwrap()
    };
    let fit = run("z");
    for (key, expected) in [("stress", 0.055), ("rank", 0.994)] {
        assert!((fit["metrics"][key].as_f64().unwrap() - expected).abs() < 0.00051);
    }
    for (left, right) in [("raw", "center"), ("adjust", "range")] {
        let a = run(left);
        let b = run(right);
        for (p, q) in a["coordinates"]
            .as_array()
            .unwrap()
            .iter()
            .zip(b["coordinates"].as_array().unwrap())
        {
            for i in 0..2 {
                assert!((p[i].as_f64().unwrap() - q[i].as_f64().unwrap()).abs() < 1e-8);
            }
        }
    }
    assert!(run("mad")["metrics"]["stress"].is_number());
}
