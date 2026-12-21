//! Specification searches use the same estimators and tests as manual fits.
use super::*;
mod skater;
pub(super) fn supports(m: &str) -> bool {
    matches!(
        m,
        "skater_reg"
            | "ols_endog_regimes"
            | "tsls_endog_regimes"
            | "gm_lag_endog_regimes"
            | "stge_classic"
            | "stge_kb"
            | "stge_pre"
            | "gets_gns"
            | "gets_sdm"
    )
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    p_value: Option<f64>,
    robust: Option<Robust>,
    sig2n_k: Option<bool>,
    w_lags: Option<usize>,
}

struct Search<'a> {
    ds: &'a Dataset,
    w: &'a Weights,
    y: &'a str,
    x: &'a [String],
    order: usize,
    p: f64,
    results: std::collections::BTreeMap<&'static str, Value>,
    steps: Vec<Value>,
}
impl Search<'_> {
    fn estimate(&mut self, model: &'static str) -> Result<&Value, String> {
        if !self.results.contains_key(model) {
            let (name, opts) = match model {
                "OLS" => ("ols", json!({"spat_diag":true})),
                "SLX" => ("slx", json!({})),
                "LAG" => (
                    "gm_lag",
                    json!({"w_lags":self.order,"spat_diag":true,"hard_bound":true}),
                ),
                "SDM" => (
                    "gm_sdm",
                    json!({"w_lags":self.order,"spat_diag":true,"hard_bound":true}),
                ),
                "ERROR" => ("gm_error_het", json!({})),
                "SLX-ERR" => ("gm_error_het", json!({"slx_lags":1})),
                "SARSAR" => ("gm_combo_het", json!({"w_lags":self.order})),
                "GNS" => ("gm_combo_het", json!({"w_lags":self.order,"slx_lags":1})),
                _ => return Err("Unknown candidate".into()),
            };
            let v = fit_with_options(self.ds, Some(self.w), name, self.y, self.x, &opts)
                .map_err(|e| format!("{model}: {e}"))?;
            self.steps.push(json!({"model":model,"sse":v["sse"],"parameters":v["names"],"p":v["p"],"warnings":v["warnings"],"diagnostics":v["diagnostics"]}));
            self.results.insert(model, v);
        }
        Ok(&self.results[model])
    }
    fn prob(&mut self, model: &'static str, test: &str) -> Result<f64, String> {
        let v = self.estimate(model)?["diagnostics"]
            .as_array()
            .and_then(|a| a.iter().find(|v| v["id"] == test))
            .and_then(|v| v["p"].as_f64())
            .ok_or_else(|| format!("{model} diagnostic unavailable: {test}"))?;
        Ok(v)
    }
    fn forward(&mut self, method: &str) -> Result<&'static str, String> {
        let p = self.p;
        if method == "stge_kb" {
            if self.prob("OLS", "lmspdurbin")? > p {
                return Ok("OLS");
            }
            return Ok(
                match (
                    self.prob("OLS", "rlmwx")? < p,
                    self.prob("OLS", "rlmdurlag")? < p,
                ) {
                    (true, true) => "SDM",
                    (true, false) => "SLX",
                    (false, true) => "LAG",
                    _ => "OLS",
                },
            );
        }
        let wx =
            method == "stge_pre" && self.prob("OLS", "lmwx")? < p && self.prob("OLS", "rlmwx")? < p;
        let [base, lag, err, combo] = if wx {
            ["SLX", "SDM", "SLX-ERR", "GNS"]
        } else {
            ["OLS", "LAG", "ERROR", "SARSAR"]
        };
        let decision = match (self.prob(base, "lmlag")? < p, self.prob(base, "lmerr")? < p) {
            (false, false) => base,
            (true, false) => lag,
            (false, true) => err,
            (true, true) => {
                let a = self.prob(base, "rlmlag")?;
                let b = self.prob(base, "rlmerr")?;
                if a < p && b < p && self.prob(lag, "ak")? <= p {
                    combo
                } else if a <= b {
                    lag
                } else {
                    err
                }
            }
        };
        Ok(decision)
    }
    fn backward(&mut self, gns: bool) -> Result<&'static str, String> {
        let p = self.p;
        let start = self.x.len() + 1;
        let mut model = if gns { "GNS" } else { "SDM" };
        loop {
            let probs: Vec<f64> = serde_json::from_value(self.estimate(model)?["p"].clone())
                .map_err(|e| e.to_string())?;
            let stats = &probs[start..];
            let last = stats.len() - 1;
            let worst = (0..stats.len())
                .reduce(|a, b| if stats[b] > stats[a] { b } else { a })
                .unwrap();
            if stats[worst] < p {
                if model == "SDM" {
                    if self.prob("SDM", "cfh")? >= p {
                        return Ok("ERROR");
                    }
                    if !gns && self.prob("SDM", "ak")? < p {
                        return Ok("GNS");
                    }
                }
                return Ok(model);
            }
            if stats.iter().all(|v| *v >= p) {
                return Ok(if !gns && self.prob("OLS", "lmerr")? < p {
                    "ERROR"
                } else {
                    "OLS"
                });
            }
            if model == "GNS" {
                model = if worst == last {
                    "SDM"
                } else if worst == last - 1 {
                    "SLX-ERR"
                } else {
                    "SARSAR"
                };
                continue;
            }
            return Ok(match model {
                "SDM" if worst == last => {
                    if !gns && self.prob("SLX", "lmerr")? < p {
                        "SLX-ERR"
                    } else {
                        "SLX"
                    }
                }
                "SDM" => {
                    if !gns && self.prob("LAG", "ak")? < p {
                        "SARSAR"
                    } else {
                        "LAG"
                    }
                }
                "SLX-ERR" if worst == last => "SLX",
                "SARSAR" if worst == last => "LAG",
                _ => "ERROR",
            });
        }
    }
}

pub(super) fn fit(
    ds: &Dataset,
    w: &Weights,
    model: &str,
    y: &str,
    x: &[String],
    options: Value,
) -> Result<Value, String> {
    if model == "skater_reg" || model.ends_with("_endog_regimes") {
        return skater::run(ds, w, model, y, x, options);
    }
    let opts: Options = serde_json::from_value(options).map_err(|e| e.to_string())?;
    if opts.robust == Some(Robust::Ogmm) {
        return Err("Search does not use optimal GMM".into());
    }
    let p = opts.p_value.unwrap_or(0.01);
    let order = opts.w_lags.unwrap_or(2);
    if !(p > 0. && p < 1.) || !(1..=8).contains(&order) {
        return Err("Choose p between zero and one and 1–8 instrument lags".into());
    }
    let mut search = Search {
        ds,
        w,
        y,
        x,
        p,
        order,
        results: Default::default(),
        steps: vec![],
    };
    let selected = if model.starts_with("gets_") {
        search.backward(model == "gets_gns")?
    } else {
        search.forward(model)?
    };
    let mut out = search.estimate(selected)?.clone();
    // spsearch accepts these arguments but does not forward them to
    // candidate fits in 6bcc75a. Preserve its specification path.
    if opts.robust.is_some() || opts.sig2n_k.is_some() {
        if opts.robust == Some(Robust::Hac) {
            return Err("Search supports White or classical inference".into());
        }
        if matches!(selected, "OLS" | "SLX" | "LAG" | "SDM") {
            let linear = matches!(selected, "OLS" | "SLX");
            let name = out["model"].as_str().ok_or("Missing selected model")?;
            let mut settings = json!({"sig2n_k":opts.sig2n_k.unwrap_or(true)});
            if !linear {
                settings["w_lags"] = json!(order);
            }
            if let Some(robust) = opts.robust {
                settings["robust"] = json!(robust);
            }
            let refit = fit_with_options(ds, Some(w), name, y, x, &settings)?;
            out["selected_inference"] = json!({"options":settings,"beta":refit["beta"],"vm":refit["vm"],"se":refit["se"],"p":refit["p"]});
        }
        if out["warnings"].is_null() {
            out["warnings"] = json!([]);
        }
        out["warnings"].as_array_mut().ok_or("Invalid search warnings")?.push(json!("Search follows spreg candidate defaults. Requested covariance is reported separately for OLS, SLX and IV selections. Error GMM uses its own covariance."));
    }
    out["search"] = json!({"method":model,"selected":selected,"estimator":out["model"],"p_value":p,"steps":search.steps});
    out["model"] = json!(model);
    Ok(out)
}
