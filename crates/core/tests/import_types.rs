//! GeoDa Vol I §2.2.2. Explicit field types are checked beyond the preview.
use geoda_plot_core::{csv, dataset::Dataset, model::Data};
use serde_json::{json, Value};

fn read(text: &str, config: Value) -> Result<Dataset, String> {
    let options: csv::Options = serde_json::from_value(config).map_err(|e| e.to_string())?;
    csv::read(text.as_bytes(), &options)
}
#[test]
fn typed_roundtrip_preserves_ids_missing_and_clock() {
    let text="id,area,code,n,date,paid\r\n001,001.0,34,8.5,02/29/2020 12:01:03 AM,true\r\n002,NA,42,3.1,11/30/2020 11:34:59 PM,false\r\n";
    let ds=read(text,json!({"id":"id","missing":"NA","types":{"area":"integer","code":"string","n":"real","date":"usdatetime","paid":"bool"}})).unwrap();
    assert_eq!(ds.keys, ["001", "002"]);
    assert_eq!(ds.cell(0, 1).as_f64(), Some(1.));
    assert!(ds.cell(1, 1).is_null());
    assert_eq!(ds.cell(0, 2), "34");
    assert_eq!(ds.cell(0, 4), "2020-02-29 00:01:03");
    assert_eq!(ds.cell(1, 4), "2020-11-30 23:34:59");
    assert_eq!(ds.cell(1, 5), false);
    let d = Data::new("Typed".into(), ds).unwrap();
    let loaded = Data::from_project(&d.save().unwrap()).unwrap();
    assert_eq!(
        loaded.table.dataset().snapshot(),
        d.table.dataset().snapshot()
    );
}
#[test]
fn malformed_types_or_late_invalid_data_fail_closed() {
    let text = "n,code\n1,1\n2,2\n3,3\n4,4\n5,005.3";
    let problem = read(text, json!({"types":{"code":"integer"}})).unwrap_err();
    assert!(problem.contains("record 6") && problem.contains("code"));
    for options in [
        json!({"types":{"missing":"integer"}}),
        json!({"types":{"code":"unsupported"}}),
        json!({"types":{"code":"integer"},"id":"code"}),
        json!({"types":{"code":"string"},"x":"n","y":"code"}),
    ] {
        assert!(read("n,code\n1,2", options).is_err());
    }
    for (input, kind) in [
        ("2021-02-29", "date"),
        ("02/29/2020 23:59:39", "usdatetime"),
        ("9007199254740992", "integer"),
        ("NaN", "real"),
        ("1.5", "integer"),
        ("YES", "bool"),
    ] {
        assert!(read(
            &format!("n,value\n1,{input}"),
            json!({"types":{"value":kind}})
        )
        .is_err());
    }
}
