//! Full-graph spatial error GMM. A single lambda filters all observations,
//! including neighbors on opposite sides of a regime boundary.
use super::*;

pub(in crate::regression) struct Regimes<'a> {
    pub field: &'a str,
    pub groups: &'a [(String, Vec<usize>)],
    pub varying: bool,
    pub mask: Option<Vec<bool>>,
}

// Source column and optional regime. spreg orders X and endogenous columns
// in separate blocks, each with its shared coefficients at the end.
type Column = (usize, Option<usize>);
pub(in crate::regression) struct Layout<'a> {
    spec: Regimes<'a>,
    source: Matrix,
    columns: Vec<Column>,
    terms: Vec<String>,
    basis: Matrix,
    exogenous: usize,
}

fn block(mask: &[bool], start: usize, ng: usize) -> Vec<Column> {
    let mut columns = vec![];
    for g in 0..ng {
        for (i, &vary) in mask.iter().enumerate() {
            if vary {
                columns.push((start + i, Some(g)));
            }
        }
    }
    for (i, &vary) in mask.iter().enumerate() {
        if !vary {
            columns.push((start + i, None));
        }
    }
    columns
}

impl Regimes<'_> {
    fn expand(&self, src: &Matrix, cols: &[Column]) -> Matrix {
        cols.iter()
            .map(|&(i, g)| {
                let Some(g) = g else { return src[i].clone() };
                let mut col = vec![0.; src[i].len()];
                for &row in &self.groups[g].1 {
                    col[row] = src[i][row];
                }
                col
            })
            .collect()
    }
    fn names(&self, src: &[String], cols: &[Column]) -> Result<Vec<String>, String> {
        let names: Vec<_> = cols
            .iter()
            .map(|&(i, g)| {
                let prefix = g.map_or("_Global", |j| self.groups[j].0.as_str());
                format!("{prefix}_{}", src[i])
            })
            .collect();
        if names.iter().collect::<std::collections::HashSet<_>>().len() != names.len() {
            return Err("Ambiguous regime coefficient or instrument names".into());
        }
        Ok(names)
    }
}

// Q = H R^-1. Reuse the instrument span across every filtered fit without
// materializing an n by n projection matrix.
pub(in crate::regression) fn orthonormal(h: &Matrix) -> Result<Matrix, String> {
    if h.is_empty() {
        return Ok(vec![]);
    }
    let scaled: Matrix = h
        .iter()
        .map(|v| {
            let s = norm(v);
            if !s.is_finite() || s <= 0. {
                return Err("Invalid regime instrument".to_string());
            }
            Ok(v.iter().map(|a| a / s).collect())
        })
        .collect::<Result<_, _>>()?;
    let mut r = scaled.clone();
    r.push(vec![0.; h[0].len()]);
    crate::ols::factor(&mut r).map_err(|e| format!("Joint instrument matrix: {e}"))?;
    Ok((0..h.len())
        .map(|i| {
            let mut col = vec![0.; i + 1];
            col[i] = 1.;
            crate::ols::back_substitute(&r, &mut col);
            linear(&scaled[..=i], &col)
        })
        .collect())
}

impl<'a> Layout<'a> {
    pub(in crate::regression) fn new(
        mut spec: Regimes<'a>,
        data: &mut Design,
        endog: usize,
        combo: bool,
    ) -> Result<Self, String> {
        let n = data.outcome.len();
        let ng = spec.groups.len();
        let k = data.z.len() - endog - usize::from(combo);
        let mut mask = spec
            .mask
            .take()
            .unwrap_or_else(|| vec![true; k - 1 + endog]);
        if mask.len() != k - 1 + endog {
            return Err(
                "Provide one regime flag for each X, WX and endogenous variable, excluding Wy"
                    .into(),
            );
        }
        mask.insert(0, spec.varying);
        if combo {
            mask.push(false);
        }
        let terms: Vec<_> = data
            .names
            .iter()
            .zip(&mask)
            .filter(|(_, vary)| **vary)
            .map(|(s, _)| s.clone())
            .collect();
        if terms.is_empty() {
            return Err("At least one coefficient must vary by regime".into());
        }
        let mut columns = block(&mask[..k], 0, ng);
        let mut first = columns.clone();
        columns.extend(block(&mask[k..], k, ng));
        advanced::check_size(n, columns.len())?;
        if !data.first.is_empty() {
            let excluded = data.first.len() - k;
            first.extend(block(&vec![true; excluded], k, ng));
            advanced::check_size(n, first.len())?;
            data.first = spec.expand(&data.first, &first);
            data.instruments = spec.names(&data.instruments, &first)?;
        }
        let basis = orthonormal(&data.first)?;
        let source = std::mem::take(&mut data.z);
        data.z = spec.expand(&source, &columns);
        data.names = spec.names(&data.names, &columns)?;
        Ok(Self {
            spec,
            source,
            columns,
            terms,
            basis,
            exogenous: k,
        })
    }

    pub(in crate::regression) fn project(&self, z: &Matrix) -> Matrix {
        z.iter()
            .map(|col| {
                linear(
                    &self.basis,
                    &self.basis.iter().map(|q| dot(q, col)).collect::<Vec<_>>(),
                )
            })
            .collect()
    }
    pub(super) fn solve(
        &self,
        data: &Design,
        w: &Weights,
        l: f64,
        uncertainty: bool,
    ) -> Result<Fit, String> {
        // Point estimation expands the filtered original columns. Hom/Het
        // covariance filters the expanded structural design instead.
        let transform = |cols: &Matrix| cols.iter().map(|v| filter(w, l, v)).collect::<Matrix>();
        let filtered = if uncertainty {
            transform(&data.z)
        } else {
            self.spec.expand(&transform(&self.source), &self.columns)
        };
        let projected: Matrix = if self.basis.is_empty() {
            filtered.clone()
        } else {
            self.project(&filtered)
        };
        let advanced::LeastSquares { beta, inverse } =
            advanced::least_squares(&projected, &filter(w, l, &data.outcome))?;
        let influence = inference::influence_columns(&projected, &inverse);
        let residuals = minus(&data.outcome, 1., &linear(&data.z, &beta));
        Ok(Fit {
            filtered,
            inverse,
            influence,
            beta,
            residuals,
            clipped: false,
        })
    }

    pub(in crate::regression) fn finish(
        &self,
        result: &mut Value,
        beta: &[f64],
        vm: &Matrix,
        names: &[String],
    ) -> Result<(), String> {
        // Bring the varying X and endogenous coefficients of each regime
        // together for the shared Wald routine, retaining cross covariances.
        let mut indices = vec![];
        let mut offsets = vec![];
        let mut groups = vec![];
        for (g, (label, rows)) in self.spec.groups.iter().enumerate() {
            groups.push(json!({"label":label,"n":rows.len()}));
            offsets.push(indices.len());
            indices.extend(
                self.columns
                    .iter()
                    .enumerate()
                    .filter_map(|(j, &(_, r))| (r == Some(g)).then_some(j)),
            );
        }
        let tests = |order: &[usize]| {
            let b: Vec<_> = order.iter().map(|&i| beta[i]).collect();
            let v: Matrix = order
                .iter()
                .map(|&i| order.iter().map(|&j| vm[i][j]).collect())
                .collect();
            advanced::contrasts(&b, &v, &offsets, &self.terms)
        };
        result["diagnostics"] = tests(&indices)?;
        // spreg.regimes.buildR1var assumes that no shared X precedes
        // a varying endogenous term. When that assumption fails, retain
        // its positional test for reproducibility, with a clear warning.
        let shared_x = self
            .columns
            .iter()
            .filter(|&&(i, g)| i < self.exogenous && g.is_none())
            .count();
        if shared_x > 0 && indices.iter().any(|&j| self.columns[j].0 >= self.exogenous) {
            for j in &mut indices {
                if self.columns[*j].0 >= self.exogenous {
                    *j -= shared_x;
                }
            }
            let positional = tests(&indices)?;
            result["spreg_chow"] = Value::Array(
                positional
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|v| json!([v["stat"], v["p"]]))
                    .collect(),
            );
            result["warnings"].as_array_mut().unwrap().push(json!("Chow tests compare the named coefficients. The spreg positional tests include a shared coefficient in this specification and are saved separately as spreg_chow in Results JSON."));
        }
        result["solver"]["method"] = json!("Joint regimes");
        result["regimes"] = json!(self.spec.field);
        result["groups"] = json!(groups);
        result["vm_names"] = json!(&names[..vm.len()]);
        Ok(())
    }
}
