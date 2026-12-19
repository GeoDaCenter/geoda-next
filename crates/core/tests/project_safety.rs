//! M6 smoke checks exercise the same public codec and edit operations as both hosts.
//! During the full run also read the desktop project emitted in the M4 phase.
use geoda_plot_core::{
    dataset::Dataset,
    model::Data,
    project::{Edit, MAX_BYTES},
};
use serde_json::{json, Value};
use std::{env, fs};

fn guerry() -> Data {
    let source = include_bytes!("../../../assets/demo/Guerry.geojson");
    let ds = Dataset::from_geojson(source).unwrap();
    let mut data = Data::new("Guerry".into(), ds).unwrap();
    let options =
        json!({"field":"Litercy","method":"queen","seed":12345,"permutations":999,"alpha":0.05});
    data.analyze(serde_json::from_value(options.clone()).unwrap())
        .unwrap();
    if let Some(path) = env::var_os("GEODA_M6_PROJECT") {
        let bytes = fs::read(path).unwrap();
        let from_desktop = Data::from_project(&bytes).unwrap();
        assert_eq!(from_desktop.save().unwrap(), bytes);
        assert_eq!(
            from_desktop.table.dataset().snapshot(),
            data.table.dataset().snapshot()
        );
        let summary = from_desktop.analysis.as_ref().unwrap().summary();
        assert_eq!(summary["config"], options);
        assert_eq!(
            summary["stats"],
            data.analysis.as_ref().unwrap().summary()["stats"]
        );
        data = from_desktop;
    }
    let rev = data.table.store.revision().to_string();
    data.table
        .rows(&rev, "replace", &["75".into(), "01".into()])
        .unwrap();
    data
}

fn reject(bytes: &[u8], reason: &str) {
    let msg = Data::from_project(bytes)
        .err()
        .expect("accepted damaged input");
    assert!(msg.contains(reason), "Expected {reason:?}, got {msg:?}");
}

#[test]
fn safety_malformed_guerry_projects() {
    let live = guerry();
    let source = live.save().unwrap();
    let project: Value = serde_json::from_slice(&source).unwrap();
    assert_eq!(project["version"], 2);
    assert_eq!(project["layers"][0]["selected"], json!(["01", "75"]));
    for len in [0, 1, source.len() / 2, source.len() - 1] {
        reject(&source[..len], "Invalid project");
    }
    for (key, value, reason) in [
        ("/version", json!(99), "unsupported project"),
        ("/version", json!(1), "unsupported project"),
        ("/active", json!(1), "unsupported project"),
        (
            "/layers/0/selected",
            json!(["ZZ"]),
            "Missing selected row key",
        ),
        ("/layers/0/selected", json!(["01", "01"]), "InvalidRow"),
        ("/layers/0/analysis/seed", json!(0), "seed"),
        ("/layers/0/analysis/field", json!("NoSuchColumn"), "numeric"),
        ("/layers/0/breaks", json!([42]), "Classification changed"),
        (
            "/layers/0/dataset/keys/0",
            json!("modified"),
            "checksum mismatch",
        ),
    ] {
        let mut copy = project.clone();
        *copy.pointer_mut(key).unwrap() = value;
        reject(&serde_json::to_vec(&copy).unwrap(), reason);
    }
    let mut unknown = project.clone();
    unknown["futureOptions"] = json!({"newModel":true});
    reject(&serde_json::to_vec(&unknown).unwrap(), "unknown field");

    // A consistent checksum does not establish semantic integrity. A malformed
    // second layer must invalidate the entire load, including the first layer.
    let mut second = project["layers"][0].clone();
    second["dataset"]["keys"][1] = second["dataset"]["keys"][0].clone();
    second["crc32"] = json!(crc32fast::hash(
        &serde_json::to_vec(&second["dataset"]).unwrap()
    ));
    let mut stack = project;
    stack["layers"].as_array_mut().unwrap().push(second);
    reject(&serde_json::to_vec(&stack).unwrap(), "duplicate identifier");

    let restored = Data::from_project(&source).unwrap();
    assert_eq!(restored.save().unwrap(), source);
    assert_eq!(restored.table.store.bits(), live.table.store.bits());
}

#[test]
fn safety_project_size_cap() {
    // Valid JSON padded with whitespace, to distinguish the size guard from a parse error.
    let mut bytes = guerry().save().unwrap();
    bytes.resize(MAX_BYTES + 1, b' ');
    reject(&bytes, "exceeds 384 MiB");
}

#[test]
fn safety_failed_edits_keep_selection_and_lisa() {
    let mut data = guerry();
    let original = data.save().unwrap();
    let revision = data.table.store.revision();
    let analysis = data.analysis.as_ref().unwrap().summary();
    assert!(data
        .edit(Edit {
            action: "remove".into(),
            index: 0,
            value: Value::Null
        })
        .is_err());
    assert!(data
        .table
        .rows(
            &revision.to_string(),
            "replace",
            &["02".into(), "ZZ".into()]
        )
        .is_err());
    let mut invalid = analysis["config"].clone();
    invalid["permutations"] = json!(0);
    assert!(data
        .analyze(serde_json::from_value(invalid).unwrap())
        .is_err());
    assert_eq!(data.save().unwrap(), original);
    assert_eq!(data.analysis.as_ref().unwrap().summary(), analysis);
    assert_eq!(data.table.store.revision(), revision);
    assert_eq!(
        data.table
            .flags(&["01".into(), "75".into(), "02".into()])
            .unwrap(),
        [true, true, false]
    );
    // A normal edit and subsequent save must still work after the failures.
    data.table
        .rows(&revision.to_string(), "add", &["02".into()])
        .unwrap();
    assert_eq!(
        Data::from_project(&data.save().unwrap())
            .unwrap()
            .table
            .store
            .count(),
        3
    );
}
