//! Verify selection inheritance and stale member checks for grouped layers.
use geoda_plot_core::{dataset::Dataset, model::Data, project::DataEdit};
use serde_json::{json, Value};

fn project() -> Data {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
    let mut data = Data::new("Guerry".into(), ds).unwrap();
    data.table.rows("0", "replace", &["75".into()]).unwrap();
    data
}

fn edit(value: Value) -> DataEdit {
    serde_json::from_value(value).unwrap()
}

#[test]
fn grouped_layer_inherits_selected_source_and_rejects_stale_members_atomically() {
    let mut d = project();
    let raw = serde_json::to_vec(&json!({"type":"FeatureCollection","features":
        (0..3).map(|i|json!({"type":"Feature","id":i,"properties":{"x":i,"y":i*2},
            "geometry":{"type":"Point","coordinates":[i,i]}})).collect::<Vec<_>>()}))
    .unwrap();
    let layer = |members: Value| {
        edit(json!({"name":"Regions","geojson":"","linked":false,"members":members}))
    };
    let original = d.save().unwrap();
    for bad in [
        json!([["75"]]),
        json!([["75", "unknown"], [], []]),
        json!([[], [], ["unknown"]]),
    ] {
        assert!(d.apply_staged(layer(bad), &raw).is_err());
        assert_eq!(d.save().unwrap(), original);
    }
    let valid = || layer(json!([["01", "02"], ["75", "03"], []]));
    assert!(d.apply_staged(valid(), &raw[..raw.len() - 1]).is_err());
    assert_eq!(d.save().unwrap(), original);
    d.apply_staged(valid(), &raw).unwrap();
    assert_eq!(d.table.store.bits(), &[0, 1, 0]);
    for bad in ["", "Guerry", "guerry", "a\nb"] {
        assert!(d
            .apply_data(edit(json!({"action":"rename","index":1,"value":bad})))
            .is_err());
    }
    d.apply_data(edit(
        json!({"action":"rename","index":1,"value":"  East  "}),
    ))
    .unwrap();
    let mut d = Data::from_project(&d.save().unwrap()).unwrap();
    assert_eq!(d.name, "East");
    assert_eq!(d.table.store.bits(), &[0, 1, 0]);
    d.apply_data(edit(json!({"action":"remove","index":1})))
        .unwrap();
    assert_eq!(d.name, "Guerry");
    assert_eq!(d.table.store.count(), 1);
    assert!(d
        .apply_data(edit(json!({"action":"remove","index":0})))
        .is_err());
    assert!(d
        .apply_data(edit(json!({"action":"up","index":0})))
        .is_err());
}
