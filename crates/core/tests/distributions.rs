//! Cover bin edges, missing values and category ordering in distributions.
use geoda_plot_core::{dataset::Dataset, distributions::run, model::Data};
use serde_json::{json, Value};

fn synthetic(values: Value) -> Dataset {
    let features = values
        .as_array()
        .unwrap()
        .iter()
        .enumerate()
        .map(|(id, v)| {
            json!({"type":"Feature","id":id,"geometry":{"type":"Point","coordinates":[id,0]},
        "properties":{"val":v,"row_id":id}})
        })
        .collect::<Vec<_>>();
    Dataset::from_geojson(
        &serde_json::to_vec(&json!({"type":"FeatureCollection","features":features})).unwrap(),
    )
    .unwrap()
}

#[test]
fn text_histogram_preserves_missing_slots_and_signed_label_order() {
    let ds = synthetic(json!([
        "12", "中", "-2", "2", "12", null, "-11", "No data", "AA", "-5"
    ]));
    let request = json!({"method":"unique","field":"val"});
    let v = run(&ds, &request).unwrap();
    let bins = v["bins"].as_array().unwrap();
    let labels: Vec<_> = bins.iter().map(|b| b["label"].as_str().unwrap()).collect();
    assert_eq!(
        labels,
        ["-11", "-5", "-2", "2", "中", "12", "AA", "No data"]
    );
    assert_eq!(v["summary"], json!({"n":9, "missing":1, "text":true}));
    assert_eq!(bins[5]["slots"], json!([0, 4]));
    assert_eq!(bins[5]["percent"], 20.);
    assert_eq!(bins[7]["slots"], json!([7]));
    assert!(run(&ds, &json!({"method":"histogram","field":"val","bins":7})).is_err());
}

#[test]
fn histogram_includes_right_endpoint_and_keeps_sparse_slot_identity() {
    let ds = synthetic(json!([4., null, 1., 0., 2., 2., 3., null]));
    let v = run(&ds, &json!({"method":"histogram","field":"val","bins":4})).unwrap();
    assert_eq!(v["summary"]["n"], 6);
    assert_eq!(v["summary"]["missing"], 2);
    let bins = v["bins"].as_array().unwrap();
    assert_eq!(bins[0]["slots"], json!([3]));
    assert_eq!(bins[1]["slots"], json!([2]));
    assert_eq!(bins[2]["slots"], json!([4, 5]));
    assert_eq!(bins[3]["slots"], json!([0, 6]));
    assert_eq!(bins[3]["percent"], 25.);
    let custom = run(
        &ds,
        &json!({"method":"custom","field":"val",
        "definition":{"title":"Mixed","breaks":[1.,3.],"colors":["#123456","#aa22bb","#595959"]}}),
    )
    .unwrap();
    assert_eq!(custom["bins"][1]["slots"], json!([2, 4, 5, 6]));
    assert_eq!(custom["bins"][1]["color"], "#aa22bb");
    let unique = run(&ds, &json!({"method":"unique","field":"val"})).unwrap();
    assert_eq!(unique["bins"][2]["slots"], json!([4, 5]));
}

#[test]
fn constant_series_has_one_bar_and_invalid_requests_are_rejected() {
    let ds = synthetic(json!([2., 2., 2., 2.]));
    let fixed = run(&ds, &json!({"method":"histogram","field":"val","bins":7})).unwrap();
    assert_eq!(fixed["bins"].as_array().unwrap().len(), 1);
    assert_eq!(fixed["bins"][0]["count"], 4);
    assert_eq!(fixed["bins"][0]["sdDistance"], 0.);
    let fixed = run(&ds, &json!({"method":"box","field":"val"})).unwrap();
    assert_eq!(fixed["box15"]["lowerSlots"], json!([]));
    assert_eq!(fixed["box30"]["upperSlots"], json!([]));
    for invalid in [
        json!({"method":"histogram","field":"val","bins":0}),
        json!({"method":"histogram","field":"val","bins":201}),
        json!({"method":"unique","field":"absent"}),
        json!({"method":"custom","field":"val","definition":{"title":"Bad","breaks":[0.],"colors":[]}}),
        json!({"method":"box","field":"val","bins":4}),
    ] {
        assert!(run(&ds, &invalid).is_err(), "{invalid}");
    }
}

#[test]
fn oaxaca_volume_one_72_box_plot_matches_box_map_and_sorted_table() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Oaxaca.geojson")).unwrap();
    let mut d = Data::new("Oaxaca".into(), ds).unwrap();
    let values = d
        .study(json!({"model":"distribution","options":{"field":"c_ptot12","method":"box"}}))
        .unwrap();
    for (method, lower, upper) in [("box15", 10, 15), ("box30", 0, 5)] {
        d.set_theme("c_ptot12", "ALTID", "c_ptot12", method, 6)
            .unwrap();
        for (label, index, count) in [("lowerSlots", 0, lower), ("upperSlots", 5, upper)] {
            let slots: Vec<usize> = serde_json::from_value(values[method][label].clone()).unwrap();
            assert_eq!(slots.len(), count);
            let rev = d.table.store.revision().to_string();
            d.table
                .store
                .brush(
                    serde_json::from_value(json!({"phase":"select","mode":"replace",
                "owner":19,"base":rev,"slots":slots}))
                    .unwrap(),
                )
                .unwrap();
            let mask = d.table.store.bits().to_vec();
            assert_eq!(d.theme.box_counts(&mask).unwrap()[index], count);
            d.plot.set_selection(&mask);
            assert_eq!(d.plot.counts().1.iter().sum::<u32>() as usize, count);
            let mut expected = slots
                .iter()
                .map(|i| d.table.dataset().keys[*i].clone())
                .collect::<Vec<_>>();
            let mut actual = Vec::new();
            for start in (0..570).step_by(100) {
                for row in d.table.page(start, 100, Some(0), true).unwrap() {
                    if row["selected"] == true {
                        actual.push(row["key"].as_str().unwrap().to_owned());
                    }
                }
            }
            expected.sort();
            actual.sort();
            assert_eq!(expected, actual);
            let rev = d.table.store.revision().to_string();
            d.select_legend(&rev, "c_ptot12", method, 6, index).unwrap();
            assert_eq!(mask, d.table.store.bits());
        }
    }
}
