//! Sparse row products shared by the binary regression graph and numeric CSR.
//! Keep binary rows borrowed for the sparse ML solver's inner iterations.
use crate::{weights::Weights, weights22::Matrix};

pub(super) enum Row<'a> {
    BinaryMean(&'a [usize]),
    Numeric(&'a [usize], &'a [f64]),
}

impl Row<'_> {
    fn dot(&self, x: &[f64]) -> f64 {
        match *self {
            // Divide once, preserving both the old rounding order and W * 1 = 1.
            Self::BinaryMean(ids) => ids.iter().map(|&j| x[j]).sum::<f64>() / ids.len() as f64,
            Self::Numeric(ids, values) => ids.iter().zip(values).map(|(&j, v)| v * x[j]).sum(),
        }
    }

    fn scatter(&self, value: f64, out: &mut [f64]) {
        match *self {
            Self::BinaryMean(ids) => {
                let delta = value / ids.len() as f64;
                for &j in ids {
                    out[j] += delta;
                }
            }
            Self::Numeric(ids, values) => {
                for (&j, w) in ids.iter().zip(values) {
                    out[j] += w * value;
                }
            }
        }
    }
}

pub(super) trait SparseRows {
    fn row(&self, i: usize) -> Row<'_>;
    fn apply(&self, x: &[f64], out: &mut [f64]) {
        for (i, v) in out.iter_mut().enumerate() {
            *v = self.row(i).dot(x);
        }
    }
    fn lag_vector(&self, x: &[f64]) -> Vec<f64> {
        let mut out = vec![0.; x.len()];
        self.apply(x, &mut out);
        out
    }
    fn transpose_lag(&self, x: &[f64]) -> Vec<f64> {
        let mut out = vec![0.; x.len()];
        for (i, &v) in x.iter().enumerate() {
            self.row(i).scatter(v, &mut out);
        }
        out
    }
}

// prepare() has checked the row domain, links, isolates and ML symmetry.
impl SparseRows for Weights {
    fn row(&self, i: usize) -> Row<'_> {
        Row::BinaryMean(&self.neighbors[i])
    }
}

impl SparseRows for CsrWeights {
    fn row(&self, i: usize) -> Row<'_> {
        let range = self.indptr[i]..self.indptr[i + 1];
        Row::Numeric(&self.indices[range.clone()], &self.data[range])
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct CsrWeights {
    n: usize,
    indptr: Vec<usize>,
    indices: Vec<usize>,
    data: Vec<f64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Transform {
    Original,
    Binary,
    RowStandardized,
}

impl CsrWeights {
    /// Entries in each row must be sorted by column and unique. Empty rows and
    /// diagonal entries are permitted here; estimators apply their own rules.
    pub fn new(
        n: usize,
        indptr: Vec<usize>,
        indices: Vec<usize>,
        data: Vec<f64>,
    ) -> Result<Self, String> {
        if n.checked_add(1) != Some(indptr.len())
            || indptr.first() != Some(&0)
            || indptr.last() != Some(&indices.len())
            || indices.len() != data.len()
            || indptr
                .windows(2)
                .any(|p| p[0] > p[1] || p[1] > indices.len())
            || data.iter().any(|v| !v.is_finite())
        {
            return Err("Invalid CSR weights structure or values".into());
        }
        for row in indptr.windows(2) {
            let cols = &indices[row[0]..row[1]];
            if cols.iter().any(|&col| col >= n) || cols.windows(2).any(|p| p[0] >= p[1]) {
                return Err("CSR columns must be sorted, unique and in range".into());
            }
        }
        Ok(Self {
            n,
            indptr,
            indices,
            data,
        })
    }

    pub fn transform(&self, transform: Transform) -> Result<Self, String> {
        let mut result = self.clone();
        match transform {
            Transform::Original => {}
            Transform::Binary => result.data.fill(1.),
            Transform::RowStandardized => {
                for row in self.indptr.windows(2) {
                    let values = &mut result.data[row[0]..row[1]];
                    if values.is_empty() {
                        continue;
                    }
                    let sum: f64 = values.iter().sum();
                    if !sum.is_finite() || sum == 0. {
                        return Err("Cannot row-standardize a zero or non-finite row sum".into());
                    }
                    for value in values {
                        *value /= sum;
                        if !value.is_finite() {
                            return Err("Non-finite normalized weight".into());
                        }
                    }
                }
            }
        }
        Ok(result)
    }

    fn product(&self, x: &[f64], transpose: bool) -> Result<Vec<f64>, String> {
        if x.len() != self.n || x.iter().any(|v| !v.is_finite()) {
            return Err("Invalid weights vector".into());
        }
        let out = if transpose {
            self.transpose_lag(x)
        } else {
            self.lag_vector(x)
        };
        if out.iter().any(|v| !v.is_finite()) {
            return Err("Non-finite weights product".into());
        }
        Ok(out)
    }

    pub fn multiply(&self, x: &[f64]) -> Result<Vec<f64>, String> {
        self.product(x, false)
    }
    pub fn transpose_multiply(&self, x: &[f64]) -> Result<Vec<f64>, String> {
        self.product(x, true)
    }

    fn from_rows(rows: &[Vec<usize>], values: Option<&[Vec<f64>]>) -> Result<Self, String> {
        if let Some(weights) = values {
            if weights.len() != rows.len()
                || rows.iter().zip(weights).any(|(r, v)| r.len() != v.len())
            {
                return Err("Weight values must match every neighbor row".into());
            }
        }
        let mut indptr = Vec::with_capacity(rows.len() + 1);
        let mut indices = Vec::new();
        indptr.push(0);
        for row in rows {
            indices.extend_from_slice(row);
            indptr.push(indices.len());
        }
        let data = match values {
            Some(rows) => rows.iter().flatten().copied().collect(),
            None => vec![1.; indices.len()],
        };
        Self::new(rows.len(), indptr, indices, data)
    }
}

impl TryFrom<&Matrix> for CsrWeights {
    type Error = String;
    /// Preserve the manager's numeric weights, direction and diagonal.
    fn try_from(w: &Matrix) -> Result<Self, String> {
        Self::from_rows(&w.neighbors, w.values.as_deref())
    }
}

impl TryFrom<&Weights> for CsrWeights {
    type Error = String;
    fn try_from(w: &Weights) -> Result<Self, String> {
        if w.keys.len() != w.neighbors.len() {
            return Err("Weights keys do not match rows".into());
        }
        Self::from_rows(&w.neighbors, None)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn manager_retains_numeric_values_and_rejects_shifted_rows() {
        let mut matrix = Matrix {
            neighbors: vec![vec![0, 1], vec![1]],
            values: Some(vec![vec![1., 0.25], vec![1.]]),
        };
        let w = CsrWeights::try_from(&matrix).unwrap();
        assert_eq!(w.multiply(&[3., 4.]).unwrap(), [4., 4.]);
        assert_eq!(w.transpose_multiply(&[4., 3.]).unwrap(), [4., 4.]);
        matrix.values = Some(vec![vec![1.], vec![0.25, 1.]]);
        assert!(CsrWeights::try_from(&matrix).is_err());
    }

    #[test]
    fn transformations_and_isolates() {
        let w = CsrWeights::new(3, vec![0, 2, 3, 3], vec![1, 2, 0], vec![2., 4., 3.]).unwrap();
        assert_eq!(w.multiply(&[1., 2., 3.]).unwrap(), vec![16., 3., 0.]);
        assert_eq!(
            w.transpose_multiply(&[1., 2., 3.]).unwrap(),
            vec![6., 2., 4.]
        );
        assert_eq!(
            w.transform(Transform::Binary)
                .unwrap()
                .multiply(&[1., 2., 3.])
                .unwrap(),
            vec![5., 1., 0.]
        );
        let p = w
            .transform(Transform::RowStandardized)
            .unwrap()
            .multiply(&[1., 2., 3.])
            .unwrap();
        assert!((p[0] - 8. / 3.).abs() < 1e-14 && p[1] == 1. && p[2] == 0.);
        assert_eq!(w.transform(Transform::Original).unwrap(), w);
    }
    #[test]
    fn binary_graph_conversion_matches_existing_spatial_lag() {
        use crate::{
            dataset::Dataset,
            weights::{Contiguity, Weights},
        };
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Chicago.geojson"))
            .unwrap();
        let w = Weights::build(&ds, Contiguity::Queen).unwrap();
        let values = ds.numeric("medinc");
        let csr = CsrWeights::try_from(&w)
            .unwrap()
            .transform(Transform::RowStandardized)
            .unwrap();
        let actual = csr.multiply(&values).unwrap();
        let expected = w.lag_vector(&values);
        let transposed = csr.transpose_multiply(&values).unwrap();
        let expected_transposed = w.transpose_lag(&values);
        for (a, b) in transposed.iter().zip(expected_transposed) {
            assert!((a - b).abs() <= 1e-10 * b.abs().max(1.));
        }
        assert_eq!(actual.len(), 77);
        for (a, b) in actual.iter().zip(expected) {
            assert!((a - b).abs() <= 1e-10 * b.abs().max(1.));
        }
    }
    #[test]
    fn reject_invalid_csr_and_vectors() {
        for (ptr, ix, vals) in [
            (vec![0, 2, 1], vec![0], vec![1.]),
            (vec![0, 2, 2], vec![0, 0], vec![1., 2.]),
            (vec![0, 1, 1], vec![2], vec![1.]),
            (vec![0, 1, 1], vec![1], vec![f64::NAN]),
        ] {
            assert!(CsrWeights::new(2, ptr, ix, vals).is_err());
        }
        let w = CsrWeights::new(2, vec![0, 2, 2], vec![0, 1], vec![1., -1.]).unwrap();
        assert!(w.transform(Transform::RowStandardized).is_err());
        assert!(w.multiply(&[1.]).is_err());
        assert!(w.transpose_multiply(&[1.]).is_err());
        assert!(w.multiply(&[1., f64::INFINITY]).is_err());
    }
}

/// Pack the binary topology once for the repeated ML products. Keeping row
/// sums and dividing by degree avoids rounding changes from pre-scaling.
pub(super) struct BinaryCsr {
    ends: Vec<usize>,
    ids: Vec<usize>,
}
impl BinaryCsr {
    pub(super) fn new(w: &Weights) -> Self {
        let mut ends = Vec::with_capacity(w.neighbors.len() + 1);
        let mut ids = Vec::with_capacity(w.neighbors.iter().map(Vec::len).sum());
        ends.push(0);
        for row in &w.neighbors {
            ids.extend_from_slice(row);
            ends.push(ids.len());
        }
        Self { ends, ids }
    }
    pub(super) fn product(&self, x: &[f64], out: &mut [f64], update: impl Fn(f64, usize) -> f64) {
        for (i, (v, row)) in out.iter_mut().zip(self.ends.windows(2)).enumerate() {
            *v = update(Row::BinaryMean(&self.ids[row[0]..row[1]]).dot(x), i);
        }
    }
}
impl SparseRows for BinaryCsr {
    fn row(&self, i: usize) -> Row<'_> {
        Row::BinaryMean(&self.ids[self.ends[i]..self.ends[i + 1]])
    }
}
