//! Exercise keyed column edits and verify that failed edits leave the dataset intact.
use geoda_plot_core::{dataset::Dataset, model::Data, project::DataEdit};
use serde_json::{json, Value};

fn sample() -> Data {
    Data::new(
        "Guerry".into(),
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap(),
    )
    .unwrap()
}

fn field(name: &str, keys: Vec<String>, values: Vec<Value>) -> DataEdit {
    DataEdit::Field {
        field: name.into(),
        keys,
        values,
    }
}

#[test]
fn keyed_field_preserves_arrow_axes_and_project() {
    let mut d = sample();
    d.table.rows("0", "replace", &["75".into()]).unwrap();
    let axis = d.table.dataset().numeric_buffer("Litercy").unwrap();
    let mut keys = d.table.dataset().keys.clone();
    keys.reverse();
    let values = keys
        .iter()
        .map(|k| {
            if k == "01" {
                Value::Null
            } else {
                json!(k.parse::<u32>().unwrap())
            }
        })
        .collect();
    d.apply_data(field("Number", keys, values)).unwrap();
    let ds = d.table.dataset();
    assert_eq!(
        ds.numeric_buffer("Litercy").unwrap().as_ptr(),
        axis.as_ptr()
    );
    assert_eq!(ds.cell(0, 26), Value::Null);
    assert_eq!(ds.cell(ds.index("75").unwrap(), 26), json!(75.0));
    assert_eq!(
        d.theme.metadata()["columns"]
            .as_array()
            .unwrap()
            .last()
            .unwrap(),
        "Number"
    );
    let bytes = d.save().unwrap();
    let restored = Data::from_project(&bytes).unwrap();
    assert_eq!(restored.table.store.bits(), d.table.store.bits());
    assert_eq!(restored.save().unwrap(), bytes);
}

#[test]
fn atomic_on_wrong_domain_bad_type_and_active_brush() {
    let mut d = sample();
    let before = d.save().unwrap();
    let keys = d.table.dataset().keys.clone();
    let mut repeated = keys.clone();
    repeated[2] = repeated[0].clone();
    let mut bad = keys.clone();
    bad[0] = "unknown".into();
    let values = vec![json!(1); keys.len()];
    let mut mixed = values.clone();
    mixed[3] = json!("bad");
    for edit in [
        field("amount", repeated, values.clone()),
        field("amount", bad, values.clone()),
        field("amount", keys.clone(), mixed),
        field("amount", keys.clone(), vec![json!(1)]),
        field("litercy", keys.clone(), values.clone()),
        field("__geoda_ids", keys.clone(), values.clone()),
    ] {
        assert!(d.apply_data(edit).is_err());
        assert_eq!(d.save().unwrap(), before);
    }
    d.table
        .store
        .begin(0, geoda_plot_core::selection::Mode::Replace)
        .unwrap();
    assert!(d.apply_data(field("amount", keys, values)).is_err());
}

#[test]
fn linked_layer_inherits_by_key_and_owns_its_selection() {
    let mut d = sample();
    d.table
        .rows("0", "replace", &["75".into(), "01".into()])
        .unwrap();
    let layer = |ids: [&str; 3]| DataEdit::Layer {
        name: "Result".into(),
        linked: true,
        members: None,
        geojson: json!({"type":"FeatureCollection","features":ids.iter().enumerate().map(|(i,id)|
            json!({"type":"Feature","id":id,"geometry":{"type":"Point","coordinates":[i,i]},
            "properties":{"X":i,"Y":i}})).collect::<Vec<_>>()})
        .to_string(),
    };
    assert!(d.apply_data(layer(["01", "03", "unknown"])).is_err());
    assert_eq!(d.layers.len(), 1);
    d.apply_data(layer(["04", "75", "03"])).unwrap();
    assert_eq!(d.table.store.bits(), &[0, 1, 0]);
    assert_eq!(d.layers[0].data.as_ref().unwrap().table.store.count(), 2);
    assert_eq!(
        Data::from_project(&d.save().unwrap())
            .unwrap()
            .table
            .store
            .bits(),
        &[0, 1, 0]
    );
}
