//! Shared scenarios for the native and WebAssembly selection paths. Expected
//! source IDs are independently checked against the GeoJSON by brush-gestures.test.mjs.
use geoda_plot_core::{
    brushing::BrushShape,
    dataset::Dataset,
    model::{Data, Kind, Layout},
    selection::Mode,
};
use serde::Deserialize;

#[derive(Deserialize)]
struct Case {
    view: usize,
    shape: BrushShape,
    a: [f32; 2],
    b: [f32; 2],
    first: Vec<String>,
    moved: Vec<String>,
}

const L: Layout = Layout {
    size: [512., 384.],
    origin: [0., 0.],
    scale: [512., 384.],
};

fn check(d: &mut Data, expected: &[String]) {
    d.plot.set_selection(d.table.store.bits());
    assert_eq!(d.plot.selection(), d.table.store.bits());
    assert_eq!(d.table.store.count(), expected.len());
    let ids = d.table.dataset().keys.clone();
    let mut selected = Vec::new();
    for keys in ids.chunks(100) {
        for (key, flag) in keys.iter().zip(d.table.flags(keys).unwrap()) {
            if flag {
                selected.push(key.clone());
            }
        }
    }
    assert_eq!(selected, expected);
    assert_eq!(
        d.plot.counts().1.iter().sum::<u32>() as usize,
        expected.len()
    );
}

#[test]
fn chicago_shapes_preview_move_cancel_commit_and_undo_link_identical_ids() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Carjackings.geojson")).unwrap();
    let mut d = Data::new("Carjackings".into(), ds).unwrap();
    d.set_theme("Longitude", "Latitude", "Longitude", "quantile", 5)
        .unwrap();
    let cases: Vec<Case> = serde_json::from_slice(include_bytes!(
        "../../../tests/integration/brush-gestures-cases.json"
    ))
    .unwrap();
    assert_eq!(cases.len(), 6);
    for Case {
        view,
        shape,
        a,
        b,
        first,
        moved,
    } in cases
    {
        let kind = [Kind::Map, Kind::Scatter][view];
        let origin = d.shape_hits(kind, L, a, b, false, shape);
        let shift = |[x, y]: [f32; 2]| [x + 37., y - 11.];
        let next = d.shape_hits(kind, L, shift(a), shift(b), false, shape);
        let s = &mut d.table.store;
        s.begin(s.revision(), Mode::Replace).unwrap();
        s.preview(&origin).unwrap();
        check(&mut d, &first);
        d.table.store.finish(&origin).unwrap();
        for cancel in [true, false] {
            let s = &mut d.table.store;
            s.begin(s.revision(), Mode::Replace).unwrap();
            s.preview(&origin).unwrap();
            s.preview(&next).unwrap();
            check(&mut d, &moved);
            if cancel {
                d.table.store.cancel().unwrap();
            } else {
                d.table.store.finish(&next).unwrap();
                check(&mut d, &moved);
                let s = &mut d.table.store;
                s.undo(s.revision()).unwrap();
            }
            check(&mut d, &first);
        }
    }
}

#[test]
fn line_matches_geoda_three_pixel_distance_and_endpoint_constraints() {
    let line = BrushShape::Line.region([30., 40.], [0., 0.]);
    assert!(line.contains([30., 40.]));
    assert!(line.contains([0., 0.]));
    assert!(line.contains([18., 19.])); // |4*18-3*19| / 5 = 3
    assert!(!line.contains([18.1, 19.]));
    assert!(!line.contains([30.1, 40.]));
    let horizontal = BrushShape::Line.region([10., 5.], [100., 5.]);
    assert!(horizontal.contains([25., 5.]));
    assert!(!horizontal.contains([25., 6.]));
    assert!(horizontal.movable([25., 9.]));
    assert!(!horizontal.movable([25., 11.]));
    let circle = BrushShape::Circle.region([50., 50.], [47., 54.]);
    assert!(circle.contains([50., 45.]));
    assert!(!circle.contains([46., 46.]));
}

#[test]
fn polygon_centers_match_original_including_one_slot_for_multipart_objects() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
    let d = Data::new("Guerry".into(), ds).unwrap();
    let [west, north, width, height] = d.extent;
    let mut centers = 0;
    for (slot, geometry) in d.table.dataset().geometries.iter().enumerate() {
        if let geoda_plot_core::dataset::Geometry::Polygons(parts) = geometry {
            let vertices: Vec<_> = parts.iter().flatten().flatten().collect();
            let mean =
                |j: usize| vertices.iter().map(|p| p[j]).sum::<f64>() / vertices.len() as f64;
            let [x, y] = geoda_plot_core::model::project([mean(0), mean(1)]);
            let a = L.point([((x - west) / width) as f32, ((y - north) / height) as f32]);
            centers += 1;
            for shape in [BrushShape::Circle, BrushShape::Line] {
                let selected = d.shape_hits(Kind::Map, L, a, [a[0] + 4., a[1] + 3.], false, shape);
                assert_eq!(selected.iter().filter(|&&i| i == slot).count(), 1);
                assert_eq!(
                    d.shape_hits(Kind::Map, L, a, a, true, shape),
                    d.hits(Kind::Map, L, a, a, true)
                );
            }
        }
    }
    assert_eq!(centers, 85);
}
