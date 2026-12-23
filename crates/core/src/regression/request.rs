//! Shared model classification and validated inputs for regression estimators.
//! This module preserves the current row domain and weight restrictions.
use crate::{dataset::Dataset, weights::Weights};

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Model {
    Ols,
    Slx,
    Lag,
    Error,
}
impl Model {
    pub fn parse(value: &str) -> Result<Self, String> {
        match value {
            "ols" => Ok(Self::Ols),
            "slx" => Ok(Self::Slx),
            "lag" => Ok(Self::Lag),
            "error" => Ok(Self::Error),
            _ => Err("Choose ols, slx, lag or error, or use IvMethod for tsls and gm_lag".into()),
        }
    }
    pub fn is_ml(self) -> bool {
        matches!(self, Self::Lag | Self::Error)
    }
}

/// Host-neutral input. Use the public fit adapter for the legacy string API.
pub struct Request<'a> {
    pub model: Model,
    pub y: &'a str,
    pub x: &'a [String],
    pub weights: Option<&'a Weights>,
}

pub(super) struct Prepared<'a> {
    pub weights: Option<&'a Weights>,
    pub n: usize,
    pub k: usize,
    pub links: usize,
    pub outcome: Vec<f64>,
    pub design: Vec<Vec<f64>>,
}

pub(super) fn validate(ds: &Dataset, w: &Weights, ml: bool) -> Result<(), String> {
    validate_graph(ds, w, ml, false)
}
pub(super) fn validate_graph(
    ds: &Dataset,
    w: &Weights,
    ml: bool,
    allow_empty: bool,
) -> Result<(), String> {
    let n = ds.keys.len();
    if w.keys != ds.keys || w.neighbors.len() != n {
        return Err("Spatial weights must match the current row keys and order".into());
    }
    for (i, row) in w.neighbors.iter().enumerate() {
        if row.is_empty() && !allow_empty {
            return Err("Regression weights must have no isolated observations".into());
        }
        if row.windows(2).any(|p| p[0] >= p[1]) || row.iter().any(|&j| j >= n || i == j) {
            return Err("Invalid or duplicated spatial link".into());
        }
        if ml
            && row
                .iter()
                .any(|&j| w.neighbors[j].binary_search(&i).is_err())
        {
            return Err(
                "Spatial ML requires symmetric adjacency before row standardization".into(),
            );
        }
    }
    if ml && w.numeric.is_some() {
        w.measure()?;
    }
    Ok(())
}

pub(super) fn prepare<'a>(ds: &Dataset, request: &Request<'a>) -> Result<Prepared<'a>, String> {
    prepare_inner(ds, request, false)
}

pub(super) fn prepare_classic<'a>(
    ds: &Dataset,
    request: &Request<'a>,
) -> Result<Prepared<'a>, String> {
    prepare_inner(ds, request, request.model == Model::Ols)
}

fn prepare_inner<'a>(
    ds: &Dataset,
    request: &Request<'a>,
    allow_empty: bool,
) -> Result<Prepared<'a>, String> {
    let Request {
        weights,
        model,
        y,
        x,
    } = *request;
    let n = ds.keys.len();
    let k = x.len() + 1;
    let ml = model.is_ml();
    if x.is_empty()
        || x.len() > 16
        || x.iter()
            .enumerate()
            .any(|(i, c)| c == y || x[..i].contains(c))
    {
        return Err("Select 1 to 16 distinct predictors, excluding the dependent variable".into());
    }
    if n <= k + usize::from(ml) {
        return Err("Not enough observations for residual degrees of freedom".into());
    }
    if n.saturating_mul(k) > 2_000_000 {
        return Err("Regression exceeds 2 million design cells".into());
    }
    if let Some(w) = weights {
        validate_graph(ds, w, ml, allow_empty)?;
        if allow_empty && w.neighbors.iter().all(Vec::is_empty) {
            return Err("Spatial diagnostics require at least one link".into());
        }
    } else if ml {
        return Err("Spatial ML requires weights".into());
    }
    let links = weights
        .map(|w| w.neighbors.iter().map(Vec::len).sum::<usize>())
        .unwrap_or(0);
    let outcome = column(ds, y)?;
    let mut design = vec![vec![1.; n]];
    for col in x {
        design.push(column(ds, col)?);
    }
    Ok(Prepared {
        weights,
        n,
        k,
        links,
        outcome,
        design,
    })
}

pub(super) fn column(ds: &Dataset, name: &str) -> Result<Vec<f64>, String> {
    let n = ds.keys.len();
    let col = ds.numeric(name);
    if col.len() != n || !col.iter().all(|v| v.is_finite()) {
        return Err(format!("Expected a complete numeric column: {name}"));
    }
    Ok(col)
}
