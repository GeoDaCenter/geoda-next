//! Binary polygon contiguity in immutable source row order. Matching uses
//! stored f64 vertices, never projected screen coordinates or a snap tolerance.
use crate::dataset::{Dataset, Geometry};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Contiguity {
    Queen,
    Rook,
}

#[derive(Clone, Debug)]
pub struct Weights {
    // Present only for regression on nonuniform links. All other graph
    // consumers continue to receive binary topology from the manager.
    pub(crate) numeric: Option<Box<crate::regression::csr::CsrWeights>>,
    pub(crate) keys: Vec<String>,
    pub(crate) neighbors: Vec<Vec<usize>>,
}

// Bound both the sorted boundary index and the expansion of coincident
// boundaries. One vertex shared by k polygons produces k*(k-1)/2 pairs.
const MAX_SEGMENTS: usize = 2_000_000;
const MAX_PAIRS: usize = 4_000_000;

fn vertex(p: [f64; 2]) -> [u64; 2] {
    // -0 and +0 denote the same position. Dataset validates finite points.
    p.map(|x| if x == 0. { 0 } else { x.to_bits() })
}

impl Weights {
    /// Binary adjacency in source row order. Rows contain sorted column indices.
    /// This does not represent general-valued or transformed spatial weights.
    pub fn neighbors(&self) -> &[Vec<usize>] {
        &self.neighbors
    }

    pub fn build(ds: &Dataset, kind: Contiguity) -> Result<Self, String> {
        if ds.keys.is_empty() || ds.keys.len() != ds.geometries.len() {
            return Err("Expected one polygon geometry per row".into());
        }
        let mut segments = 0usize;
        for geometry in &ds.geometries {
            let Geometry::Polygons(parts) = geometry else {
                return Err("Contiguity requires polygon or multipolygon rows".into());
            };
            if parts.is_empty() || parts.iter().any(Vec::is_empty) {
                return Err("Missing polygon".into());
            }
            for ring in parts.iter().flatten() {
                if ring.len() < 4 || ring.first() != ring.last() {
                    return Err("Invalid polygon ring".into());
                }
                segments = segments.saturating_add(ring.len() - 1);
                if segments > MAX_SEGMENTS {
                    return Err("Contiguity exceeds 2 million boundary segments".into());
                }
            }
        }

        // The key is a vertex for Queen and a canonical undirected segment
        // for Rook. Interior rings and all parts have the same owner slot.
        let mut index = Vec::with_capacity(segments);
        for (i, geometry) in ds.geometries.iter().enumerate() {
            let Geometry::Polygons(parts) = geometry else {
                unreachable!()
            };
            for ring in parts.iter().flatten() {
                for edge in ring.windows(2) {
                    let a = vertex(edge[0]);
                    let b = vertex(edge[1]);
                    if a == b {
                        continue;
                    }
                    let key = match kind {
                        Contiguity::Queen => [a, a],
                        Contiguity::Rook => [a.min(b), a.max(b)],
                    };
                    index.push((key, i));
                }
            }
        }
        index.sort_unstable();
        index.dedup(); // A boundary repeated within one row cannot add a self-edge.
        let groups = || index.chunk_by(|a, b| a.0 == b.0);
        let mut remaining = MAX_PAIRS;
        let mut degrees = vec![0usize; ds.keys.len()];
        for g in groups() {
            let others = g.len() - 1;
            remaining = g
                .len()
                .checked_mul(others)
                .and_then(|n| remaining.checked_sub(n / 2))
                .ok_or("Contiguity exceeds 4 million candidate pairs")?;
            for &(_, i) in g {
                degrees[i] += others;
            }
        }
        let mut neighbors: Vec<Vec<usize>> = degrees.into_iter().map(Vec::with_capacity).collect();
        for g in groups() {
            for (k, &(_, i)) in g.iter().enumerate() {
                for &(_, j) in &g[..k] {
                    neighbors[i].push(j);
                    neighbors[j].push(i);
                }
            }
        }
        drop(index);
        for row in &mut neighbors {
            row.sort_unstable();
            row.dedup(); // Adjacent rows can share many vertices and segments.
            row.shrink_to_fit();
        }
        Ok(Self {
            numeric: None,
            keys: ds.keys.clone(),
            neighbors,
        })
    }

    fn values(&self, ds: &Dataset, field: &str) -> Result<Vec<f64>, String> {
        if self.keys != ds.keys {
            return Err("Weights row keys or order do not match this dataset".into());
        }
        let values = ds.numeric(field);
        if values.len() != self.keys.len() || values.iter().any(|v| !v.is_finite()) {
            return Err(format!(
                "Expected a numeric field without missing values: {field}"
            ));
        }
        Ok(values)
    }

    /// Row-standardized binary weights. An island has a zero row.
    pub fn lag(&self, ds: &Dataset, field: &str) -> Result<Vec<f64>, String> {
        let x = self.values(ds, field)?;
        Ok(self.neighbors.iter().map(|row| average(row, &x)).collect())
    }

    /// Global Moran's I = n/S0 * (z' W z)/(z' z). Islands participate in
    /// centering and variance, but only nonempty rows contribute to S0.
    pub fn moran(&self, ds: &Dataset, field: &str) -> Result<f64, String> {
        let mut z = self.values(ds, field)?;
        let s0 = self.neighbors.iter().filter(|row| !row.is_empty()).count();
        if s0 == 0 {
            return Err("Moran's I requires at least one neighbor pair".into());
        }
        // Shift before centering to preserve small differences around a large
        // offset. Rescaling leaves I unchanged and keeps products bounded.
        let factor = if z.iter().any(|v| v.abs() > f64::MAX / 2.) {
            0.5
        } else {
            1.
        };
        let origin = z[0] * factor;
        let mut scale = 0f64;
        for v in &mut z {
            *v = *v * factor - origin;
            scale = scale.max(v.abs());
        }
        if scale == 0. {
            return Err("Moran's I is undefined for a constant field".into());
        }
        let n = z.len() as f64;
        let mean = z.iter().map(|v| v / scale).sum::<f64>() / n;
        for v in &mut z {
            *v = *v / scale - mean;
        }
        let numerator: f64 = self
            .neighbors
            .iter()
            .zip(&z)
            .map(|(row, v)| v * average(row, &z))
            .sum();
        let denominator: f64 = z.iter().map(|v| v * v).sum();
        Ok(n / s0 as f64 * numerator / denominator)
    }
}

fn average(row: &[usize], x: &[f64]) -> f64 {
    if row.is_empty() {
        return 0.;
    }
    let n = row.len() as f64;
    let sum: f64 = row.iter().map(|&j| x[j]).sum();
    if sum.is_finite() {
        return sum / n;
    }
    // A finite average can have an overflowing unscaled sum.
    let scale = row.iter().map(|&j| x[j].abs()).fold(0., f64::max);
    row.iter().map(|&j| x[j] / scale).sum::<f64>() / n * scale
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use Contiguity::{Queen, Rook};

    fn square(x: f64, y: f64) -> Vec<[f64; 2]> {
        vec![[x, y], [x + 1., y], [x + 1., y + 1.], [x, y + 1.], [x, y]]
    }

    fn grid() -> Dataset {
        // A-B share a full edge in reverse order, B-C meet at a corner.
        // D is an island. Nonalphabetical keys make slot order observable.
        let rows = [
            ("Z", 0., 0., 1),
            ("Y", 1., -0., 2),
            ("A", 2., 1., 3),
            ("I", 7., 4., 6),
        ];
        Dataset::from_rows(
            4326,
            vec![
                "x".into(),
                "constant".into(),
                "partial".into(),
                "label".into(),
            ],
            rows.into_iter().map(|(key, x, y, value)| {
                Ok((
                    key.into(),
                    Geometry::Polygons(vec![vec![square(x, y)]]),
                    vec![
                        json!(value),
                        json!(1),
                        json!((value != 6).then_some(value)),
                        json!(key),
                    ],
                ))
            }),
        )
        .unwrap()
    }

    #[test]
    fn corner_edge_island_and_row_standardization() {
        let ds = grid();
        let q = Weights::build(&ds, Queen).unwrap();
        let r = Weights::build(&ds, Rook).unwrap();
        assert_eq!(q.neighbors, [vec![1], vec![0, 2], vec![1], vec![]]);
        assert_eq!(r.neighbors, [vec![1], vec![0], vec![], vec![]]);
        assert_eq!(q.lag(&ds, "x").unwrap(), [2., 2., 2., 0.]);
        assert_eq!(r.lag(&ds, "x").unwrap(), [2., 1., 0., 0.]);
        // z = [-2,-1,0,3], z'z = 14, z'Wz = 3 or 4, S0 = 3 or 2.
        assert!((q.moran(&ds, "x").unwrap() - 2. / 7.).abs() < 1e-14);
        assert!((r.moran(&ds, "x").unwrap() - 4. / 7.).abs() < 1e-14);
    }

    #[test]
    fn duplicate_vertices_partial_edges_and_signed_zero() {
        let mut ds = grid();
        let Geometry::Polygons(parts) = &mut ds.geometries[0] else {
            unreachable!()
        };
        // Splitting one edge invalidates the exact Rook match with B.
        // Duplicate points at the common corner are not zero-length matches.
        parts[0][0].insert(2, [1., 0.5]);
        parts[0][0].insert(2, [1., 0.]);
        let Geometry::Polygons(parts) = &mut ds.geometries[1] else {
            unreachable!()
        };
        parts[0][0].insert(1, [1., -0.]);
        let w = Weights::build(&ds, Rook).unwrap();
        assert!(w.neighbors.iter().all(Vec::is_empty));
        assert_eq!(w.lag(&ds, "x").unwrap(), [0.; 4]);
        assert!(w.moran(&ds, "x").is_err());
        assert_eq!(Weights::build(&ds, Queen).unwrap().neighbors[0], [1]);
    }

    #[test]
    fn one_ulp_gap_is_not_a_shared_boundary() {
        let mut ds = grid();
        ds.geometries[1] = Geometry::Polygons(vec![vec![square(1. + f64::EPSILON, 0.)]]);
        for rule in [Queen, Rook] {
            assert!(Weights::build(&ds, rule).unwrap().neighbors[0].is_empty());
        }
    }

    #[test]
    fn finite_extremes_have_a_finite_lag_and_moran() {
        let max = f64::MAX;
        let rows = grid()
            .geometries
            .into_iter()
            .zip([max, -max, max, -max])
            .enumerate()
            .map(|(i, (g, x))| Ok((i.to_string(), g, vec![json!(x)])));
        let ds = Dataset::from_rows(4326, vec!["x".into()], rows).unwrap();
        let w = Weights::build(&ds, Queen).unwrap();
        assert_eq!(w.lag(&ds, "x").unwrap(), [-max, max, -max, 0.]);
        assert_eq!(w.moran(&ds, "x").unwrap(), -1.);
    }

    #[test]
    fn parts_and_holes_count_once_per_row() {
        let mut ds = grid();
        let shell = vec![[5., 2.], [10., 2.], [10., 7.], [5., 7.], [5., 2.]];
        ds.geometries[0] =
            Geometry::Polygons(vec![vec![square(0., 0.)], vec![shell, square(7., 4.)]]);
        for rule in [Queen, Rook] {
            let w = Weights::build(&ds, rule).unwrap();
            assert_eq!(w.neighbors[0], [1, 3]);
            assert_eq!(w.neighbors[3], [0]);
            assert_eq!(w.lag(&ds, "x").unwrap()[0], 4.);
        }
    }

    #[test]
    fn rejects_incompatible_geometry_fields_and_row_domains() {
        let mut ds = grid();
        let w = Weights::build(&ds, Queen).unwrap();
        assert!(w.moran(&ds, "constant").is_err());
        for field in ["partial", "label", "unknown"] {
            assert!(w.lag(&ds, field).is_err());
            assert!(w.moran(&ds, field).is_err());
        }
        ds.keys.swap(0, 1);
        assert!(w.lag(&ds, "x").is_err());
        ds.keys.swap(0, 1);
        ds.keys[1] = "changed".into();
        assert!(w.moran(&ds, "x").is_err());
        for g in [Geometry::Point([0., 0.]), Geometry::Empty] {
            ds.geometries[0] = g;
            assert!(Weights::build(&ds, Queen).is_err());
        }
    }

    #[test]
    fn coincident_polygons_stop_before_quadratic_expansion() {
        let ds = Dataset::from_rows(
            4326,
            vec!["x".into()],
            (0..1500).map(|i| {
                Ok((
                    i.to_string(),
                    Geometry::Polygons(vec![vec![square(0., 0.)]]),
                    vec![json!(i)],
                ))
            }),
        )
        .unwrap();
        assert!(Weights::build(&ds, Queen)
            .unwrap_err()
            .contains("candidate pairs"));
    }

    #[test]
    fn guerry_litercy() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
        for rule in [Queen, Rook] {
            let w = Weights::build(&ds, rule).unwrap();
            assert_eq!(w.neighbors.len(), 85);
            assert_eq!(w.neighbors.iter().map(Vec::len).sum::<usize>(), 420);
            assert_eq!(w.neighbors[0], [35, 36, 66, 68]);
            let expected = 1_308_199_159. / 1_823_006_640.; // tests/integration/weights.py
            assert!((w.moran(&ds, "Litercy").unwrap() - expected).abs() < 1e-12);
        }
    }
}
