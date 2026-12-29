//! Check time groups, empty periods and the underlying source columns.
use geoda_plot_core::{dataset::Dataset, model::Data, selection::Mode};
use serde_json::{json, Value};

fn dataset() -> Data {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Oaxaca.geojson")).unwrap();
    Data::new("Oaxaca".into(), ds).unwrap()
}
fn edit(d: &mut Data, payload: Value) -> Result<(), String> {
    d.edit_time(serde_json::from_value(payload).unwrap())
}
fn group(name: &str) -> Value {
    json!({"name":name,"fields":(["00","10","20"].map(|i|format!("{name}{i}")))})
}
fn define(d: &mut Data) {
    let labels = ["2000", "2010", "2020"];
    let groups = ["p_P614NS", "p_PJOB", "p_PHA", "p_CAR"].map(group);
    edit(
        d,
        json!({"action":"define","labels":labels,"groups":groups}),
    )
    .unwrap();
}

#[test]
fn placeholder_periods_preserve_sources_and_export_blanks() {
    let mut d = dataset();
    define(&mut d);
    let before = d.theme.metadata()["time"].clone();
    let columns = d.table.dataset().columns.clone();
    let change = json!({"operation":"add","label":"2030","fields":["","","",""]});
    edit(
        &mut d,
        json!({"action":"period","before":before,"change":change}),
    )
    .unwrap();
    edit(&mut d, json!({"action":"seek","index":3})).unwrap();
    let mut restored = Data::from_project(&d.save().unwrap()).unwrap();
    assert_eq!(restored.table.dataset().columns, columns);
    let time = restored.theme.metadata()["time"].clone();
    assert_eq!(time["index"], 3);
    let batch = geoda_plot_core::time_groups::export(
        restored.table.dataset(),
        None,
        &json!({"time":time,"start":1710,"limit":1}),
    )
    .unwrap();
    assert_eq!(batch["csv"], "1711,0,2030,0,0,0,1,,,,\n");
    let mut groups = time["groups"].clone();
    groups[0]["fields"] = json!(["", "", "", ""]);
    assert!(edit(
        &mut restored,
        json!({"action":"define","before":time,
        "labels":time["labels"],"groups":groups})
    )
    .is_err());
    assert_eq!(time, restored.theme.metadata()["time"]);
}

#[test]
fn grouped_variables_preserve_projects_and_reject_corrupt_or_stale_definitions() {
    let mut d = dataset();
    let old = d.save().unwrap();
    assert!(serde_json::from_slice::<Value>(&old).unwrap()["layers"][0]
        .get("time")
        .is_none());
    assert!(Data::from_project(&old).unwrap().save().unwrap() == old);
    define(&mut d);
    let time = d.theme.metadata()["time"].clone();
    let snapshot = d.save().unwrap();
    let labels = ["2000", "2010", "2020"];
    for bad in [
        json!({"action":"seek","index":3}),
        json!({"action":"define","labels":labels,"groups":[group("p_CAR")]}),
        json!({"action":"define","before":time,"labels":labels,"groups":[group("p_CAR"),group("p_CAR")]}),
        json!({"action":"define","before":time,"labels":["2000","2000","2020"],"groups":[group("p_CAR")]}),
        json!({"action":"define","before":time,"labels":labels,"groups":[group("missing")]}),
        json!({"action":"define","before":time,"labels":labels,"groups":[{"name":"bad","fields":["p_CAR00","p_CAR00","p_CAR20"]}]}),
        json!({"action":"define","before":time,"labels":["2010","2020"],"groups":[{"name":"ppov","fields":["ppov_10","ppov_20"]}]}),
    ] {
        assert!(edit(&mut d, bad).is_err());
        assert_eq!(time, d.theme.metadata()["time"]);
    }
    assert!(d.save().unwrap() == snapshot);
    let mut doc: Value = serde_json::from_slice(&snapshot).unwrap();
    doc["layers"][0]["time"]["groups"][2]["fields"][0] = json!("missing");
    assert!(Data::from_project(&serde_json::to_vec(&doc).unwrap()).is_err());
    edit(
        &mut d,
        json!({"action":"define","before":time,"labels":[],"groups":[]}),
    )
    .unwrap();
    assert!(d.save().unwrap() == old);
}

#[test]
fn grouped_column_edits_are_atomic_and_preserve_virtual_names() {
    let mut d = dataset();
    define(&mut d);
    let original = d.save().unwrap();
    for invalid in [
        json!({"variable":{"action":"drop","field":"p_CAR00","confirm":"p_CAR00"}}),
        json!({"variable":{"action":"set","field":"p_PHA10","name":"p_PHA10","format":{"kind":"text"}}}),
        json!({"field":"P_PHA","keys":d.table.dataset().keys,"values":vec![2;570]}),
    ] {
        assert!(d
            .apply_data(serde_json::from_value(invalid).unwrap())
            .is_err());
        assert!(d.save().unwrap() == original);
    }
    d.apply_data(
        serde_json::from_value(json!({"variable":{"action":"set","field":"p_CAR00",
        "name":"Cars2000","format":{"kind":"number"}}}))
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        d.theme.time.as_ref().unwrap().groups[3].fields[0],
        "Cars2000"
    );
    let bytes = d.save().unwrap();
    assert!(Data::from_project(&bytes).unwrap().save().unwrap() == bytes);
}

#[test]
fn playback_updates_y_map_colors_and_fixed_categories_while_preserving_selection() {
    let mut d = dataset();
    define(&mut d);
    d.set_theme("p_PJOB00", "p_PJOB10", "p_CAR00", "geoquantile", 6)
        .unwrap();
    d.edit_categories(
        serde_json::from_value(json!({"action":"put","field":"p_CAR00","definition":{
        "title":"car_map","breaks":[11,22,33,44,55],"boundary":"lower",
        "colors":["#eff3ff","#c6dbef","#9ecae1","#6baed6","#3182bd","#08519c"]}}))
        .unwrap(),
    )
    .unwrap();
    let cuts = d.theme.breaks.clone();
    d.table.store.apply(0, Mode::Replace, &[0, 4, 30]).unwrap();
    d.plot.set_selection(d.table.store.bits());
    for (index, expected) in [(0, 5), (1, 48), (2, 84)] {
        edit(&mut d, json!({"action":"seek","index":index})).unwrap();
        assert_eq!(d.theme.x, "p_PJOB00");
        assert_eq!(d.theme.y, format!("p_PJOB{index}0"));
        assert_eq!(d.theme.field, format!("p_CAR{index}0"));
        assert_eq!(d.theme.method, "custom:car_map");
        assert_eq!(d.theme.breaks, cuts);
        assert_eq!(
            d.theme.assignments().iter().filter(|&&x| x >= 3).count(),
            expected
        );
        assert_eq!(d.table.store.count(), 3);
        assert_eq!(d.plot.selection(), d.table.store.bits());
        assert_eq!(
            d.theme
                .box_counts(d.table.store.bits())
                .unwrap()
                .iter()
                .sum::<usize>(),
            3
        );
    }
    let bytes = d.save().unwrap();
    let restored = Data::from_project(&bytes).unwrap();
    assert_eq!(restored.theme.metadata(), d.theme.metadata());
    assert!(restored.save().unwrap() == bytes);
}
