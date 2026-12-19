//! Arrow contracts shared by native and Wasm hosts. All fixtures feed the
//! production import path to catch schema, projection or selection drift.
use arrow_array::{Array, BinaryArray, Float64Array, StringArray};
use arrow_ipc::reader::StreamReader;
use arrow_schema::DataType;
use geoda_plot_core::{dataset::Dataset, model::Data};
use serde_json::{json, Value};

fn data(name: &str) -> Data {
    let path = format!(
        "{}/../../assets/demo/{name}.geojson",
        env!("CARGO_MANIFEST_DIR")
    );
    let ds = Dataset::from_geojson(&std::fs::read(path).unwrap()).unwrap();
    Data::new(name.to_owned(), ds).unwrap()
}

#[test]
fn arrow_owns_plot_axes_and_slices_across_replacement() {
    let mut d = data("Guerry");
    let check = |workspace: &Data| {
        let report = workspace.arrow_profile();
        assert_eq!(report["columns"], 28);
        assert_eq!(report["rows"], 85);
        assert_eq!(report["sharedAxes"], 2);
        assert_eq!(report["sharedAxisBytes"], 85 * 16);
        assert_eq!(report["sharedSlices"], report["columns"]);
        assert_eq!(report["checkedBuffers"], report["sharedBuffers"]);
    };
    check(&d);
    let snap = d.table.dataset().arrow_batch().clone();
    let det = d.table.dataset().numeric_buffer("Litercy").unwrap();
    let col = snap
        .column_by_name("Litercy")
        .unwrap()
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();
    assert_eq!(col.values().as_ptr(), det.as_ptr());
    d.set_theme("Donatns", "Crm_prs", "Donatns", "quantile", 5)
        .unwrap();
    check(&d);
    drop(d);
    let keys = snap
        .column(0)
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();
    assert_eq!(keys.value(0), "01");
    assert_eq!(det[0], 37.);
}

#[test]
fn ipc_stream_round_trip_with_geoarrow() {
    let d = data("Guerry");
    let ds = d.table.dataset();
    let bytes = ds.arrow_ipc().unwrap();
    let mut reader = StreamReader::try_new(bytes.as_slice(), None).unwrap();
    let batch = reader.next().unwrap().unwrap();
    assert!(reader.next().is_none());
    assert_eq!(batch.schema(), ds.arrow_batch().schema());
    assert_eq!(batch.num_rows(), 85);
    assert_eq!(batch.schema().field(0).name(), "__geoda_id");
    let s = batch.schema();
    let field = s.field_with_name("geometry").unwrap();
    assert_eq!(field.data_type(), &DataType::Binary);
    assert_eq!(field.metadata()["ARROW:extension:name"], "geoarrow.wkb");
    let crs: Value = serde_json::from_str(&field.metadata()["ARROW:extension:metadata"]).unwrap();
    assert_eq!(crs["crs"], "OGC:CRS84");
    let geom = batch
        .column_by_name("geometry")
        .unwrap()
        .as_any()
        .downcast_ref::<BinaryArray>()
        .unwrap();
    for i in 0..batch.num_rows() {
        let g = geom.value(i);
        assert_eq!(g[0], 1);
        assert!(matches!(
            u32::from_le_bytes(g[1..5].try_into().unwrap()),
            3 | 6
        ));
    }
    let a = batch
        .column_by_name("Litercy")
        .unwrap()
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();
    assert_eq!(&a.values()[..], ds.numeric("Litercy").as_slice());
    assert_ne!(
        a.values().as_ptr(),
        ds.numeric_buffer("Litercy").unwrap().as_ptr()
    );
}

#[test]
fn snapshot_keeps_sparse_nulls_unicode_and_reserved_fields() {
    let doc = json!({
        "epsg":0, "keys":["01","02","03"],
        "columns":["x","y","flag","missing","geometry","__geoda_id","__GEODA_IDS"],
        "types":["number","number","bool","unknown","text","text","text"],
        "rows":[[1.,2.,null,null,"上海","Aa","A"],[null,0.,false,null,"","Bb","B"],[3.,null,true,null,null,"Cc","C"]],
        "geometries":["Empty","Empty","Empty"]
    });
    let ds = Dataset::from_snapshot(doc.clone()).unwrap();
    assert_eq!(ds.snapshot(), doc);
    assert!(ds.numeric_buffer("x").unwrap()[1].is_nan());
    assert_eq!(ds.sorted(2, false), [1, 2, 0]);
    assert_eq!(ds.sorted(4, true), [0, 1, 2]);
    let batch = ds.arrow_batch();
    let schema = batch.schema();
    let mut names = std::collections::HashSet::new();
    for f in schema.fields() {
        assert!(names.insert(f.name().to_ascii_lowercase()));
    }
    assert_eq!(
        schema.field_with_name("_geometry").unwrap().metadata()["geoda:source"],
        "geometry"
    );
    assert!(batch.column_by_name("___GEODA_IDS").is_some());
    assert_eq!(batch.column_by_name("geometry").unwrap().null_count(), 3);
    assert_eq!(
        batch.column_by_name("missing").unwrap().data_type(),
        &DataType::Null
    );
}

#[test]
fn projected_geometry_is_encoded_after_normalization() {
    let doc = json!({
        "type":"FeatureCollection",
        "features":[{"type":"Feature","properties":{"a":1,"b":2},"geometry":{"type":"Point","coordinates":[111319.49079327357,0.]}}],
        "crs":{"type":"name","properties":{"name":"EPSG:3857"}}
    });
    let ds = Dataset::from_geojson(&serde_json::to_vec(&doc).unwrap()).unwrap();
    let g = ds
        .arrow_batch()
        .column_by_name("geometry")
        .unwrap()
        .as_any()
        .downcast_ref::<BinaryArray>()
        .unwrap()
        .value(0);
    assert_eq!(&g[..5], &[1, 1, 0, 0, 0]);
    assert!((f64::from_le_bytes(g[5..13].try_into().unwrap()) - 1.).abs() < 1e-10);
}
