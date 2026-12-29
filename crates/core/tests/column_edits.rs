//! GeoDa, vol. 1 §2.4.1. Exercise the public edit protocol used on both hosts.
use geoda_plot_core::{csv, dataset::Dataset, model::Data, selection::Mode};
use serde_json::{json, Value};
use std::sync::Arc;

fn edit(d: &mut Data, payload: Value) -> Result<(), String> {
    d.apply_data(serde_json::from_value(json!({"variable":payload})).unwrap())
}
fn col(d: &Data, name: &str) -> usize {
    d.table
        .dataset()
        .columns
        .iter()
        .position(|c| c == name)
        .unwrap()
}
fn value(d: &Data, row: usize, name: &str) -> Value {
    d.table.dataset().cell(row, col(d, name))
}
fn roundtrip(d: &Data) -> Data {
    let bytes = d.save().unwrap();
    let restored = Data::from_project(&bytes).unwrap();
    assert!(restored.save().unwrap() == bytes);
    assert_eq!(restored.table.store.bits(), d.table.store.bits());
    restored
}

#[test]
fn chicago_community_ids_become_exact_integers_in_source_order() {
    // The published copy has the 77 IDs as numbers. Recreate the original
    // string column from those IDs to exercise the conversion in Fig. 2.17.
    let mut source: Value =
        serde_json::from_slice(include_bytes!("../../../assets/demo/ChicagoCCA.geojson")).unwrap();
    for f in source["features"].as_array_mut().unwrap() {
        assert_eq!(
            f["id"].as_str().unwrap().parse::<f64>().unwrap(),
            f["properties"]["area_num_1"].as_f64().unwrap()
        );
        f["properties"]["area_num_1"] = f["id"].clone();
    }
    let ds = Dataset::from_geojson(&serde_json::to_vec(&source).unwrap()).unwrap();
    let mut d = Data::new("ChicagoCCA".into(), ds).unwrap();
    assert_eq!(value(&d, 0, "area_num_1"), "35");
    edit(&mut d,json!({"action":"set","field":"area_num_1","name":"area_num_1","format":{"kind":"integer"}})).unwrap();
    let restored = roundtrip(&d);
    let ds = restored.table.dataset();
    let index = col(&restored, "area_num_1");
    assert_eq!(ds.keys.len(), 77);
    assert_eq!(ds.variable_info()[index]["format"]["kind"], "integer");
    for (i, r) in ds.sorted(index, false).into_iter().enumerate() {
        assert_eq!(ds.keys[r], (i + 1).to_string());
        assert_eq!(ds.cell(r, index).as_f64(), Some((i + 1) as f64));
    }
}

#[test]
fn chicago_dates_precision_and_arrow_sharing() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Carjackings.geojson")).unwrap();
    let mut d = Data::new("Carjackings".into(), ds).unwrap();
    d.set_theme("Longitude", "Latitude", "Longitude", "quantile", 5)
        .unwrap();
    let selected: Vec<_> = (0..d.rows.len())
        .filter(|&i| value(&d, i, "Date").as_str().unwrap().starts_with("11/"))
        .collect();
    assert_eq!(selected.len(), 207);
    d.table.store.apply(0, Mode::Replace, &selected).unwrap();
    let old = d.save().unwrap();
    let legacy: Value = serde_json::from_slice(&old).unwrap();
    assert!(legacy["layers"][0]["dataset"].get("formats").is_none());
    assert!(Data::from_project(&old).unwrap().save().unwrap() == old);
    let arrays = d.table.dataset().arrow_batch().columns().to_vec();
    let when = col(&d, "Date");
    let coords = d.rows.clone();
    let colors = d.theme.colors.clone();
    let date = json!({"action":"set","field":"Date","name":"Date","format":{"kind":"datetime"},"pattern":"%m/%d/%Y %I:%M:%S %p"});
    let mut bad = date.clone();
    bad["pattern"] = json!("%Y-%m-%d");
    assert!(edit(&mut d, bad).is_err());
    assert!(d.save().unwrap() == old);
    edit(&mut d, date).unwrap();
    assert_eq!(value(&d, 0, "Date"), "2020-12-11 23:45:00");
    let month: Vec<_> = (0..d.rows.len())
        .filter(|&i| {
            value(&d, i, "Date")
                .as_str()
                .unwrap()
                .starts_with("2020-11-")
        })
        .collect();
    assert_eq!(selected, month);
    let fmt = json!({"kind":"number","style":"dot","digits":4});
    edit(
        &mut d,
        json!({"action":"set","field":"Longitude","name":"East","format":fmt}),
    )
    .unwrap();
    assert_eq!(value(&d, 0, "East").as_f64(), Some(-87.648174955));
    assert_eq!(d.theme.x, "East");
    assert_eq!(d.theme.field, "East");
    assert_eq!(d.theme.colors, colors);
    assert_eq!(d.rows, coords);
    assert_eq!(d.table.store.bits(), d.plot.selection());
    for (i, a) in arrays.iter().enumerate() {
        assert_eq!(
            Arc::ptr_eq(a, d.table.dataset().arrow_batch().column(i)),
            i != when + 1
        );
    }
    let restored = roundtrip(&d);
    assert_eq!(
        restored.table.dataset().variable_info()[col(&restored, "East")]["format"],
        fmt
    );
    assert_eq!(restored.table.store.count(), 207);
    assert_eq!(value(&restored, 0, "Date"), "2020-12-11 23:45:00");
}

fn small() -> Data {
    let ds = csv::read(
        b"id,x,y\nA,8,4\nB,1,6\nC,3,0\n",
        &csv::Options {
            id: Some("id".into()),
            ..Default::default()
        },
    )
    .unwrap();
    Data::new("Small".into(), ds).unwrap()
}

#[test]
fn edit_uses_stable_key_after_sort_and_preserves_brush() {
    let mut d = small();
    d.table.store.apply(0, Mode::Replace, &[1]).unwrap();
    let x = col(&d, "x");
    let sorted = d.table.page(0, 3, Some(x), false).unwrap();
    assert_eq!(sorted[0]["key"], "B");
    let previous = d.rows.clone();
    edit(
        &mut d,
        json!({"action":"cell","field":"x","key":sorted[0]["key"],"input":"22.4"}),
    )
    .unwrap();
    assert_eq!(value(&d, 1, "x").as_f64(), Some(22.4));
    assert_eq!(value(&d, 0, "x").as_f64(), Some(8.));
    assert_ne!(previous[1][2], d.rows[1][2]);
    assert_eq!(d.table.page(0, 3, Some(x), false).unwrap()[2]["key"], "B");
    edit(
        &mut d,
        json!({"action":"add","name":"Temporary","format":{"kind":"number"},"initial":"0"}),
    )
    .unwrap();
    edit(
        &mut d,
        json!({"action":"set","field":"Temporary","name":"Temp","format":{"kind":"number"}}),
    )
    .unwrap();
    edit(
        &mut d,
        json!({"action":"cell","field":"Temp","key":"B","input":null}),
    )
    .unwrap();
    assert!(value(&d, 1, "Temp").is_null());
    assert_eq!(
        d.table.dataset().variable_info()[col(&d, "Temp")]["missing"],
        1
    );
    let mut d = roundtrip(&d);
    edit(
        &mut d,
        json!({"action":"drop","field":"Temp","confirm":"Temp"}),
    )
    .unwrap();
    assert!(!d.table.dataset().columns.iter().any(|c| c == "Temp"));
    edit(&mut d, json!({"action":"drop","field":"x","confirm":"x"})).unwrap();
    assert_eq!(d.theme.x, "y");
    assert_eq!(d.table.store.bits(), [0, 1, 0]);
    assert_eq!(d.table.store.bits(), d.plot.selection());
    let before = d.save().unwrap();
    assert!(edit(&mut d, json!({"action":"drop","field":"y","confirm":"y"})).is_err());
    assert!(before == d.save().unwrap());
    roundtrip(&d);
}

#[test]
fn invalid_conversion_delete_and_restore_leave_everything_intact() {
    let mut d = small();
    let before = d.save().unwrap();
    for invalid in [
        json!({"action":"cell","field":"x","key":"X","input":"1"}),
        json!({"action":"cell","field":"x","key":"A","input":"1e999"}),
        json!({"action":"cell","field":"x","key":"A","input":"NaN"}),
        json!({"action":"cell","field":"x","key":"A","input":"9007199254740993"}),
        json!({"action":"add","name":"geometry","format":{"kind":"number"},"initial":"1"}),
        json!({"action":"add","name":"__GEODA_ID","format":{"kind":"number"},"initial":"1"}),
        json!({"action":"add","name":"XX","format":{"kind":"integer"},"initial":"2.5"}),
        json!({"action":"add","name":"XX","format":{"kind":"integer"},"initial":"9007199254740993"}),
        json!({"action":"add","name":"XX","format":{"kind":"text"},"initial":"s".repeat(4097)}),
        json!({"action":"set","field":"x","name":"Y","format":{"kind":"number"}}),
        json!({"action":"set","field":"x","name":"x","format":{"kind":"number","digits":16}}),
        json!({"action":"drop","field":"x","confirm":""}),
    ] {
        assert!(
            edit(&mut d, invalid.clone()).is_err(),
            "accepted {:?}",
            invalid["action"]
        );
        assert_eq!(before, d.save().unwrap());
    }
    for malformed in [
        json!({"absent":{"kind":"number"}}),
        json!({"x":{"kind":"text"}}),
        json!({"x":{"kind":"number","digits":16}}),
        json!({"id":{"kind":"datetime"}}),
    ] {
        let mut snap = d.table.dataset().snapshot();
        snap["formats"] = malformed;
        assert!(Dataset::from_snapshot(snap).is_err());
    }
}

#[test]
fn active_lisa_prevents_source_mutation_but_allows_display_options() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
    let mut d = Data::new("Guerry".into(), ds).unwrap();
    d.analyze(
        serde_json::from_value(
            json!({"field":"Litercy","method":"queen","seed":12345,"permutations":99,"alpha":0.05}),
        )
        .unwrap(),
    )
    .unwrap();
    let before = d.save().unwrap();
    let result = d.analysis.as_ref().unwrap().summary();
    assert!(edit(
        &mut d,
        json!({"action":"cell","field":"Litercy","key":"75","input":"1"})
    )
    .is_err());
    assert!(before == d.save().unwrap());
    edit(&mut d,json!({"action":"set","field":"Litercy","name":"Litercy","format":{"kind":"number","digits":3}})).unwrap();
    assert_eq!(d.analysis.as_ref().unwrap().summary(), result);
    roundtrip(&d);
}

fn step(d: &mut Data, direction: &str) -> Result<(), String> {
    d.apply_data(serde_json::from_value(json!({"history":direction})).unwrap())
}

#[test]
fn table_history_is_atomic_selection_safe_and_session_only() {
    let mut d = small();
    let before = d.save().unwrap();
    edit(
        &mut d,
        json!({"action":"cell","field":"x","key":"B","input":null}),
    )
    .unwrap();
    edit(
        &mut d,
        json!({"action":"set","field":"x","name":"xx","format":{"kind":"integer"}}),
    )
    .unwrap();
    edit(&mut d, json!({"action":"drop","field":"xx","confirm":"xx"})).unwrap();
    let dropped = d.save().unwrap();
    assert!(step(&mut roundtrip(&d), "undo").is_err());
    step(&mut d, "undo").unwrap();
    assert!(value(&d, 1, "xx").is_null());
    assert!(edit(
        &mut d,
        json!({"action":"cell","field":"xx","key":"B","input":"3.5"})
    )
    .is_err());
    assert_eq!(d.metadata()["tableRedo"]["label"], "Delete xx");
    step(&mut d, "undo").unwrap();
    step(&mut d, "undo").unwrap();
    assert_eq!(d.save().unwrap(), before);
    for _ in 0..3 {
        step(&mut d, "redo").unwrap();
    }
    assert_eq!(d.save().unwrap(), dropped);
    d.table.store.apply(0, Mode::Replace, &[1]).unwrap();
    step(&mut d, "undo").unwrap();
    assert_eq!(d.table.store.count(), 1);
    edit(
        &mut d,
        json!({"action":"cell","field":"xx","key":"B","input":"7"}),
    )
    .unwrap();
    assert!(step(&mut d, "redo").is_err());
    assert_eq!(value(&d, 1, "xx").as_f64(), Some(7.));
}

#[test]
fn history_respects_new_time_dependencies_and_tracks_renames() {
    let mut d = small();
    edit(
        &mut d,
        json!({"action":"add","name":"t","format":{"kind":"number"},"initial":"1"}),
    )
    .unwrap();
    d.edit_time(
        serde_json::from_value(json!({"action":"define","labels":["A","B"],
        "groups":[{"name":"Period","fields":["x","t"]}]}))
        .unwrap(),
    )
    .unwrap();
    let before = d.save().unwrap();
    assert!(step(&mut d, "undo").unwrap_err().contains("Time Editor"));
    assert_eq!(d.save().unwrap(), before);
    assert!(edit(
        &mut d,
        json!({"action":"set","field":"t","name":"t","format":{"kind":"text"}})
    )
    .is_err());
    edit(
        &mut d,
        json!({"action":"set","field":"t","name":"end","format":{"kind":"number"}}),
    )
    .unwrap();
    assert_eq!(d.theme.time.as_ref().unwrap().groups[0].fields[1], "end");
    step(&mut d, "undo").unwrap();
    assert_eq!(d.save().unwrap(), before);
    step(&mut d, "redo").unwrap();
    assert_eq!(d.theme.time.as_ref().unwrap().groups[0].fields[1], "end");
}

#[test]
fn switching_layers_keeps_bounded_histories_separate_even_with_the_same_keys() {
    let mut d = small();
    let change = |d: &mut Data, input: usize| {
        edit(
            d,
            json!({"action":"cell","field":"x","key":"A","input":input.to_string()}),
        )
        .unwrap();
    };
    for input in 10..32 {
        change(&mut d, input);
    }
    d.add(small()).unwrap();
    assert!(step(&mut d, "undo").is_err());
    change(&mut d, 101);
    let switch = |d: &mut Data, index: usize| {
        d.edit(serde_json::from_value(json!({"action":"activate","index":index})).unwrap())
            .unwrap();
    };
    switch(&mut d, 0);
    assert_eq!(value(&d, 0, "x").as_f64(), Some(31.));
    for _ in 0..20 {
        step(&mut d, "undo").unwrap();
    }
    assert!(step(&mut d, "undo").is_err());
    assert_eq!(value(&d, 0, "x").as_f64(), Some(11.));
    switch(&mut d, 1);
    assert_eq!(value(&d, 0, "x").as_f64(), Some(101.));
    step(&mut d, "undo").unwrap();
    assert_eq!(value(&d, 0, "x").as_f64(), Some(8.));
}
