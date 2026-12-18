//! Independent projected fixtures generated from the two real Guerry sources.
//! Run explicitly with GDAL installed:
//! bash tools/cargo.sh test -p geoda-plot-core --test projection_gdal --release --locked -- --ignored --nocapture
use geoda_plot_core::{
    dataset::{Dataset, Geometry},
    shapefile,
};
use std::{fs, path::Path, process::Command, time::SystemTime};

fn shp(dir: &Path) -> Dataset {
    let file = |ext| fs::read(dir.join(format!("Guerry.{ext}"))).unwrap();
    shapefile::read(
        &file("shp"),
        &file("dbf"),
        Some(&file("prj")),
        Some(&file("cpg")),
    )
    .unwrap()
}

fn geojson(dir: &Path) -> Dataset {
    Dataset::from_geojson(&fs::read(dir.join("Guerry.geojson")).unwrap()).unwrap()
}

fn points(g: &Geometry) -> impl Iterator<Item = &[f64; 2]> {
    let Geometry::Polygons(parts) = g else {
        panic!("Guerry departments must be polygons")
    };
    parts.iter().flatten().flatten()
}

fn check(original: Dataset, projected: Dataset, label: &str) {
    assert_eq!(original.epsg, 4326);
    assert_eq!(projected.epsg, 3857);
    assert_eq!(original.keys.len(), 85);
    assert_eq!(original.keys, projected.keys);
    assert_eq!(original.numeric("Litercy"), projected.numeric("Litercy"));
    let mut count = 0;
    let mut max_error = 0f64;
    for (before, after) in original.geometries.iter().zip(&projected.geometries) {
        assert_eq!(points(before).count(), points(after).count());
        for ([x, y], [u, v]) in points(before).zip(points(after)) {
            count += 1;
            max_error = max_error.max((x - u).abs()).max((y - v).abs());
        }
    }
    assert_eq!(count, 44_461);
    println!("{label}: 85 records, {count} vertices, max error {max_error:.3e} degrees");
    assert!(max_error < 1e-8);
    // Project restore must keep WGS84 coordinates and the original CRS tag.
    let snapshot = projected.snapshot();
    let bytes = serde_json::to_vec(&snapshot).unwrap();
    let restored = Dataset::from_snapshot(serde_json::from_slice(&bytes).unwrap()).unwrap();
    assert_eq!(restored.snapshot(), snapshot);
}

#[test]
#[ignore = "requires ogr2ogr on PATH"]
fn guerry_reprojected_by_gdal() {
    let demo = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
    let stamp = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let temp = std::env::temp_dir().join(format!("geoda-ogr-{}-{stamp}", std::process::id()));
    fs::create_dir(&temp).unwrap();
    for (format, option, src) in [
        ("ESRI Shapefile", "ENCODING=UTF-8", "guerry/Guerry.shp"),
        ("GeoJSON", "COORDINATE_PRECISION=10", "Guerry.geojson"),
    ] {
        let input = demo.join(src);
        let result = Command::new("ogr2ogr")
            .args(["-f", format, "-lco", option, "-t_srs", "EPSG:3857"])
            .arg(temp.join(input.file_name().unwrap()))
            .arg(input)
            .output()
            .expect("Install GDAL to run this optional integration test");
        assert!(
            result.status.success(),
            "{}",
            String::from_utf8_lossy(&result.stderr)
        );
    }
    let projected = (shp(&temp), geojson(&temp));
    fs::remove_dir_all(&temp).unwrap();
    check(shp(&demo.join("guerry")), projected.0, "Shapefile");
    check(geojson(&demo), projected.1, "GeoJSON");
}
