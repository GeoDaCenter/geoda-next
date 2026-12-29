//! Edge cases complement the end-to-end Italy and Oaxaca examples.
use geoda_plot_core::{
    dataset::Dataset,
    spatial_calculations::{build, transform},
    weights_manager::{Entry, Matrix},
};
use serde_json::{json, Value};
fn data() -> Dataset {
    Dataset::from_geojson(br#"{"type":"FeatureCollection","features":[
      {"type":"Feature","geometry":{"type":"Point","coordinates":[0,0]},"properties":{"x":0,"v":4}},
      {"type":"Feature","geometry":{"type":"Point","coordinates":[1,0]},"properties":{"x":0,"v":8}},
      {"type":"Feature","geometry":{"type":"Point","coordinates":[2,0]},"properties":{"x":2,"v":null}},
      {"type":"Feature","geometry":{"type":"Point","coordinates":[4,0]},"properties":{"x":3,"v":12}}
    ]}"#).unwrap()
}
fn entry(matrix: Matrix, params: Value) -> Entry {
    Entry {
        name: "test".into(),
        id: "__geoda_id".into(),
        kind: "advanced".into(),
        params,
        matrix,
    }
}
#[test]
fn inverse_rejects_coincident_points_overflow_and_invalid_parameters() {
    let ds = data();
    for opts in [
        json!({"fields":["x"],"method":"knn","k":1}),
        json!({"power":0}),
        json!({"power":-1}),
        json!({"power":4096,"threshold":4}),
        json!({"family":"bad"}),
        json!({"family":"kernel","bandwidth":"bad"}),
        json!({"kernel":"bad"}),
    ] {
        assert!(build(&ds, &[], &opts).is_err(), "{opts}");
    }
    let g = build(&ds, &[], &json!({"power":2,"threshold":2})).unwrap();
    assert_eq!(g.values.unwrap()[0], vec![1., 0.25]);
}

#[test]
fn five_functions_include_boundary_and_preserve_the_diagonal() {
    let ds = data();
    let g = std::f64::consts::TAU.sqrt().recip();
    for (kernel, at_half, at_one, at_zero) in [
        ("uniform", 0.5, 0.5, 0.5),
        ("triangular", 0.5, 0., 1.),
        ("epanechnikov", 0.5625, 0., 0.75),
        ("quartic", 135. / 256., 0., 15. / 16.),
        ("gaussian", g * (-0.125f64).exp(), g * (-0.5f64).exp(), g),
    ] {
        let params = json!({"family":"kernel","kernel":kernel,"threshold":2,"diagonal":true});
        let graph = build(&ds, &[], &params).unwrap();
        assert_eq!(graph.neighbors[0], vec![1, 2, 0]);
        let row = &graph.values.as_ref().unwrap()[0];
        assert!((row[0] - at_half).abs() < 1e-14);
        assert!((row[1] - at_one).abs() < 1e-14);
        assert!((row[2] - at_zero).abs() < 1e-14);
    }
    let values = |band: &str| {
        let p = json!({"family":"kernel","kernel":"triangular","bandwidth":band,"k":2});
        build(&ds, &[], &p).unwrap().values.unwrap()
    };
    assert_eq!(values("adaptive")[0], vec![0.5, 0., 1.]);
    assert_eq!(values("maximum")[0], vec![1. - 1. / 3., 1. - 2. / 3., 1.]);
}

#[test]
fn normalize_correctly_for_binary_inverse_and_kernel_even_with_missing_and_islands() {
    let ds = data();
    let mut e = entry(
        Matrix {
            neighbors: vec![vec![1, 2, 3], vec![2], vec![1], vec![]],
            values: Some(vec![vec![1., 2., 3.], vec![1.], vec![1.], vec![]]),
        },
        json!({"family":"inverse"}),
    );
    let calc = |e: &Entry, mut p: Value| {
        p["op"] = json!("lag");
        p["x"] = json!("v");
        transform(&ds, e, &p).map(|v| v["values"].clone())
    };
    assert_eq!(
        calc(&e, json!({"standard":true})).unwrap(),
        json!([11., null, 8., null])
    );
    assert_eq!(
        calc(&e, json!({"standard":true,"diagonal":true})).unwrap()[0],
        15.
    );
    assert_eq!(
        calc(&e, json!({"median":true})).unwrap(),
        json!([10., null, 8., null])
    );
    assert_eq!(
        calc(&e, json!({"binary":true,"diagonal":true})).unwrap(),
        json!([8., 8., null, null])
    );
    e.params = json!({"format":"kwt"});
    assert!(calc(&e, json!({})).is_err());
    e.matrix.neighbors = vec![vec![0, 1], vec![0, 1], vec![1, 2], vec![0, 3]];
    e.matrix.values = Some(vec![
        vec![0.75, 0.5],
        vec![0.5, 0.75],
        vec![0.5, 0.75],
        vec![0., 0.75],
    ]);
    assert_eq!(calc(&e, json!({})).unwrap(), json!([7., 8., null, 9.]));
    for p in [
        json!({"binary":true}),
        json!({"standard":true}),
        json!({"diagonal":false}),
        json!({"median":true}),
    ] {
        assert!(calc(&e, p).is_err());
    }
}
