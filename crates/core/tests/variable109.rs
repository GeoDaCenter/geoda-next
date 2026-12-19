//! Volume I §2.4.1.3. Transactional column removal through the public API.
use geoda_plot_core::{dataset::Dataset, model::Data, selection::Mode};
use serde_json::{json, Value};
use std::sync::Arc;

fn load() -> Data {
    let bytes = include_bytes!("../../../assets/demo/ChicagoCCA.geojson");
    Data::new("ChicagoCCA".into(), Dataset::from_geojson(bytes).unwrap()).unwrap()
}

fn apply(data: &mut Data, edit: Value) -> Result<(), String> {
    data.apply_data(serde_json::from_value(edit).unwrap())
}

fn delete(data: &mut Data, names: &[&str]) -> Result<(), String> {
    let confirm = format!("DELETE {}", names.len());
    apply(
        data,
        json!({"variable":{"action":"dropmany","fields":names,"confirm":confirm}}),
    )
}

fn restore(data: &mut Data) -> Result<(), String> {
    let names = data.metadata()["undoDeletion"].clone();
    apply(data, json!({"variable":{"action":"undrop","fields":names}}))
}

#[test]
fn restore_exact_project_and_arrow_identity() {
    let mut data = load();
    data.set_theme("TOT_POP", "MEDINC", "TOT_POP", "quantile", 5)
        .unwrap();
    data.table.store.apply(0, Mode::Replace, &[1, 3]).unwrap();
    let set = json!({"action":"set","field":"TOT_POP","name":"TOT_POP",
        "format":{"kind":"number","digits":0,"style":"comma"}});
    apply(&mut data, json!({"variable":set})).unwrap();
    let before = data.save().unwrap();
    let arrays = data.table.dataset().arrow_batch().columns().to_vec();
    delete(&mut data, &["TOT_POP", "community", "MEDINC"]).unwrap();
    let removed = data.metadata()["undoDeletion"].clone();
    assert_eq!(removed.as_array().unwrap().len(), 3);
    let reduced = data.save().unwrap();
    let smaller = Data::from_project(&reduced).unwrap();
    assert!(smaller.metadata().get("undoDeletion").is_none());
    assert!(!smaller
        .table
        .dataset()
        .columns
        .iter()
        .any(|c| c == "community"));
    assert_eq!(smaller.table.store.bits(), data.table.store.bits());
    restore(&mut data).unwrap();
    assert_eq!(data.theme.x, "TOT_POP");
    assert_eq!(data.theme.y, "MEDINC");
    assert_eq!(data.theme.field, "TOT_POP");
    assert!(before == data.save().unwrap());
    let updated = data.table.dataset().arrow_batch();
    assert_eq!(arrays.len(), updated.num_columns());
    assert!(arrays
        .iter()
        .zip(updated.columns())
        .all(|(a, b)| Arc::ptr_eq(a, b)));
    assert!(data.metadata().get("undoDeletion").is_none());
}

#[test]
fn guard_complete_set_before_any_commit() {
    let mut data = load();
    let original = data.save().unwrap();
    for names in [
        vec!["community", "area_num_1"],
        vec!["community", "absent"],
        vec!["community", "community"],
        vec!["district"],
        vec![],
    ] {
        assert!(delete(&mut data, &names).is_err());
        assert!(data.save().unwrap() == original);
        assert!(data.metadata().get("undoDeletion").is_none());
    }
    delete(&mut data, &["TOT_POP", "community"]).unwrap();
    let keys = data.table.dataset().keys.clone();
    let values = vec![10; keys.len()];
    apply(
        &mut data,
        json!({"field":"POP_NEW","keys":keys,"values":values}),
    )
    .unwrap();
    restore(&mut data).unwrap();
    assert_eq!(data.table.dataset().columns.last().unwrap(), "POP_NEW");
    assert_eq!(
        data.table
            .dataset()
            .cell(0, data.table.dataset().columns.len() - 1),
        10.
    );
}

#[test]
fn keep_the_new_field_on_a_restore_collision() {
    let mut data = load();
    delete(&mut data, &["TOT_POP", "community"]).unwrap();
    let keys = data.table.dataset().keys.clone();
    let values = vec![10; keys.len()];
    apply(
        &mut data,
        json!({"field":"TOT_POP","keys":keys,"values":values}),
    )
    .unwrap();
    let before = data.save().unwrap();
    assert!(restore(&mut data).is_err());
    assert!(data.save().unwrap() == before);
}

#[test]
fn grouped_time_variables_reject_bulk_deletion() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Oaxaca.geojson")).unwrap();
    let mut data = Data::new("Oaxaca".into(), ds).unwrap();
    let group = json!({"name":"p_CAR","fields":["p_CAR00","p_CAR10","p_CAR20"]});
    data.edit_time(
        serde_json::from_value(json!({
            "action":"define","labels":["2000","2010","2020"],"groups":[group]
        }))
        .unwrap(),
    )
    .unwrap();
    let before = data.save().unwrap();
    assert!(delete(&mut data, &["p_PHA10", "p_CAR00"]).is_err());
    assert!(data.save().unwrap() == before);
}
