//! Check how shared keys propagate selections across associated layers.
use geoda_plot_core::{
    dataset::Dataset,
    model::Data,
    project::{DataEdit, Edit},
    selection::Mode,
};
use serde_json::{json, Value};

fn load(name: &str) -> Data {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../assets/demo")
        .join(format!("{name}.geojson"));
    Data::new(
        name.into(),
        Dataset::from_geojson(&std::fs::read(path).unwrap()).unwrap(),
    )
    .unwrap()
}

fn edit(action: &str, index: usize, value: Value) -> Edit {
    Edit {
        action: action.into(),
        index,
        value,
    }
}
fn config(lines: bool) -> Value {
    json!({"field":"area_num_1","associated":"Commu_Area","lines":lines,"color":"#ff0000"})
}
fn linked() -> Data {
    let mut data = load("ChicagoCCA");
    data.add(load("Carjackings")).unwrap();
    data.edit(edit("associate", 0, config(true))).unwrap();
    data
}
#[test]
fn active_keys_map_directly_but_do_not_expand_other_histories() {
    let mut d = linked();
    assert_eq!(
        d.association_counts(),
        json!([{"target":0,"pairs":1412,"related":0}])
    );
    assert!(d.association_segments().is_empty());
    let store = &mut d.table.store;
    store.begin(store.revision(), Mode::Replace).unwrap();
    store.preview(&[0, 1, 2, 3]).unwrap();
    let mut keys: Vec<_> = d
        .associated_slots(0)
        .unwrap()
        .into_iter()
        .map(|slot| d.layers[0].data.as_ref().unwrap().table.dataset().keys[slot].clone())
        .collect();
    keys.sort();
    assert_eq!(keys, vec!["26", "31", "68"]);
    let glyphs = d.association_segments();
    assert_eq!(glyphs.iter().filter(|line| line[7] == 0.75).count(), 4);
    assert_eq!(&glyphs[0][0..2], &d.rows[0][0..2]);
    assert_eq!(&glyphs[0][4..7], &[1., 0., 0.]);
    assert!(glyphs.iter().all(|g| g.iter().all(|v| v.is_finite())));
    assert!(glyphs.iter().any(|g| g[7] == 1.25));
    assert!(d.edit(edit("select_associated", 0, Value::Null)).is_err());
    d.table.store.cancel().unwrap();
    assert!(d.association_segments().is_empty());
    d.table
        .rows(
            &d.table.store.revision().to_string(),
            "replace",
            &["12243012".into()],
        )
        .unwrap();
    d.edit(edit("activate", 0, Value::Null)).unwrap();
    assert_eq!(d.table.store.count(), 0);
    d.edit(edit("activate", 1, Value::Null)).unwrap();
    assert_eq!(d.table.store.count(), 1);
    d.edit(edit("select_associated", 0, Value::Null)).unwrap();
    assert_eq!(d.table.store.count(), 1);
    assert_eq!(d.associated_slots(1).unwrap().len(), 30);
    assert_eq!(
        d.association_segments()
            .iter()
            .filter(|g| g[7] == 3.5)
            .count(),
        30
    );
    assert_eq!(d.association_segments().len(), 60);
    d.edit(edit("select_associated", 1, Value::Null)).unwrap();
    assert_eq!(d.table.store.count(), 30);
    d.table.store.undo(d.table.store.revision()).unwrap();
    assert_eq!(d.table.store.count(), 1);
}

#[test]
fn saved_associations_are_rebuilt_after_reordering_and_removed_with_targets() {
    let mut d = linked();
    d.table.rows("0", "replace", &["12243012".into()]).unwrap();
    d.edit(edit("associate", 0, config(false))).unwrap();
    let outlines = d.association_segments();
    assert!(!outlines.is_empty() && outlines.iter().all(|g| g[7] == 1.25));
    d.edit(edit("visible", 0, json!(false))).unwrap();
    assert!(d.association_segments().is_empty());
    d.edit(edit("visible", 0, json!(true))).unwrap();
    d.edit(edit("down", 1, Value::Null)).unwrap();
    d.edit(edit("rename", 1, json!("Chicago polygons")))
        .unwrap();
    let bytes = d.save().unwrap();
    let mut d = Data::from_project(&bytes).unwrap();
    assert_eq!(d.save().unwrap(), bytes);
    assert_eq!(
        d.association_counts(),
        json!([{"target":1,"related":1,"pairs":1412}])
    );
    assert_eq!(d.association_segments(), outlines);
    d.edit(edit("remove", 1, Value::Null)).unwrap();
    assert!(d.association_segments().is_empty());
    assert!(d.metadata().get("associations").is_none());
}

#[test]
fn invalid_or_stale_key_edits_do_not_corrupt_project() {
    let mut d = linked();
    let before = d.save().unwrap();
    for (name, bad) in [
        ("color", "not rgb"),
        ("associated", "missing"),
        ("field", "community"),
    ] {
        let mut c = config(true);
        c[name] = json!(bad);
        assert!(d.edit(edit("associate", 0, c)).is_err());
    }
    assert!(d.edit(edit("associate", 1, config(true))).is_err());
    assert!(d.edit(edit("select_associated", 0, Value::Null)).is_err());
    let cell: DataEdit = serde_json::from_value(
        json!({"variable":{"action":"cell","field":"Commu_Area","key":"12243012","input":"1"}}),
    )
    .unwrap();
    assert!(d.apply_data(cell).is_err());
    assert_eq!(d.save().unwrap(), before);
    let mut invalid: Value = serde_json::from_slice(&before).unwrap();
    invalid["associations"][0]["layers"][0] = json!(10);
    assert!(Data::from_project(&serde_json::to_vec(&invalid).unwrap()).is_err());
    d.edit(edit("clear_association", 0, Value::Null)).unwrap();
    assert!(d.associated_slots(0).is_err());
}
