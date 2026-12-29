//! Selection edits reuse immutable Arrow arrays for one-step undo.
use geoda_plot_core::{dataset::Dataset, model::Data, project::Edit, selection::Mode};
use serde_json::{json, Value};

fn load() -> Data {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Carjackings.geojson")).unwrap();
    Data::new("Carjackings".into(), ds).unwrap()
}

fn edit(d: &mut Data, variable: Value) -> Result<(), String> {
    d.apply_data(serde_json::from_value(json!({"variable":variable})).unwrap())
}

fn request(d: &Data) -> Value {
    json!({"action":"assign","base":d.table.store.revision().to_string(),
        "field":"District","confirm":"District",
        "selected":{"write":true,"value":null},"unselected":{"write":false,"value":null}})
}

fn district(d: &Data, slot: usize) -> Value {
    let ds = d.table.dataset();
    let col = ds.columns.iter().position(|c| c == "District").unwrap();
    ds.cell(slot, col)
}

#[test]
fn update_undo_and_reload_preserve_brush_and_legend() {
    let mut d = load();
    let first = district(&d, 0);
    let second = district(&d, 1);
    let t = d.theme.metadata();
    let mut colors: Vec<_> = t["legend"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v["color"].clone())
        .collect();
    colors[0] = json!("#cc3145");
    d.edit(Edit { action:"mapstyle".into(), index:0, value:json!({"field":d.theme.field,
        "method":d.theme.method,"k":d.theme.k,"style":{"colors":colors,
        "outline":"#dacabc","outlines":false,"background":"#efeefe","scientific":true,"precision":3}}) }).unwrap();
    let stale = request(&d);
    let s = &mut d.table.store;
    s.apply(s.revision(), Mode::Replace, &[0, 2]).unwrap();
    let before = d.save().unwrap();
    assert!(edit(&mut d, stale)
        .unwrap_err()
        .contains("Selection changed"));
    let assign = request(&d);
    edit(&mut d, assign).unwrap();
    assert_eq!(d.metadata()["undoAssignment"], "District");
    assert_eq!(d.theme.metadata()["legend"][0]["color"], "#cc3145");
    assert_eq!(district(&d, 0), Value::Null);
    assert_eq!(district(&d, 1), second);
    let mut copy = Data::from_project(&d.save().unwrap()).unwrap();
    assert!(copy.metadata().get("undoAssignment").is_none());
    let restore = json!({"field":"District","action":"restore"});
    assert!(edit(&mut copy, restore.clone()).is_err());
    assert!(edit(&mut d, json!({"field":"Ward","action":"restore"})).is_err());
    edit(&mut d, restore).unwrap();
    assert_eq!(district(&d, 0), first);
    assert!(d.save().unwrap() == before);
}

#[test]
fn incomplete_brush_and_intervening_cell_edit_invalidate_updates() {
    let mut d = load();
    let assign = request(&d);
    let s = &mut d.table.store;
    s.begin(s.revision(), Mode::Replace).unwrap();
    s.preview(&[0]).unwrap();
    assert!(edit(&mut d, assign).unwrap_err().contains("Finish"));
    d.table.store.cancel().unwrap();
    let no_records = request(&d);
    assert!(edit(&mut d, no_records)
        .unwrap_err()
        .contains("at least one"));
    let s = &mut d.table.store;
    s.apply(s.revision(), Mode::Replace, &[0]).unwrap();
    let assign = request(&d);
    edit(&mut d, assign).unwrap();
    edit(
        &mut d,
        json!({"action":"cell","field":"District","input":"99","key":"12243012"}),
    )
    .unwrap();
    assert!(edit(&mut d, json!({"field":"District","action":"restore"})).is_err());
    assert_eq!(district(&d, 0).as_f64(), Some(99.));
}
