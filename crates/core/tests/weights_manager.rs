//! Precision, graph order, durable keys and weighted interchange.
use geoda_plot_core::{dataset::Dataset, model::Data};
use serde_json::{json, Value};

fn polygons() -> Data {
    let features:Vec<_>=[[0.,0.],[1.000001,0.],[2.000001,0.],[3.000001,1.]].into_iter().enumerate()
        .map(|(i,[x,y])|json!({"type":"Feature","id":42+i,
            "properties":{"ID":format!("{:03}",i+1),"x":x,"y":i,"constant":0},
            "geometry":{"type":"Polygon","coordinates":[[[x,y],[x+1.,y],[x+1.,y+1.],[x,y+1.],[x,y]]]}}))
        .collect();
    let blob = json!({"type":"FeatureCollection","features":features});
    Data::new(
        "four areas".into(),
        Dataset::from_geojson(&serde_json::to_vec(&blob).unwrap()).unwrap(),
    )
    .unwrap()
}
fn query(d: &Data, options: Value) -> Result<Value, String> {
    d.study(json!({"model":"weights22","options":options}))
}
fn apply(d: &mut Data, edit: Value) -> Result<(), String> {
    d.apply_data(serde_json::from_value(json!({"weights22":edit})).unwrap())
}

#[test]
fn precision_recovers_both_edge_directions_and_corner_only_links() {
    let d = polygons();
    let graph = |kind: &str, precision: f64, order: usize, lower: bool| {
        query(&d,json!({"action":"preview","kind":kind,"id":"ID","params":{"order":order,"includeLower":lower,"precision":precision}})).unwrap()["matrix"]["neighbors"].clone()
    };
    assert_eq!(graph("rook", 0., 1, false), json!([[], [2], [1], []]));
    assert_eq!(
        graph("rook", 0.0000005, 1, false),
        json!([[], [2], [1], []])
    );
    assert_eq!(
        graph("rook", 0.000002, 1, false),
        json!([[1], [0, 2], [1], []])
    );
    assert_eq!(
        graph("queen", 0.000002, 1, false),
        json!([[1], [0, 2], [1, 3], [2]])
    );
    assert_eq!(
        graph("queen", 0.000002, 2, false),
        json!([[2], [3], [0], [1]])
    );
    assert_eq!(
        graph("queen", 0.000002, 2, true),
        json!([[1, 2], [0, 2, 3], [0, 1, 3], [1, 2]])
    );
    assert_eq!(
        graph("queen", 0.000002, 3, false),
        json!([[3], [], [], [0]])
    );
}
#[test]
fn stable_ids_and_round_trip_preserve_order_and_values() {
    let mut d = polygons();
    let text = "0 4 \"four areas\" ID\n001 003 0.125\n001 001 0.75\n001 002 0.0\n004 001 0.375\n";
    apply(&mut d,json!({"action":"create","kind":"kwt","name":"kernel","id":"__geoda_id","params":{"text":text}})).unwrap();
    let snapshot = d.save().unwrap();
    let mut restored = Data::from_project(&snapshot).unwrap();
    let inspect = json!({"action":"inspect"});
    let weight = query(&restored, inspect.clone()).unwrap();
    assert_eq!(weight["entry"]["id"], "ID");
    assert_eq!(weight["ids"], json!(["001", "002", "003", "004"]));
    assert_eq!(
        weight["matrix"]["neighbors"],
        json!([[0, 1, 2], [], [], [0]])
    );
    assert_eq!(
        weight["matrix"]["values"],
        json!([[0.75, 0., 0.125], [], [], [0.375]])
    );
    assert_eq!(weight["entry"]["summary"]["symmetric"], false);
    let reexport = query(&restored, json!({"action":"export","layer":"four areas"})).unwrap();
    assert_eq!(reexport["format"], "kwt");
    assert_eq!(
        query(
            &restored,
            json!({"action":"preview","kind":"kwt","params":{"text":reexport["text"]}})
        )
        .unwrap()["matrix"],
        weight["matrix"]
    );
    assert!(query(&d, json!({"action":"export","format":"gal"})).is_err());
    let edit = json!({"variable":{"action":"cell","field":"ID","key":"42","input":"999"}});
    assert!(restored
        .apply_data(serde_json::from_value(edit.clone()).unwrap())
        .is_err());
    assert_eq!(snapshot, restored.save().unwrap());
    apply(&mut restored, json!({"action":"remove","name":"kernel"})).unwrap();
    restored
        .apply_data(serde_json::from_value(edit).unwrap())
        .unwrap();
    assert!(query(&restored, inspect).is_err());
    let mut bad: Value = serde_json::from_slice(&snapshot).unwrap();
    let layer = &bad["layers"][0];
    assert!(layer["weights22"]["entries"].is_array());
    assert!(layer.get("weights_manager").is_none());
    bad["layers"][0]["weights22"]["entries"][0]["matrix"]["values"][0] = json!([1.]);
    assert!(Data::from_project(&serde_json::to_vec(&bad).unwrap()).is_err());
}
#[test]
fn malformed_ids_matrix_and_requests_are_atomic() {
    let mut d = polygons();
    let before = d.save().unwrap();
    for edit in [
        json!({"action":"create","name":"dup","id":"constant","kind":"rook"}),
        json!({"action":"create","name":"bad/name","id":"ID","kind":"queen"}),
        json!({"action":"create","name":"out","id":"ID","kind":"queen","params":{"order":101}}),
        json!({"action":"create","name":"dup","id":"ID","kind":"gwt","params":{"text":"0 4 four ID\n001 003 1\n001 003 2"}}),
        json!({"action":"create","name":"bad","id":"ID","kind":"kwt","params":{"text":"0 4 four ID\n001 003 NaN"}}),
        json!({"action":"activate","name":"unknown"}),
    ] {
        assert!(apply(&mut d, edit).is_err())
    }
    assert_eq!(before, d.save().unwrap());
}
