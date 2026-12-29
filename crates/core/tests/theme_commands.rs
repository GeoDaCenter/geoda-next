//! Check classification reuse across variables and project reloads.
use geoda_plot_core::{dataset::Dataset, model::Data};
use serde_json::{json, Value};

fn study() -> Data {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
    Data::new("Ceara".into(), ds).unwrap()
}
fn definition() -> Value {
    json!({"title":"Custom1","breaks":[0.4,0.6,0.8,0.9],"colors":["#fff7ec","#fdd49e","#fc8d59","#d7301f","#7f0000"]})
}
fn apply(d: &mut Data, edit: Value) -> Result<(), String> {
    d.edit_categories(serde_json::from_value(edit).unwrap())
}
fn counts(d: &Data) -> Vec<u64> {
    d.theme.metadata()["legend"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v["count"].as_u64().unwrap())
        .collect()
}

#[test]
fn book_44_46_ceara_classifications_cross_variable_reuse_and_project_restoration() {
    let mut d = study();
    let original = d.save().unwrap();
    assert!(
        serde_json::from_slice::<Value>(&original).unwrap()["layers"][0]
            .get("profiles")
            .is_none()
    );
    assert!(Data::from_project(&original).unwrap().save().unwrap() == original);
    d.set_theme("housing", "sanitation", "housing", "geoquantile", 5)
        .unwrap();
    assert_eq!(counts(&d), [37, 36, 38, 37, 36]);
    assert_eq!(d.theme.breaks[1], 0.82300001);
    d.set_theme("housing", "sanitation", "housing", "geoequal", 5)
        .unwrap();
    assert_eq!(counts(&d), [8, 21, 75, 73, 7]);
    apply(
        &mut d,
        json!({"action":"put","field":"sanitation","definition":definition()}),
    )
    .unwrap();
    assert_eq!(counts(&d), [0, 75, 95, 12, 2]);
    d.select_legend("0", "sanitation", "custom:Custom1", 5, 4)
        .unwrap();
    assert_eq!(d.table.store.count(), 2);
    d.set_theme("housing", "sanitation", "infra", "custom:Custom1", 5)
        .unwrap();
    assert_eq!(counts(&d), [16, 139, 28, 1, 0]);
    let saved = d.save().unwrap();
    let mut d = Data::from_project(&saved).unwrap();
    assert!(saved == d.save().unwrap());
    assert_eq!(d.table.store.count(), 2);
    let mut def = definition();
    def["labels"] = json!(["Low", "Medium-low", "Medium", "Medium-high", "High"]);
    def["title"] = json!("Custom2");
    apply(
        &mut d,
        json!({"action":"put","prior":"Custom1","field":"infra","definition":def}),
    )
    .unwrap();
    assert_eq!(d.theme.metadata()["legend"][3]["label"], "Medium-high");
    assert_eq!(d.theme.metadata()["profiles"].as_array().unwrap().len(), 1);
    apply(&mut d, json!({"action":"remove","title":"Custom2"})).unwrap();
    assert_eq!(d.theme.method, "geoquantile");
    assert!(d.theme.metadata().get("profiles").is_none());
}

#[test]
fn invalid_edits_are_atomic_including_stale_saves_and_corrupt_profiles() {
    let mut d = study();
    apply(
        &mut d,
        json!({"action":"put","field":"sanitation","definition":definition()}),
    )
    .unwrap();
    let before = d.save().unwrap();
    for (key, bad) in [
        ("title", json!("")),
        ("title", json!("custom1")),
        ("breaks", json!([0., 0., 1., 2.])),
        ("breaks", json!([0., 5., 1., 2.])),
        ("colors", json!(["#00ffaa"])),
        (
            "colors",
            json!(["#aa0000", "#FF00ff", "#ccssdd", "#aa0000", "#FFFF00"]),
        ),
        ("labels", json!(["X", "Y"])),
    ] {
        let mut def = definition();
        def["title"] = json!("Second");
        def[key] = bad;
        assert!(apply(
            &mut d,
            json!({"action":"put","field":"infra","definition":def})
        )
        .is_err());
        assert!(before == d.save().unwrap());
    }
    for (name, source) in [
        ("CATEGORIES", "infra"),
        ("HOUSING", "sanitation"),
        ("geometry", "sanitation"),
    ] {
        let save = json!({"name":name,"field":source,"method":"custom:Custom1","k":5,"breaks":[0.4,0.6,0.8,0.9]});
        assert!(d
            .apply_data(serde_json::from_value(json!({"categories":save})).unwrap())
            .is_err());
        assert!(before == d.save().unwrap());
    }
    for (key, bad) in [
        ("breaks", json!([0.4, 0.5, 0.8, 0.9])),
        ("labels", json!(["A"])),
    ] {
        let mut doc: Value = serde_json::from_slice(&before).unwrap();
        doc["layers"][0]["profiles"][0][key] = bad;
        assert!(Data::from_project(&serde_json::to_vec(&doc).unwrap()).is_err());
    }
}

#[test]
fn cut_ties_follow_geoda_and_undefined_is_not_a_category_code() {
    let csv = b"x,y\n0,0\n1,1\n2,2\n3,3\n4,4\n5,5\n,6\n";
    let ds = geoda_plot_core::csv::read(csv, &Default::default()).unwrap();
    let mut d = Data::new("Ties".into(), ds).unwrap();
    let mut def = definition();
    def["breaks"] = json!([1., 2., 3., 4.]);
    apply(&mut d, json!({"action":"put","field":"x","definition":def})).unwrap();
    assert_eq!(d.theme.assignments(), [0, 1, 2, 2, 3, 4, 5]);
    let save = json!({"name":"CATEGORIES","field":"x","method":"custom:Custom1","k":5,"breaks":def["breaks"]});
    d.apply_data(serde_json::from_value(json!({"categories":save})).unwrap())
        .unwrap();
    assert!(d.table.dataset().cell(6, 2).is_null());
    assert_eq!(d.table.dataset().cell(5, 2), json!(5.));
    d.set_theme("x", "y", "x", "geoequal", 5).unwrap();
    assert_eq!(d.theme.assignments(), [0, 1, 2, 3, 4, 4, 5]);
    d.set_theme("x", "y", "x", "geojenks", 6).unwrap();
    assert_eq!(d.theme.assignments(), [0, 1, 2, 3, 4, 5, 6]);
}
