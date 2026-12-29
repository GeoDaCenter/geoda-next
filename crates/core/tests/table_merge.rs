//! Merge by key and verify row order, rollback and selection after a project reload.
use geoda_plot_core::{dataset::Dataset, model::Data, project::DataEdit};
use serde_json::{json, Value};

fn records() -> Vec<Value> {
    let input = include_bytes!("../../../assets/demo/ChicagoCCA.geojson");
    let mut data: Value = serde_json::from_slice(input).unwrap();
    data["features"].take().as_array().unwrap().to_vec()
}

fn boundaries(rows: &[Value]) -> Data {
    let mut features = rows.to_vec();
    for f in &mut features {
        let p = &f["properties"];
        f["properties"] = json!({"area_num_1":p["area_num_1"],"shape_area":p["shape_area"],"community":p["community"]});
    }
    let bytes =
        serde_json::to_vec(&json!({"type":"FeatureCollection","features":features})).unwrap();
    let mut data = Data::new("Chicago".into(), Dataset::from_geojson(&bytes).unwrap()).unwrap();
    data.table.rows("0", "replace", &["35".to_owned()]).unwrap();
    data
}

fn merge(d: &mut Data, mut fields: Vec<Value>) -> Result<(), String> {
    let mut keys = d.table.dataset().keys.clone();
    keys.reverse();
    for field in &mut fields {
        field["values"].as_array_mut().unwrap().reverse();
    }
    let edit: DataEdit = serde_json::from_value(json!({"keys":keys,"fields":fields})).unwrap();
    d.apply_data(edit)
}

#[test]
fn profile_fields_use_keyed_order_and_preserve_brush_in_project() {
    let rows = records();
    let mut d = boundaries(&rows);
    let original = d.table.dataset().numeric_buffer("shape_area").unwrap();
    let attributes = ["GEOID", "TOT_POP", "MEDINC", "GEOG"];
    let fields = attributes
        .iter()
        .map(|&name| {
            let values = rows
                .iter()
                .map(|r| r["properties"][name].clone())
                .collect::<Vec<_>>();
            json!({"field":name,"values":values})
        })
        .collect();
    merge(&mut d, fields).unwrap();
    let ds = d.table.dataset();
    assert_eq!(
        original.as_ptr(),
        ds.numeric_buffer("shape_area").unwrap().as_ptr()
    );
    assert_eq!(d.table.store.bits().iter().filter(|&&s| s == 1).count(), 1);
    assert_eq!(d.table.store.bits()[ds.index("35").unwrap()], 1);
    for (i, r) in rows.iter().enumerate() {
        for (j, &name) in attributes.iter().enumerate() {
            assert_eq!(ds.cell(i, 3 + j), r["properties"][name]);
        }
    }
    let bytes = d.save().unwrap();
    let restored = Data::from_project(&bytes).unwrap();
    assert_eq!(restored.table.store.bits(), d.table.store.bits());
    assert_eq!(restored.save().unwrap(), bytes);
}

#[test]
fn invalid_last_field_leaves_original_table_and_project_intact() {
    let mut d = boundaries(&records());
    let bytes = d.save().unwrap();
    let first = json!({"field":"one","values":vec![1;77]});
    let mut mixed = vec![json!(1); 77];
    mixed[0] = json!("text");
    for last in [
        json!({"field":"ONE","values":vec![1;77]}),
        json!({"field":"community","values":vec![1;77]}),
        json!({"field":"__geoda_id","values":vec![1;77]}),
        json!({"field":"two","values":vec![1;76]}),
        json!({"field":"two","values":mixed}),
        json!({"field":"two","values":vec!["s".repeat(4096);77]}),
    ] {
        assert!(merge(&mut d, vec![first.clone(), last]).is_err());
        assert_eq!(d.save().unwrap(), bytes);
    }
    assert!(merge(&mut d, vec![]).is_err());
    assert_eq!(d.save().unwrap(), bytes);
    merge(&mut d, vec![first]).unwrap();
    assert_eq!(d.table.dataset().columns.len(), 4);
}
