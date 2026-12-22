//! Spatial error GMM with optional endogenous regressors and observed Wy.
use super::*;
use extensions::{pseudo_r2, reduced, Design};
use moments::Moments;
pub(super) mod joint;
pub(super) use joint::Regimes;

#[derive(Deserialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "snake_case")]
enum A1 {
    Het,
    Hom,
    HomSc,
}
use serde::Deserialize;
pub(super) mod moments;
pub(super) mod optimize;

#[derive(Clone, Copy, PartialEq)]
enum Family {
    Error,
    Endog,
    Combo,
}
#[derive(Clone, Copy, PartialEq)]
enum Variant {
    Classic,
    Hom,
    Het,
}

fn parse(name: &str) -> Option<(Family, Variant)> {
    let (base, variant) = if let Some(v) = name.strip_suffix("_het") {
        (v, Variant::Het)
    } else if let Some(v) = name.strip_suffix("_hom") {
        (v, Variant::Hom)
    } else {
        (name, Variant::Classic)
    };
    let family = match base {
        "gm_error" => Family::Error,
        "gm_endog_error" => Family::Endog,
        "gm_combo" => Family::Combo,
        _ => return None,
    };
    Some((family, variant))
}

pub(super) fn supports(model: &str) -> bool {
    parse(model).is_some()
}

#[derive(Clone, Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Options {
    slx_lags: Option<usize>,
    slx_vars: Option<Vec<bool>>,
    yend: Vec<String>,
    q: Vec<String>,
    w_lags: Option<usize>,
    lag_q: Option<bool>,
    max_iter: Option<usize>,
    return_last: Option<bool>,
    epsilon: Option<f64>,
    #[serde(rename = "A1")]
    a1: Option<A1>,
    hard_bound: Option<bool>,
    strict_rho: Option<bool>,
    step1c: bool,
    inv_method: Option<String>,
}

struct Fit {
    filtered: Matrix,
    inverse: Matrix,
    influence: Matrix,
    beta: Vec<f64>,
    residuals: Vec<f64>,
    clipped: bool,
}

fn filter(w: &Weights, l: f64, v: &[f64]) -> Vec<f64> {
    minus(v, l, &w.lag_vector(v))
}

impl Fit {
    fn solve(data: &Design, w: &Weights, l: f64, het: bool) -> Result<Self, String> {
        let filtered: Matrix = data.z.iter().map(|v| filter(w, l, v)).collect();
        // The spatial filter changes even the exogenous columns. Re-project
        // every nonconstant column onto the ORIGINAL H, not filtered H.
        let iv = !data.first.is_empty();
        let mut projected = Vec::new();
        let projected = if !iv {
            &filtered
        } else if l == 0. && !data.projected.is_empty() {
            &data.projected
        } else {
            projected.push(filtered[0].clone());
            for v in &filtered[1..] {
                let fit = qr(&data.first, v, Details::FitOnly)?;
                projected.push(linear(&data.first, &fit.beta));
            }
            &projected
        };
        let response = filter(w, l, &data.outcome);
        // Nonstandardized W can turn the filtered intercept into a varying column.
        let (mut beta, inverse) =
            if projected[0][0] != 0. && projected[0].iter().all(|v| *v == projected[0][0]) {
                let (qr, beta, _) = coefficients(projected, &response)?;
                let inv = inference::inverse_gram(&qr, beta.len(), projected[0][0]);
                (beta, inv)
            } else {
                let fit = advanced::least_squares(projected, &response)?;
                (fit.beta, fit.inverse)
            };
        let influence = inference::influence_columns(projected, &inverse);
        // BaseGM_Endog_Error_Het clips the last coefficient even for an
        // ordinary endogenous regressor. Report the adjustment to the user.
        let last = beta.last_mut().unwrap();
        let clipped = het && iv && last.abs() > 0.9;
        if clipped {
            *last = last.clamp(-0.9, 0.9);
        }
        let residuals = minus(&data.outcome, 1., &linear(&data.z, &beta));
        Ok(Self {
            filtered,
            inverse,
            influence,
            beta,
            residuals,
            clipped,
        })
    }

    fn covariance(&self, e: &[f64]) -> Matrix {
        let sigma = dot(e, e) / e.len() as f64;
        self.inverse
            .iter()
            .map(|r| r.iter().map(|x| x * sigma).collect())
            .collect()
    }
}

fn lambda(v: f64) -> Result<f64, String> {
    if !v.is_finite() || v.abs() >= 0.99 {
        Err("GMM requires |lambda| < 0.99".into())
    } else {
        Ok(v)
    }
}

// Construct WX, Wy and excluded instruments before subsetting. Projection
// must wait until after the design is split or interacted with indicators.
pub(super) fn split_design(
    ds: &Dataset,
    w: &Weights,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Design, String> {
    let (family, _) = parse(model).ok_or("Unknown GMM estimator")?;
    let opts = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    design(ds, w, family, y, x, opts, true)
}

fn design(
    ds: &Dataset,
    w: &Weights,
    family: Family,
    y: &str,
    x: &[String],
    opts: Options,
    unprojected: bool,
) -> Result<Design, String> {
    if family == Family::Error {
        if !opts.yend.is_empty()
            || !opts.q.is_empty()
            || opts.w_lags.is_some()
            || opts.lag_q.is_some()
        {
            return Err("GM_Error does not accept instruments".into());
        }
        let (d, names) = if let Some(order) = opts.slx_lags {
            extensions::slx_design(
                ds,
                w,
                y,
                x,
                &SlxOptions {
                    slx_lags: order,
                    slx_vars: opts.slx_vars,
                },
            )?
        } else {
            if opts.slx_vars.is_some() {
                return Err("Specify an SLX order".into());
            }
            (
                request::prepare(
                    ds,
                    &Request {
                        model: Model::Ols,
                        weights: Some(w),
                        y,
                        x,
                    },
                )?,
                std::iter::once("CONSTANT".into())
                    .chain(x.iter().cloned())
                    .collect(),
            )
        };
        Ok(Design {
            outcome: d.outcome,
            z: d.design,
            first: vec![],
            projected: vec![],
            names,
            instruments: vec![],
            links: d.links,
            diagnostics: vec![],
            warnings: vec![],
        })
    } else {
        let method = if family == Family::Combo {
            IvMethod::GmLag
        } else {
            IvMethod::Tsls
        };
        // Project only after interacting the instruments with regime indicators.
        let prepare = if unprojected {
            extensions::unprojected
        } else {
            extensions::design
        };
        prepare(
            ds,
            Some(w),
            method,
            y,
            x,
            &IvOptions {
                slx_lags: opts.slx_lags,
                slx_vars: opts.slx_vars,
                yend: opts.yend,
                q: opts.q,
                w_lags: opts.w_lags,
                lag_q: opts.lag_q,
                ..Default::default()
            },
        )
    }
}

pub(super) fn run(
    ds: &Dataset,
    w: &Weights,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    estimate(ds, w, model, y, x, options, Sample::Single)
}

// Regional fits either construct instruments on the local graph or
// take rows of the full graph's design. A joint fit never subsets rows.
pub(super) enum Sample<'a> {
    Single,
    Joint(Regimes<'a>),
    Local,
    Subset(&'a Design, &'a [usize]),
}

pub(super) fn estimate(
    ds: &Dataset,
    w: &Weights,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
    sample: Sample<'_>,
) -> Result<Value, String> {
    let local = matches!(sample, Sample::Local);
    let regional = !matches!(sample, Sample::Single);
    let (regimes, split) = match sample {
        Sample::Joint(spec) => (Some(spec), None),
        Sample::Subset(design, rows) => (None, Some((design, rows))),
        _ => (None, None),
    };
    let (family, variant) = parse(model).ok_or("Unknown GMM estimator")?;
    if !options.is_null() && !options.is_object() {
        return Err("Regression options must be an object".into());
    }
    let opts: Options = serde_json::from_value(if options.is_null() {
        json!({})
    } else {
        options.clone()
    })
    .map_err(|e| e.to_string())?;
    let classic = variant == Variant::Classic;
    let het = variant == Variant::Het;
    let combo = family == Family::Combo;
    if !combo && opts.strict_rho.is_some() {
        return Err("strict_rho requires a Combo model".into());
    }
    if opts.epsilon.is_some() && opts.max_iter.unwrap_or(1) <= 1 {
        return Err("Convergence tolerance requires more than one GMM update".into());
    }
    if classic && (opts.max_iter.is_some() || opts.epsilon.is_some() || opts.return_last.is_some())
    {
        return Err("Iteration settings require Hom or Het".into());
    }
    let limit = opts.max_iter.unwrap_or(1);
    let eps = opts.epsilon.unwrap_or(1e-5);
    if !(1..=100).contains(&limit) || !(eps > 0. && eps < 1.) {
        return Err("Choose 1–100 GMM iterations and epsilon between 0 and 1".into());
    }
    if opts.a1.is_some() && variant != Variant::Hom {
        return Err("A1 is available for homoskedastic GMM only".into());
    }
    if opts.step1c && !het
        || opts.inv_method.is_some() && (!het || family == Family::Error)
        || !matches!(
            opts.inv_method.as_deref(),
            None | Some("power_exp" | "true_inv")
        )
    {
        return Err(
            "Step 1c needs Het. Select power_exp or true_inv only for Het IV models".into(),
        );
    }
    // The Combo optimizer may touch its closed bound before returning
    // to the interior. An explicit hard_bound still checks each Hom step.
    let soft_combo = combo
        && opts.hard_bound.is_none()
        && ((het && regimes.is_none()) || (variant == Variant::Hom && !regional));
    let check_lambda = |v: f64| {
        if (opts.hard_bound == Some(false) || soft_combo) && v.abs() == 0.99 {
            Ok(v)
        } else {
            lambda(v)
        }
    };
    let a1 = opts.a1.unwrap_or(if het || regimes.is_some() {
        A1::Het
    } else {
        A1::HomSc
    });
    // Higher powers amplify cancellation in finite differences. For
    // local higher-order IVs choose the square-root epsilon step for a forward
    // difference on the bounded lambda scale. Keep existing WX behavior.
    let horner_step = if local && het && combo && opts.w_lags.unwrap_or(1) > 1 {
        Some(f64::EPSILON.sqrt())
    } else if het && combo && split.is_none() && opts.slx_lags.unwrap_or(0) > 1 {
        Some(1e-8)
    } else {
        None
    };
    let endog = opts.yend.len();
    let mut data = if let Some((design, rows)) = split {
        request::validate(ds, w, false)?;
        let raw = design.subset(rows, w.neighbors.iter().map(Vec::len).sum());
        if family == Family::Error {
            advanced::check_size(rows.len(), raw.z.len())?;
            raw
        } else {
            let method = if combo {
                IvMethod::GmLag
            } else {
                IvMethod::Tsls
            };
            extensions::project(
                raw,
                method,
                &IvOptions {
                    yend: opts.yend,
                    ..Default::default()
                },
            )?
        }
    } else {
        design(ds, w, family, y, x, opts.clone(), regimes.is_some())?
    };
    if data.names.iter().any(|v| v == "lambda") {
        return Err("Ambiguous lambda coefficient name".into());
    }

    let iv = family != Family::Error;
    let n = data.outcome.len();
    let joint = regimes
        .map(|spec| joint::Layout::new(spec, &mut data, endog, combo))
        .transpose()?;
    let solve = |data: &Design, l: f64, uncertainty: bool| match &joint {
        Some(layout) => layout.solve(data, w, l, uncertainty),
        None => Fit::solve(data, w, l, het),
    };
    let mut fit = solve(&data, 0., false)?;
    data.projected.clear();
    let mut classic_variance = None;
    let mut clipped = fit.clipped;
    let mut iterations = 0;
    let mut capped = false;
    let return_last = opts.return_last.unwrap_or(true);
    let mut boundary_step = None;
    let (l, vm, e) = if classic {
        let l = check_lambda(moments::classic(w, &fit.residuals)?)?;
        fit = solve(&data, l, false)?;
        let e = filter(w, l, &fit.residuals);
        // In regimes the transformed equation residual differs from
        // filtering the structural error across regime boundaries.
        let vm = if joint.is_some() {
            let u = minus(
                &filter(w, l, &data.outcome),
                1.,
                &linear(&fit.filtered, &fit.beta),
            );
            classic_variance = Some(dot(&u, &u) / n as f64);
            fit.covariance(&u)
        } else {
            fit.covariance(&e)
        };
        (l, vm, e)
    } else {
        let a = Moments::new(w, het, a1)?;
        let mut l = Moments::estimate(a.equations(w, &fit.residuals), None, horner_step)?;
        if !het {
            check_lambda(l)?;
        }
        let lambda1 = l;
        if opts.step1c {
            let initial = a.weight(
                &filter(w, l, &fit.residuals),
                &fit,
                iv,
                Some((w, l, opts.inv_method.as_deref() == Some("true_inv"))),
            )?;
            l = Moments::estimate(a.equations(w, &fit.residuals), Some(&initial), horner_step)?;
        }
        // The regimes Hom and IV-Het loops in spreg keep lambda1
        // in the regression step while updating the moment weights.
        let fixed = joint.is_some() && (!het || iv);
        loop {
            if !fixed || iterations == 0 {
                fit = solve(&data, if fixed { lambda1 } else { l }, false)?;
            }
            clipped |= fit.clipped;
            let eq = a.equations(w, &fit.residuals);
            let weight = a.weight(&filter(w, l, &fit.residuals), &fit, iv, None)?;
            let next = Moments::estimate(eq, Some(&weight), horner_step)?;
            iterations += 1;
            let change = (next - l).abs();
            l = next;
            if !het {
                check_lambda(l)?;
                if l.abs() == 0.99 {
                    boundary_step.get_or_insert(iterations);
                }
            }
            capped = iterations >= limit && limit > 1 && change > eps;
            if capped && return_last {
                data.warnings.push(
                    "Iteration limit reached before convergence. Reporting the last GMM update."
                        .into(),
                );
            } else if capped {
                return Err("Iterated GMM did not converge within max_iter".into());
            }
            if limit == 1 || change <= eps || capped {
                check_lambda(l)?;
                // Point estimates use the preceding filter. spreg evaluates
                // uncertainty and filtered errors at the updated lambda.
                let final_fit = solve(&data, l, true)?;
                let e = filter(w, l, &fit.residuals);
                break (l, a.covariance(eq, l, &final_fit, &e, &data)?, e);
            }
        }
    };
    if l.abs() == 0.99 {
        data.warnings.push("Lambda reached the optimizer boundary (±0.99). Interpret the estimate and its uncertainty with caution.".into());
    } else if let Some(step) = boundary_step {
        data.warnings.push(format!(
            "Lambda reached ±0.99 at GMM update {step} before returning to the interior."
        ));
    }
    if clipped {
        data.warnings.push(format!(
            "The Het estimator limited the last coefficient ({}) to ±0.9 during estimation.",
            data.names.last().unwrap()
        ));
    }
    let p = fit.beta.len();
    let predy = linear(&data.z, &fit.beta);
    let pr2 = pseudo_r2(&data.outcome, &predy)?;
    // Follow spreg's zero placeholders for unavailable reduced predictions.
    // Structural residuals are still meaningful and remain in the result.
    // spreg's Combo hard_bound controls lambda. Allow the caller to select
    // that behavior independently of GeoDa's strict reduced-form guard.
    let strict = opts.strict_rho.or(opts.hard_bound) == Some(true);
    let unstable = combo && fit.beta[p - 1].abs() >= 1. && !strict;
    let (fitted, pr2_e) = if unstable {
        data.warnings
            .push("Spatial lag outside bounds. Reduced predictions and impacts unavailable".into());
        (vec![0.; n], None)
    } else if combo {
        let (v, _) = reduced(
            w,
            linear(&data.z[..p - 1], &fit.beta[..p - 1]),
            fit.beta[p - 1],
        )?;
        let r = pseudo_r2(&data.outcome, &v)?;
        (v, Some(r))
    } else {
        (predy.clone(), None)
    };
    let pred_error = if unstable {
        vec![0.; n]
    } else {
        minus(&data.outcome, 1., &fitted)
    };
    let sse = dot(&fit.residuals, &fit.residuals);
    let sigma2 = classic_variance.unwrap_or_else(|| dot(&e, &e) / n as f64);
    data.names.push("lambda".into());
    fit.beta.push(l);
    // Classic GMM has no estimated sampling variance for lambda.
    let se: Vec<_> = vm
        .iter()
        .enumerate()
        .map(|(i, row)| row[i].sqrt())
        .collect();
    let stat: Vec<_> = fit.beta.iter().zip(&se).map(|(b, s)| b / s).collect();
    let prob: Vec<_> = stat.iter().map(|z| chi(z * z, 1)).collect();
    if !sse.is_finite()
        || !sigma2.is_finite()
        || sigma2 <= 0.
        || se.iter().any(|s| *s <= 0.)
        || vm
            .iter()
            .flatten()
            .chain(&fit.beta)
            .chain(&stat)
            .chain(&prob)
            .chain(&pred_error)
            .any(|v| !v.is_finite())
    {
        return Err("Invalid GMM estimates or uncertainty".into());
    }
    let mut result = json!({"model":model,"y":y,"x":x,"names":data.names,"instruments":iv.then_some(data.instruments),"links":data.links,
        "n":n,"df":n-p,"beta":fit.beta,"vm":vm,"se":se,"stat":stat,"p":prob,
        "sigma2":sigma2,"sse":sse,"pr2":pr2,"pr2_e":pr2_e,"predy":predy,"residuals":fit.residuals,
        "fitted":fitted,"pred_error":pred_error,"e_filtered":e,
        "solver":{"method":"Spatial error GMM","iterations":iterations,"fixed_step":limit==1,"clipped":clipped},
        "diagnostics":data.diagnostics,"warnings":data.warnings});
    if !classic && !regional {
        // spreg.utils.iter_msg gives the limit priority on a tie, even
        // when the final change meets epsilon. Report both facts.
        result["solver"]["iter_stop"] = json!(if iterations == limit {
            "Maximum number of iterations reached."
        } else {
            "Convergence threshold (epsilon) reached."
        });
    }
    if limit > 1 {
        result["solver"]["converged"] = json!(!capped);
    }
    if unstable {
        result["solver"]["reduced_available"] = json!(false);
    }
    if let Some(layout) = joint {
        layout.finish(&mut result, &fit.beta, &vm, &data.names)?;
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::study::Spec;
    fn run(model: &str, options: Value, weights: &str) -> Result<Value, String> {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Chicago.geojson"))
            .unwrap();
        Spec::parse(json!({"model":model,"x":["unemprt","lt_high"],"y":"medinc","weights":weights,"options":options}))?.run(&ds,None)
    }

    #[test]
    fn gmm_iteration_limits_and_uncertainty() {
        let base = run("gm_error", json!({}), "queen").unwrap();
        assert_eq!(base["names"][3], "lambda");
        assert_eq!(base["se"].as_array().unwrap().len(), 3);
        let iter = run("gm_error_hom", json!({"max_iter":50}), "queen").unwrap();
        assert!(iter["solver"]["iterations"].as_u64().unwrap() > 1);
        assert!(iter["se"][3].as_f64().unwrap() > 0.);
        assert!(run(
            "gm_error_hom",
            json!({"max_iter":2,"epsilon":1e-15,"return_last":false}),
            "queen"
        )
        .unwrap_err()
        .contains("did not converge"));
        assert!(lambda(0.99).is_err());
        assert!(lambda(-0.99).is_err());
        assert!(optimize::solve(vec![[0.; 4]; 2]).is_err());
    }

    #[test]
    fn reject_incompatible_requests() {
        for (kind, options) in [
            ("gm_error", json!([])),
            ("gm_error", json!({"q":["noveh"]})),
            ("gm_error", json!({"max_iter":2})),
            ("gm_error_het", json!({"epsilon":0})),
            ("gm_combo", json!({"robust":"white"})),
            ("gm_combo_hom", json!({"max_iter":0})),
            ("gm_combo_het", json!({"w_lags":9})),
            ("gm_endog_error", json!({})),
            (
                "gm_endog_error_het",
                json!({"yend":["noveh"],"q":["noveh"]}),
            ),
            (
                "gm_lag",
                json!({"robust":"white","kernel":{"x":"noveh","y":"med_rent","bandwidth":1}}),
            ),
            (
                "gm_lag",
                json!({"robust":"hac","kernel":{"x":"noveh","y":"med_rent","bandwidth":0}}),
            ),
            (
                "gm_lag",
                json!({"robust":"hac","spat_diag":true,"kernel":{"x":"noveh","y":"med_rent","bandwidth":-1}}),
            ),
        ] {
            assert!(run(kind, options, "queen").is_err(), "{kind}");
        }
        assert!(run("gm_combo", json!({}), "none").is_err());
        assert!(run(
            "tsls",
            json!({"spat_diag":true,"yend":["noveh"],"q":["med_rent"]}),
            "none"
        )
        .is_err());
        assert!(Spec::parse(json!({"model":"gm_combo","w_lags":2})).is_err());
    }

    #[test]
    fn combo_intermediate_boundary_and_strict_mode() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Guerry.geojson"))
            .unwrap();
        let mut request = json!({"model":"gm_combo_hom","y":"Crm_prs","x":["Litercy","Wealth"],"weights":"queen","options":{"max_iter":50}});
        let out = Spec::parse(request.clone())
            .unwrap()
            .run(&ds, None)
            .unwrap();
        assert_eq!(out["solver"]["converged"], false);
        assert_eq!(out["solver"]["iterations"], 50);
        assert!(out["warnings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v.as_str().unwrap().contains("update 5")));
        request["options"]["hard_bound"] = json!(true);
        assert!(Spec::parse(request)
            .unwrap()
            .run(&ds, None)
            .unwrap_err()
            .contains("|lambda|"));
    }

    #[test]
    fn report_weak_instruments_and_het_clipping() {
        let iv = json!({"yend":["noveh"],"q":["med_rent"]});
        let result = run("tsls", iv.clone(), "none").unwrap();
        assert!(result["warnings"][0].as_str().unwrap().contains("weak"));
        let het = run("gm_endog_error_het", iv, "queen").unwrap();
        assert_eq!(het["solver"]["clipped"], true);
        assert_eq!(het["beta"][3], -0.9);
    }
}
