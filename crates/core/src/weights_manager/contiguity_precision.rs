//! Suggest a coordinate tolerance for building polygon contiguity weights.
use crate::dataset::{Dataset, Geometry};
use serde_json::{json, Value};

// GeoDa CreatingWeightDlg.cpp suggests a tolerance a millionth of a
// notional 4K pixel, rounded *up* to a power of ten. Use the same units
// as the fuzzy edge test. A suggestion never changes the layer or weights.
pub(super) fn suggest(ds: &Dataset) -> Result<Value, String> {
    let mut lo = [f64::INFINITY; 2];
    let mut hi = [f64::NEG_INFINITY; 2];
    for shape in &ds.geometries {
        let Geometry::Polygons(parts) = shape else {
            return Err("Precision applies only to polygon contiguity".into());
        };
        for &vertex in parts.iter().flatten().flatten() {
            let point = crate::projection::planar(ds.epsg, vertex)?;
            for j in 0..2 {
                lo[j] = lo[j].min(point[j]);
                hi[j] = hi[j].max(point[j]);
            }
        }
    }
    let extent = (hi[0] - lo[0]).min(hi[1] - lo[1]);
    if !extent.is_finite() || extent <= 0. {
        return Err("Polygon bounds have no area".into());
    }
    let value = libm::pow(10., libm::ceil(libm::log10(extent / 4096. * 1e-6)));
    if !value.is_finite() || value <= 0. {
        return Err("Polygon bounds are too small".into());
    }
    Ok(json!({"value": value, "epsg": ds.epsg}))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::weights_manager::{contiguity, Options};

    fn pair(epsg: u32, gap: f64) -> Dataset {
        Dataset::from_rows(
            epsg,
            vec!["number".into()],
            [0., 1. + gap].into_iter().enumerate().map(|(i, x)| {
                let ring = vec![[x, 0.], [x + 1., 0.], [x + 1., 1.], [x, 1.], [x, 0.]];
                Ok((
                    i.to_string(),
                    Geometry::Polygons(vec![vec![ring]]),
                    vec![json!(i)],
                ))
            }),
        )
        .unwrap()
    }

    #[test]
    fn preview_uses_working_coordinates_without_changing_exact_weights() {
        for (epsg, expected) in [(4326, 1e-9), (3857, 1e-4)] {
            for gap in [5e-10, 5e-7] {
                let ds = pair(epsg, gap);
                let precision = suggest(&ds).unwrap()["value"].as_f64().unwrap();
                assert!((precision / expected - 1.).abs() < 1e-12);
                for kind in ["queen", "rook"] {
                    let mut p = Options {
                        order: 1,
                        precision,
                        ..Options::default()
                    };
                    let fuzzy = contiguity(&ds, kind, &p).unwrap();
                    assert_eq!(fuzzy.neighbors[0].len(), usize::from(gap < 1e-9));
                    p.precision = 0.;
                    let exact = contiguity(&ds, kind, &p).unwrap();
                    assert!(exact.neighbors.iter().all(Vec::is_empty));
                }
            }
        }
    }
}
