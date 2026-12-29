use super::*;
use crate::study::Spec;

fn named(s: &[&str]) -> Vec<String> {
    s.iter().map(|v| v.to_string()).collect()
}

fn close(actual: &Value, expected: &Value) {
    match expected {
        Value::Number(n) if n.is_f64() => {
            let (a, b) = (actual.as_f64().unwrap(), n.as_f64().unwrap());
            assert!((a - b).abs() <= 6e-9, "{a} != {b}");
        }
        Value::Array(b) => {
            let a = actual.as_array().unwrap();
            assert_eq!(a.len(), b.len());
            for (x, y) in a.iter().zip(b) {
                close(x, y);
            }
        }
        Value::Object(b) => {
            assert_eq!(actual.as_object().unwrap().len(), b.len());
            for (k, v) in b {
                close(&actual[k], v);
            }
        }
        _ => assert_eq!(actual, expected),
    }
}

#[test]
fn textbook_commands_match_independent_reference_and_slot_domain() {
    let guerry =
        Dataset::from_geojson(include_bytes!("../../../../assets/demo/Guerry.geojson")).unwrap();
    let sids =
        Dataset::from_geojson(include_bytes!("../../../../assets/demo/SIDS.geojson")).unwrap();
    let spirals =
        Dataset::from_geojson(include_bytes!("../../../../assets/demo/Spirals.geojson")).unwrap();
    let catalog: Vec<Value> =
        serde_json::from_str(include_str!("../../../../tests/lessons/catalog.json")).unwrap();
    let tools: Value =
        serde_json::from_str(include_str!("../../../../apps/shared/analysis-tools.json")).unwrap();
    let mut checked = 0;
    for (name, t) in tools.as_object().unwrap() {
        if !t["id"].as_str().unwrap().starts_with("1.") {
            continue;
        }
        let case = catalog.iter().find(|r| r["id"] == t["id"]).unwrap();
        let ds = match case["data"].as_str().unwrap() {
            "SIDS NC" => &sids,
            "Spirals" => &spirals,
            "Guerry" => &guerry,
            _ => panic!("Unknown exercise"),
        };
        let mut options = t["options"].clone();
        if let Some(keys) = options["keys"].as_str() {
            options["keys"] = json!(keys.split(',').map(str::trim).collect::<Vec<_>>());
        }
        let command =
            Spec::parse(json!({"model":"spatial_tool","method":name,"x":t["x"],"options":options}))
                .unwrap();
        let response = command.run(ds, None).unwrap();
        let mut expected = case["expected"].clone();
        if name == "joins" {
            expected["keys"] = expected.as_object_mut().unwrap().remove("CODE_DE").unwrap();
        }
        close(&response["metrics"], &expected);
        let n = ds.keys.len();
        if t["value"] != "" {
            let values = response["values"].as_array().unwrap();
            assert_eq!(values.len(), n);
            assert!(values.iter().all(Value::is_number));
        }
        let groups = response["groups"].as_array().unwrap();
        assert!(groups
            .iter()
            .any(|g| (1..n).contains(&g["slots"].as_array().unwrap().len())));
        for g in groups {
            let mut seen = vec![false; n];
            for slot in g["slots"].as_array().unwrap() {
                let i = slot.as_u64().unwrap() as usize;
                assert!(!seen[i]);
                seen[i] = true;
            }
        }
        checked += 1;
    }
    assert_eq!(checked, 11);
}

#[test]
fn exact_radius_counts_self_excludes_border_and_preserves_slot_order() {
    // The central point touches one core point in each group, but has
    // only three neighbors counting itself and must not link the groups.
    let x = [-1., 2., 0., 1., -2., 2., -2., 2., -2.];
    let y = [0.; 9];
    let result = density::fit(&x, &y, 1., 4).unwrap();
    assert_eq!(result["values"], json!([1, 2, 0, 2, 1, 2, 1, 2, 1]));
    assert_eq!(result["groups"][0]["slots"], json!([0, 4, 6, 8]));
    let merged = density::fit(&x, &y, 1., 3).unwrap();
    assert_eq!(merged["values"], json!(vec![1; 9]));
    let noise = density::fit(&x, &y, 0.5, 4).unwrap();
    assert_eq!(noise["values"], json!(vec![0; 9]));
    assert!(density::fit(&x, &y, 0., 3).is_err());
    assert!(density::fit(&x, &y, 1., 0).is_err());
}

#[test]
fn calculator_rates_keep_slots_and_exclude_invalid_pairs() {
    let ds = crate::csv::read(
        b"events,pop\n1,100\n2,0\n,100\n3,100\n",
        &Default::default(),
    )
    .unwrap();
    let fields = named(&["events", "pop"]);
    let table = json!({"table":true,"scale":1});
    let calc = |m| run(&ds, m, &fields, &table).unwrap()["values"].clone();
    assert_eq!(calc("rate"), json!([0.01, null, null, 0.03]));
    assert_eq!(calc("risk"), json!([0.5, null, null, 1.5]));
    assert_eq!(calc("eb"), json!([0.02, null, null, 0.02]));
    let z = calc("ebstandard");
    for i in [1, 2] {
        assert!(z[i].is_null());
    }
    let v = 0.5_f64.sqrt();
    assert!((z[0].as_f64().unwrap() + v).abs() < 1e-12);
    assert!((z[3].as_f64().unwrap() - v).abs() < 1e-12);
    for opts in [json!({}), json!({"table":true,"scale":100})] {
        assert!(run(&ds, "ebstandard", &fields, &opts).is_err());
    }
    let graph = [vec![1, 3], vec![0], vec![3], vec![2]];
    let opts: Options = serde_json::from_value(table).unwrap();
    for m in ["spatialrate", "spatialeb"] {
        let r = rate_smoothing::smooth(m, &ds, &fields, &opts, Some(&graph)).unwrap();
        assert_eq!(r["values"], json!([0.02, null, null, null]));
    }
}

#[test]
fn rates_keep_both_periods_on_one_scale_and_reject_bad_denominators() {
    let ds = crate::csv::read(
        b"events,pop,next,zero\n1,10,4,0\n3,90,3,1\n",
        &Default::default(),
    )
    .unwrap();
    let result = run(
        &ds,
        "rate",
        &named(&["events", "pop"]),
        &json!({"scale":100,"classes":2}),
    )
    .unwrap();
    assert_eq!(result["metrics"]["总体率"], 4.);
    assert_eq!(result["metrics"]["断点"], json!([100. / 30.]));
    let change = run(
        &ds,
        "change",
        &named(&["events", "pop", "next", "pop"]),
        &json!({"scale":100}),
    )
    .unwrap();
    assert_eq!(change["periods"][0], result["values"]);
    assert_eq!(change["periods"][1], json!([40., 100. / 30.]));
    assert_eq!(change["values"], json!([30., 0.]));
    for d in ["zero", "unknown"] {
        assert!(run(&ds, "rate", &named(&["events", d]), &json!({})).is_err());
    }
    assert!(run(&ds, "rate", &named(&["events", "pop"]), &json!({"scale":0})).is_err());
    assert!(run(&ds, "change", &named(&["events", "pop"]), &json!({})).is_err());
}

#[test]
fn options_are_live_and_neighborhood_keys_never_use_visible_offsets() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../../assets/demo/Guerry.geojson")).unwrap();
    let vars = named(&["Litercy"]);
    let lag = run(&ds, "lagmean", &vars, &json!({"keys":["75","01"]})).unwrap();
    assert_eq!(lag["metrics"]["邻居均值"], json!([55., 44.75]));
    assert_eq!(
        lag["groups"][0]["slots"],
        json!([ds.index("75"), ds.index("01")])
    );
    assert!(run(&ds, "lagmean", &vars, &json!({"keys":["01","01"]})).is_err());
    assert!(run(&ds, "knn", &[], &json!({"keys":["missing"]})).is_err());
    assert!(run(&ds, "knn", &[], &json!({"k":0})).is_err());
    let near = run(&ds, "knn", &[], &json!({"keys":["75"],"k":1})).unwrap();
    assert_eq!(near["metrics"]["有向边"], 85);
    assert_eq!(near["metrics"]["75"].as_array().unwrap().len(), 1);
    let pair = run(&ds, "correlogram", &vars, &json!({"interval":2000})).unwrap();
    assert_eq!(pair["metrics"]["对数"], json!([3570, 0, 0]));
    assert_eq!(pair["metrics"]["相关"][1], Value::Null);
    assert!(run(&ds, "correlogram", &vars, &json!({"interval":0})).is_err());
    let all = run(&ds, "joins", &vars, &json!({"threshold":0})).unwrap();
    assert_eq!(all["metrics"]["无向边"], 210);
    let p = run(&ds, "correction", &vars, &json!({"permutations":99})).unwrap();
    assert_eq!(p["metrics"]["最小可达 p"], 0.01);
    assert!(run(&ds, "correction", &vars, &json!({"alpha":0})).is_err());
    let swapped = run(
        &ds,
        "bivariate",
        &named(&["Crm_prs", "Litercy"]),
        &json!({}),
    )
    .unwrap();
    close(&swapped["metrics"]["正向"], &json!(-0.02359931));
}

#[test]
fn sids_smoothers_follow_original_rate_routines_for_each_county() {
    let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/SIDS.geojson")).unwrap();
    let reference: Value = serde_json::from_str(include_str!(
        "../../../../tests/reference/rates-legacy.json"
    ))
    .unwrap();
    let cases = reference["cases"].as_object().unwrap();
    assert_eq!(cases.len(), 4);
    for (method, years) in cases {
        let years = years.as_array().unwrap();
        assert_eq!(years.len(), 2);
        for y in years {
            let fields: Vec<String> = serde_json::from_value(y["x"].clone()).unwrap();
            let r = run(&ds, method, &fields, &y["options"]).unwrap();
            close(&r["values"], &y["values"]);
        }
    }
}
