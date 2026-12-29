//! Verify geometry creation, source keys and selection through shape operations.
use geoda_plot_core::{
    csv,
    dataset::{Dataset, Geometry},
    model::Data,
    project::DataEdit,
    selection::Mode,
};
use serde_json::{json, Value};
use std::sync::Arc;

fn request(name: &str, shape: Value) -> DataEdit {
    serde_json::from_value(json!({"name":name,"shape":shape})).unwrap()
}

fn points(x: &str, y: &str, skip: bool) -> DataEdit {
    request(
        "Points",
        json!({"kind":"points","x":x,"y":y,"epsg":4326,"skip_missing":skip}),
    )
}

#[test]
fn chicago_2020_csv_to_points_full_keys_values_and_selection() {
    // Reconstruct the relevant columns from the distributed incident sample.
    // Attribute coordinates are rounded to nine decimals, relative to geometry.
    let sample: Value =
        serde_json::from_slice(include_bytes!("../../../assets/demo/Carjackings.geojson")).unwrap();
    let source = sample["features"].as_array().unwrap();
    let mut csv = String::from("ID,Date,Ward,Latitude,Longitude\n");
    let mut november = vec![];
    for (i, f) in source.iter().enumerate() {
        let p = &f["properties"];
        if p["Date"].as_str().unwrap().starts_with("11/") {
            november.push(i);
        }
        csv.push_str(&format!(
            "{},{},{},{},{}\n",
            p["ID"], p["Date"], p["Ward"], p["Latitude"], p["Longitude"]
        ));
    }
    let options = csv::Options {
        id: Some("ID".into()),
        ..Default::default()
    };
    let table = csv::read(csv.as_bytes(), &options).unwrap();
    assert_eq!(table.epsg, 0);
    assert_eq!(table.keys.len(), 1412);
    assert!(table
        .geometries
        .iter()
        .all(|g| matches!(g, Geometry::Empty)));
    let mut d = Data::new("Incidents".into(), table).unwrap();
    assert_eq!(november.len(), 207);
    d.table.store.apply(0, Mode::Replace, &november).unwrap();
    d.apply_data(points("Longitude", "Latitude", false))
        .unwrap();
    assert_eq!(d.layers.len(), 2);
    assert!(d.map_selectable());
    let ds = d.table.dataset();
    let original = d.layers[0].data.as_ref().unwrap().table.dataset();
    assert_eq!(ds.keys, original.keys);
    assert_eq!(ds.epsg, 4326);
    for i in 0..=ds.columns.len() {
        assert!(Arc::ptr_eq(
            original.arrow_batch().column(i),
            ds.arrow_batch().column(i)
        ));
    }
    let direct = csv::read(
        csv.as_bytes(),
        &csv::Options {
            x: Some("Longitude".into()),
            y: Some("Latitude".into()),
            ..options
        },
    )
    .unwrap();
    assert_eq!(ds.snapshot(), direct.snapshot());
    for (i, f) in source.iter().enumerate() {
        let Geometry::Point(p) = ds.geometries[i] else {
            panic!()
        };
        assert_eq!(ds.keys[i], f["id"]);
        for (j, v) in p.iter().enumerate() {
            assert!((v - f["geometry"]["coordinates"][j].as_f64().unwrap()).abs() < 1e-9);
        }
        assert_eq!(d.table.store.bits()[i] != 0, november.contains(&i));
    }
    assert_eq!(d.table.store.bits(), d.plot.selection());
    let bytes = d.save().unwrap();
    assert_eq!(Data::from_project(&bytes).unwrap().save().unwrap(), bytes);
}

#[test]
fn missing_coordinates_are_explicit_and_atomic() {
    let bytes=b"id,longitude,latitude,field\nNA,-87.6,41.9,NA\n02,-87.5,NA,3\n03,,41.8,4\n04,-87.6,41.6,5\n";
    let opts = csv::Options {
        id: Some("id".into()),
        missing: Some("NA".into()),
        ..Default::default()
    };
    let mut d = Data::new("Source".into(), csv::read(bytes, &opts).unwrap()).unwrap();
    assert!(d.table.dataset().cell(0, 3).is_null());
    d.table.store.apply(0, Mode::Replace, &[0, 1, 2]).unwrap();
    let before = d.save().unwrap();
    for edit in [
        points("longitude", "latitude", false),
        points("longitude", "longitude", true),
        points("id", "latitude", false),
        points("latitude", "longitude", true),
        request(
            "Source",
            json!({"kind":"points","x":"longitude","y":"latitude","epsg":4326,"skip_missing":true}),
        ),
        request(
            "Grid",
            json!({"kind":"grid","layer":0,"rows":10,"columns":5}),
        ),
    ] {
        assert!(d.apply_data(edit).is_err());
        assert_eq!(d.save().unwrap(), before);
    }
    let direct = csv::read(
        bytes,
        &csv::Options {
            x: Some("longitude".into()),
            y: Some("latitude".into()),
            ..opts
        },
    );
    assert!(direct
        .unwrap_err()
        .contains("CSV record 3: missing coordinate latitude"));
    d.apply_data(points("longitude", "latitude", true)).unwrap();
    assert_eq!(d.table.dataset().keys, ["NA", "04"]);
    assert_eq!(d.table.store.bits(), [1, 0]);
    assert_eq!(
        d.layers[0].data.as_ref().unwrap().table.store.bits(),
        [1, 1, 1, 0]
    );
}

#[test]
fn chicago_community_area_grid_matches_book_figures_214_and_215() {
    let source =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap();
    let mut d = Data::new("Chicago".into(), source).unwrap();
    assert_eq!(d.rows.len(), 77);
    d.apply_data(request(
        "Grid",
        json!({"kind":"grid","layer":0,"rows":10,"columns":5}),
    ))
    .unwrap();
    let ds = d.table.dataset();
    assert_eq!(ds.keys.len(), 50);
    let [west, south, east, north] = [
        -87.9401140825235,
        41.644543121506054,
        -87.52413710389523,
        42.023038586147585,
    ];
    let dx = (east - west) / 5.;
    let dy = (north - south) / 10.;
    for (i, g) in ds.geometries.iter().enumerate() {
        let Geometry::Polygons(p) = g else { panic!() };
        let row = i / 5;
        let col = i % 5;
        assert_eq!(ds.keys[i], (i + 1).to_string());
        assert_eq!(ds.cell(i, 1), json!((row + 1) as f64));
        assert_eq!(ds.cell(i, 2), json!((col + 1) as f64));
        let ring = &p[0][0];
        assert_eq!(ring.len(), 5);
        for (k, (u, v)) in [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)].iter().enumerate() {
            assert!((ring[k][0] - (west + (col + u) as f64 * dx)).abs() < 1e-12);
            assert!((ring[k][1] - (north - (row + v) as f64 * dy)).abs() < 1e-12);
        }
    }
    let snapshot = ds.snapshot();
    d.apply_data(request(
        "Manual",
        json!({"kind":"grid","rows":10,"columns":5,"bounds":[west,south,east,north]}),
    ))
    .unwrap();
    assert_eq!(snapshot, d.table.dataset().snapshot());
    let before = d.save().unwrap();
    assert_eq!(before, Data::from_project(&before).unwrap().save().unwrap());
    for invalid in [
        json!({"kind":"grid","layer":0,"rows":0,"columns":1}),
        json!({"kind":"grid","layer":0,"rows":50000,"columns":50000}),
        json!({"kind":"grid","layer":10,"rows":1,"columns":3}),
        json!({"kind":"grid","bounds":[2,1,2,3],"rows":1,"columns":3}),
        json!({"kind":"grid","bounds":[0,1,2,89],"rows":1,"columns":3}),
        json!({"kind":"grid","bounds":[0,1,2,3],"layer":0,"rows":1,"columns":3}),
    ] {
        assert!(d.apply_data(request("Invalid", invalid)).is_err());
        assert_eq!(before, d.save().unwrap());
    }
}
