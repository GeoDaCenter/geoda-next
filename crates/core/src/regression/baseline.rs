//! The same contract is executed by cargo test and the test-only Wasm module.
use crate::{
    dataset::Dataset,
    study::Spec,
    weights::{Contiguity, Weights},
};
use serde_json::{json, Value};

macro_rules! fixture {
    ($file:literal) => {
        include_bytes!(concat!("../../../../tests/reference/", $file)) as &[u8]
    };
}

pub fn run() -> u32 {
    let chicago = &include_bytes!("../../../../assets/demo/Chicago.geojson")[..];
    let guerry = &include_bytes!("../../../../assets/demo/Guerry.geojson")[..];
    let cases = [
        (
            chicago,
            77,
            394,
            fixture!("chicago-queen-legacy.json"),
            fixture!("chicago-legacy.json"),
            fixture!("chicago-spreg-1.9.1.json"),
        ),
        (
            chicago,
            77,
            394,
            fixture!("chicago-queen-legacy.json"),
            fixture!("chicago-rent-legacy.json"),
            fixture!("chicago-rent-spreg-1.9.1.json"),
        ),
        (
            guerry,
            85,
            420,
            fixture!("guerry-queen-legacy.json"),
            fixture!("guerry-regression-legacy.json"),
            fixture!("guerry-regression-spreg-1.9.1.json"),
        ),
    ];
    let tolerances: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();
    let default_atol = tolerances["atol"].as_f64().unwrap();
    let rtol = tolerances["rtol"].as_f64().unwrap();
    let near = |a: &Value, b: &Value, atol: f64| {
        let a = a.as_f64().unwrap();
        let b = b.as_f64().unwrap();
        assert!(
            a.is_finite() && b.is_finite() && (a - b).abs() <= atol + rtol * b.abs(),
            "{a} vs {b}"
        );
    };
    let mut checks = 0;
    for (sample, n, links, adj_bytes, legacy_bytes, spreg_bytes) in cases {
        let ds = Dataset::from_geojson(sample).unwrap();
        let w = Weights::build(&ds, Contiguity::Queen).unwrap();
        let adj: Value = serde_json::from_slice(adj_bytes).unwrap();
        assert_eq!(json!(w.neighbors()), adj["neighbors"]);
        let legacy: Value = serde_json::from_slice(legacy_bytes).unwrap();
        assert_eq!(adj["sha256"], legacy["sha256"]);
        assert_eq!(adj["revision"], legacy["revision"]);
        let spreg: Value = serde_json::from_slice(spreg_bytes).unwrap();
        assert_eq!(spreg["provenance"]["sample_sha256"], legacy["sha256"]);
        assert_eq!(spreg["provenance"]["spreg"], "1.9.1");
        assert_eq!(legacy["edges"][0].as_f64(), Some(links as f64));
        let spec = &spreg["spec"];
        if legacy.get("spec").is_some() {
            assert_eq!(spec, &legacy["spec"]);
        }
        let y = spec["y"].as_str().unwrap();
        let x = &spec["x"];
        let observed = ds.numeric(y);
        assert_eq!(observed.len(), n);
        for model in ["ols", "lag", "error"] {
            let out = Spec::parse(json!({"model":model,"y":y,"x":x,"weights":"active"}))
                .unwrap()
                .run(&ds, Some(&w))
                .unwrap();
            assert_eq!(out["model"], model);
            assert_eq!(out["x"], *x);
            assert_eq!(out["y"], y);
            assert_eq!(out["solver"]["approximate"], false);
            let mut names = vec![json!("CONSTANT")];
            names.extend(x.as_array().unwrap().iter().cloned());
            match model {
                "lag" => names.push(json!(format!("W_{y}"))),
                "error" => names.push(json!("lambda")),
                _ => {}
            }
            assert_eq!(out["names"], json!(names));
            let expected = &spreg["models"][model];
            for key in ["beta", "se", "stat", "p"] {
                assert_eq!(expected[key].as_array().unwrap().len(), names.len());
                assert_eq!(out[key].as_array().unwrap().len(), names.len());
            }
            assert_eq!(out["df"], n - 3 - usize::from(model == "lag"));
            checks += 1;
            let classic_atol = |field: &str| {
                tolerances["classic_atol"]
                    .get(format!("{y}.{model}.{field}"))
                    .map(|t| t.as_f64().unwrap())
                    .unwrap_or(default_atol)
            };
            assert_eq!(out["n"], n);
            assert_eq!(out["links"], links);
            for i in 0..names.len() {
                let row = legacy[format!("{model}.coef{i}")].as_array().unwrap();
                assert_eq!(row.len(), 4);
                for (j, key) in ["beta", "se", "stat", "p"].iter().enumerate() {
                    near(&out[*key][i], &expected[*key][i], default_atol);
                    near(&out[*key][i], &row[j], classic_atol(&format!("{key}[{i}]")));
                }
            }
            near(&out["sse"], &expected["sse"], default_atol);
            for (field, i) in [
                ("r2", 0),
                ("loglik", 1),
                ("sigma2", 2),
                ("aic", 3),
                ("bic", 4),
            ] {
                near(&out[field], &expected[field], default_atol);
                near(
                    &out[field],
                    &legacy[format!("{model}.summary")][i],
                    default_atol,
                );
            }
            let diagnostics = out["diagnostics"].as_array().unwrap();
            let ids: &[&str] = if model == "ols" {
                &[
                    "jb", "bp", "kb", "white", "moran", "lmlag", "rlmlag", "lmerr", "rlmerr",
                    "sarma",
                ]
            } else {
                &["lr", "bp"]
            };
            assert_eq!(diagnostics.len(), ids.len() + usize::from(model == "ols"));
            for id in ids {
                let d = diagnostics.iter().find(|d| d["id"] == *id).unwrap();
                let expected = &legacy[format!("{model}.{id}")];
                near(&d["stat"], &expected[1], default_atol);
                near(&d["p"], &expected[2], classic_atol(&format!("{id}.p")));
                // Independent SciPy normal tail at GeoDa's rent Moran z value.
                if *id == "moran" && y == "med_rent" {
                    assert!((d["p"].as_f64().unwrap() - 8.306608118176008e-5).abs() < 1e-12);
                }
                if *id == "moran" {
                    near(&d["value"], &expected[0], default_atol);
                } else {
                    near(&d["df"], &expected[0], default_atol);
                }
            }
            if model == "ols" {
                for (field, i) in [("condition", 0), ("adjusted_r2", 3), ("sse", 4)] {
                    near(&out[field], &legacy["ols.other"][i], default_atol);
                }
                let f = diagnostics.iter().find(|d| d["id"] == "f").unwrap();
                near(&f["stat"], &legacy["ols.other"][1], default_atol);
                near(&f["p"], &legacy["ols.other"][2], default_atol);
            }
            assert_eq!(out["pred_error"].as_array().unwrap().len(), n);
            for (i, v) in observed.iter().enumerate() {
                let sum =
                    out["fitted"][i].as_f64().unwrap() + out["pred_error"][i].as_f64().unwrap();
                assert!((sum - v).abs() < default_atol);
            }
            for field in ["fitted", "residuals", "pred_error"] {
                let values = out[field].as_array().unwrap();
                assert_eq!(values.len(), n);
                let mut references = vec![("spreg", &expected[field])];
                if field != "pred_error" {
                    references.push(("GeoDa", &legacy[format!("{model}.{field}")]));
                }
                for (source, reference) in references {
                    let row = reference.as_array().unwrap();
                    assert_eq!(row.len(), n);
                    for (i, (a, b)) in values.iter().zip(row).enumerate() {
                        let diff = a.as_f64().unwrap() - b.as_f64().unwrap();
                        assert!(
                            diff.abs() <= tolerances["observation_atol"][model].as_f64().unwrap(),
                            "{source}/{y}/{model}/{field}[{i}]: {diff}"
                        );
                    }
                }
            }
        }
    }
    checks
}

#[test]
fn frozen_three_way() {
    assert_eq!(run(), 9);
}

/// Two local maxima make a single bounded search unreliable. Use the higher
/// independent profile maximum even when the classic engines stop at the other.
pub fn check_multimodal() {
    let ds = Dataset::from_geojson(fixture!("multimodal-error.geojson")).unwrap();
    let w = Weights::build(&ds, Contiguity::Rook).unwrap();
    let x: Vec<_> = (1..=16).map(|i| format!("x{i}")).collect();
    let result = Spec::parse(json!({"model":"error", "y":"y", "x":x, "weights":"active"}))
        .unwrap()
        .run(&ds, Some(&w))
        .unwrap();
    assert_eq!(result["n"], 31);
    assert_eq!(result["links"], 100);
    assert_eq!(result["names"][17], "lambda");
    let lambda = result["beta"][17].as_f64().unwrap();
    let loglik = result["loglik"].as_f64().unwrap();
    assert!((lambda - 0.7310462962689215).abs() < 1e-7);
    assert!((loglik + 32.62852237100156).abs() < 1e-9);
    assert!(loglik > -32.67042752949076 + 0.04);
}

#[test]
fn spatial_error_selects_higher_maximum() {
    check_multimodal();
}

fn compare_numbers(label: &str, actual: &Value, expected: &Value, atol: f64, rtol: f64) -> usize {
    if expected.is_null() {
        assert!(actual.is_null(), "{label}: unexpected inference");
        return 0;
    }
    if let Some(items) = expected.as_array() {
        let observed = actual.as_array().unwrap();
        assert_eq!(observed.len(), items.len(), "{label}");
        assert!(!items.is_empty());
        return observed
            .iter()
            .zip(items)
            .enumerate()
            .map(|(i, (a, b))| compare_numbers(&format!("{label}[{i}]"), a, b, atol, rtol))
            .sum();
    }
    let a = actual.as_f64().unwrap();
    let b = expected.as_f64().unwrap();
    assert!(
        a.is_finite() && b.is_finite() && (a - b).abs() <= atol + rtol * b.abs(),
        "{label}: {a} vs {b}"
    );
    1
}

/// Execute the same study commands as the native and browser model dialogs.
pub fn spatial_estimators() -> u32 {
    compare_models(fixture!("spreg-spatial-estimators.json"), 4669)
}

pub fn gmm() -> u32 {
    compare_models(fixture!("spreg-gmm.json"), 10892)
}

fn compare_models(bytes: &[u8], expected_count: usize) -> u32 {
    let reference: Value = serde_json::from_slice(bytes).unwrap();
    let limits: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();

    assert_eq!(reference["spreg"]["dirty"], false);
    let mut checks = 0;
    let mut values = 0;
    for (sample, raw, adj_bytes) in [
        (
            "Chicago",
            &include_bytes!("../../../../assets/demo/Chicago.geojson")[..],
            fixture!("chicago-queen-legacy.json"),
        ),
        (
            "Guerry",
            &include_bytes!("../../../../assets/demo/Guerry.geojson")[..],
            fixture!("guerry-queen-legacy.json"),
        ),
    ] {
        let ds = Dataset::from_geojson(raw).unwrap();
        let adj: Value = serde_json::from_slice(adj_bytes).unwrap();
        let cases = &reference["samples"][sample];
        assert_eq!(cases["sha256"], adj["sha256"]);
        for (name, case) in cases["cases"].as_object().unwrap() {
            let spec = &case["spec"];
            let result = Spec::parse(spec.clone()).unwrap().run(&ds, None).unwrap();
            for field in ["model", "x", "y"] {
                assert_eq!(result[field], spec[field]);
            }
            for field in ["n", "df", "names", "instruments"] {
                assert_eq!(result[field], case[field], "{name}/{field}");
            }
            let links = if spec["weights"] == "none" {
                0
            } else {
                adj["neighbors"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|r| r.as_array().unwrap().len())
                    .sum::<usize>()
            };
            assert_eq!(result["links"], links);
            if !case["iterations"].is_null() {
                assert_eq!(result["solver"]["iterations"], case["iterations"]);
            }
            let gmm = case["numbers"].get("e_filtered").is_some();
            let tol = &limits[if gmm { "gmm" } else { "phase2" }];
            for (field, expected) in case["numbers"].as_object().unwrap() {
                let tests;
                let actual = if field == "first_stage" {
                    tests = json!(result["diagnostics"]
                        .as_array()
                        .unwrap()
                        .iter()
                        .filter(|d| d["id"]
                            .as_str()
                            .is_some_and(|id| id.starts_with("first_stage_")))
                        .map(|d| [&d["stat"], &d["p"]])
                        .collect::<Vec<_>>());
                    &tests
                } else if field == "ak" {
                    let ak = result["diagnostics"]
                        .as_array()
                        .unwrap()
                        .iter()
                        .find(|r| r["id"] == "ak")
                        .unwrap();
                    tests = json!([ak["stat"], ak["p"]]);
                    &tests
                } else {
                    &result[field]
                };
                values += compare_numbers(
                    &format!("{sample}/{name}/{field}"),
                    actual,
                    expected,
                    tol[if gmm
                        && matches!(
                            field.as_str(),
                            "e_filtered" | "fitted" | "pred_error" | "predy" | "residuals"
                        ) {
                        "row_atol"
                    } else {
                        "atol"
                    }]
                    .as_f64()
                    .unwrap(),
                    tol["rtol"].as_f64().unwrap(),
                );
            }
            for (i, y) in ds.numeric(spec["y"].as_str().unwrap()).iter().enumerate() {
                let reconstruct = |a: &str, b: &str| {
                    result[a][i].as_f64().unwrap() + result[b][i].as_f64().unwrap()
                };
                assert!((y - reconstruct("fitted", "pred_error")).abs() < 1e-8);
                if spec["model"] != "slx" {
                    assert!((y - reconstruct("predy", "residuals")).abs() < 1e-8);
                }
            }
            checks += 1;
        }
    }
    assert_eq!(values, expected_count);
    checks
}

#[test]
fn frozen_spatial_estimators() {
    assert_eq!(spatial_estimators(), 14);
}

#[test]
fn frozen_covariance_and_gmm() {
    assert_eq!(gmm(), 26);
}

/// Reuse the same saved recipes and finite comparisons on native and Wasm.
pub fn regimes_and_panels() -> u32 {
    let reference: Value =
        serde_json::from_slice(fixture!("spreg-regimes-and-panels.json")).unwrap();
    let limits: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();
    let tol = &limits["phase5"];
    let mut count = 0;
    let mut values = 0;
    for (sample, bytes, expected_count) in [
        ("grid", fixture!("phase5-grid.geojson"), 18),
        ("panel", fixture!("phase5-panel.geojson"), 11),
        (
            "guerry",
            &include_bytes!("../../../../assets/demo/Guerry.geojson")[..],
            1,
        ),
        (
            "county",
            &include_bytes!("../../../../assets/demo/CountyPanel.geojson")[..],
            3,
        ),
    ] {
        let ds = Dataset::from_geojson(bytes).unwrap();
        let before = count;
        for (name, case) in reference["cases"].as_object().unwrap() {
            if case["sample"] != sample {
                continue;
            }
            let mut out = Spec::parse(case["spec"].clone())
                .unwrap()
                .run(&ds, None)
                .unwrap();
            let n = ds.keys.len();
            assert_eq!(out["n"], n);
            assert_eq!(out["model"], case["spec"]["model"]);
            let k = out["beta"].as_array().unwrap().len();
            for field in ["names", "se", "stat", "p"] {
                assert_eq!(out[field].as_array().unwrap().len(), k);
            }
            if out["regimes"].is_string() {
                assert_eq!(
                    out["groups"].as_array().unwrap().len(),
                    if sample == "guerry" { 5 } else { 2 }
                );
                assert_eq!(
                    out["vm_names"].as_array().unwrap().len(),
                    out["vm"].as_array().unwrap().len()
                );
                out["chow"] = Value::Array(
                    out["diagnostics"]
                        .as_array()
                        .unwrap()
                        .iter()
                        .map(|v| json!([v["stat"], v["p"]]))
                        .collect(),
                );
            }
            if out["model"] == "probit" {
                out["lr"] = json!([out["diagnostics"][0]["stat"], out["diagnostics"][0]["p"]]);
            }
            if out["model"] == "panel_re" {
                out["theta"] = out["panel"]["theta"].clone();
            }
            for (key, v) in case["expected"].as_object().unwrap() {
                values += compare_numbers(
                    &format!("{name}/{key}"),
                    &out[key],
                    v,
                    tol["atol"].as_f64().unwrap(),
                    tol["rtol"].as_f64().unwrap(),
                );
            }
            for (i, observed) in ds
                .numeric(case["spec"]["y"].as_str().unwrap())
                .iter()
                .enumerate()
            {
                let pred = out["fitted"][i].as_f64().unwrap();
                let error = out["pred_error"][i].as_f64().unwrap();
                assert!((observed - pred - error).abs() < 1e-8);
            }
            count += 1;
        }
        assert_eq!(count - before, expected_count);
    }
    assert_eq!(values, 10030);
    count
}

#[test]
fn frozen_regimes_and_panels() {
    assert_eq!(regimes_and_panels(), 33);
}

#[test]
fn invalid_phase5_inputs() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    for (ds, model, y, options, message) in [
        (
            &panel,
            "panel_error_pool",
            "y",
            json!({"unit":"unit","time":"year"}),
            "weights",
        ),
        (
            &panel,
            "panel_gm_error_pool",
            "y",
            json!({"unit":"unit","time":"year"}),
            "weights",
        ),
        (
            &panel,
            "panel_re",
            "y",
            json!({"unit":"unit","time":"year","max_iter":2}),
            "Maximum updates",
        ),
        (
            &panel,
            "panel_gm_error_re",
            "y",
            json!({"unit":"unit","time":"year"}),
            "weights",
        ),
        (
            &panel,
            "panel_lag_re",
            "y",
            json!({"unit":"unit","time":"year"}),
            "weights",
        ),
        (
            &panel,
            "panel_error_re",
            "y",
            json!({"unit":"unit","time":"year"}),
            "weights",
        ),
        (
            &panel,
            "panel_re",
            "y",
            json!({"unit":"unit","time":"year","full_weights":true}),
            "Full moment weights",
        ),
        (&grid, "probit", "y", json!({}), "both 0 and 1"),
        (&grid, "probit", "binary", json!({"maxiter":1}), "converge"),
        (
            &grid,
            "nslx",
            "ne",
            json!({"coords":["east","east"]}),
            "different planar",
        ),
        (
            &grid,
            "nslx",
            "ne",
            json!({"coords":["east","north"],"neighbors":72}),
            "neighbors",
        ),
        (&grid, "ols", "y", json!({"regimes":"a"}), "regime field"),
        (
            &grid,
            "ols",
            "y",
            json!({"regimes":"missing"}),
            "Unknown regime",
        ),
        (
            &grid,
            "probit",
            "binary",
            json!({"regimes":"g"}),
            "linear model",
        ),
        (
            &panel,
            "panel_re",
            "y",
            json!({"unit":"unit","time":"unit"}),
            "distinct",
        ),
        (
            &panel,
            "panel_fe",
            "y",
            json!({"time":"year","key_time_suffix":true}),
            "row keys",
        ),
        (
            &panel,
            "panel_fe",
            "y",
            json!({"time":"year","unit":"unit","extra":2}),
            "unknown field",
        ),
    ] {
        let error = Spec::parse(
            json!({"model":model,"y":y,"x":["a","b"],"weights":"none","options":options}),
        )
        .unwrap()
        .run(ds, None)
        .unwrap_err();
        assert!(error.contains(message), "{error}");
    }
    let mut raw: Value = serde_json::from_slice(fixture!("phase5-panel.geojson")).unwrap();
    let spec=Spec::parse(json!({"model":"panel_fe","y":"y","x":["a","b"],"weights":"none","options":{"unit":"unit","time":"year"}})).unwrap();
    raw["features"].as_array_mut().unwrap().pop();
    let run = |v: &Value| {
        spec.run(
            &Dataset::from_geojson(&serde_json::to_vec(v).unwrap()).unwrap(),
            None,
        )
        .unwrap_err()
    };
    assert!(run(&raw).contains("balanced panel"));
    raw["features"][0]["properties"] = raw["features"][1]["properties"].clone();
    assert!(run(&raw).contains("Duplicate panel"));
}

/// Repeat the same shuffled three periods six times, exceeding 512 rows.
/// The log likelihood and information scale with repetitions, coefficients do not.
pub fn check_panel_repeats() {
    let limits: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();
    let atol = limits["phase5"]["atol"].as_f64().unwrap();
    let rtol = limits["phase5"]["rtol"].as_f64().unwrap();
    let mut raw: Value = serde_json::from_slice(fixture!("phase5-panel.geojson")).unwrap();
    let original = raw["features"].as_array().unwrap().clone();
    let mut rows = Vec::new();
    for t in 0..6 {
        for mut f in original.clone() {
            let year = f["properties"]["year"].as_i64().unwrap();
            f["properties"]["year"] = json!(year + t * 3);
            rows.push(f);
        }
    }
    raw["features"] = Value::Array(rows);
    let ds = Dataset::from_geojson(&serde_json::to_vec(&raw).unwrap()).unwrap();
    let reference: Value =
        serde_json::from_slice(fixture!("spreg-regimes-and-panels.json")).unwrap();
    for model in ["panel_lag_fe", "panel_error_fe", "panel_error_pool"] {
        let case = &reference["cases"][format!("panel/{model}")];
        let result = Spec::parse(case["spec"].clone())
            .unwrap()
            .run(&ds, None)
            .unwrap();
        assert_eq!(result["n"], 648);
        assert_eq!(result["panel"]["periods"], 18);
        assert_eq!(result["links"], 2160);
        assert_ne!(result["solver"]["approximate"], true);
        let expected = &case["expected"];
        compare_numbers(model, &result["beta"], &expected["beta"], atol, rtol);
        compare_numbers(
            model,
            &json!(result["loglik"].as_f64().unwrap() / 6.),
            &expected["loglik"],
            atol,
            rtol,
        );
        for (i, row) in result["vm"].as_array().unwrap().iter().enumerate() {
            let scaled: Vec<_> = row
                .as_array()
                .unwrap()
                .iter()
                .map(|v| 6. * v.as_f64().unwrap())
                .collect();
            compare_numbers(model, &json!(scaled), &expected["vm"][i], atol, rtol);
        }
    }
}

#[test]
fn repeated_panel_information() {
    check_panel_repeats();
}

#[test]
fn random_effects_restore_unit_order() {
    let mut raw: Value = serde_json::from_slice(fixture!("phase5-panel.geojson")).unwrap();
    raw["features"].as_array_mut().unwrap().reverse();
    let ds = Dataset::from_geojson(&serde_json::to_vec(&raw).unwrap()).unwrap();
    let reference: Value =
        serde_json::from_slice(fixture!("spreg-regimes-and-panels.json")).unwrap();
    for model in [
        "panel_lag_re",
        "panel_error_re",
        "panel_gm_error_re",
        "panel_gm_error_re_full",
    ] {
        let case = &reference["cases"][format!("panel/{model}")];
        let result = Spec::parse(case["spec"].clone())
            .unwrap()
            .run(&ds, None)
            .unwrap();
        let field = if model == "panel_lag_re" {
            "transformed_residuals"
        } else {
            "e_filtered"
        };
        let mut values = result[field].clone();
        values.as_array_mut().unwrap().reverse();
        compare_numbers(model, &values, &case["expected"][field], 1e-7, 1e-6);
        if model.starts_with("panel_gm") {
            assert_eq!(result["vm_names"], json!(["CONSTANT", "a", "b"]));
            assert_eq!(result["solver"]["full_weights"], model.ends_with("_full"));
        }
    }
}

#[test]
fn zero_unit_variance_reduces_to_pooled_error() {
    let mut raw: Value = serde_json::from_slice(fixture!("phase5-panel.geojson")).unwrap();
    let rows = raw["features"].as_array_mut().unwrap();
    // With no between-unit variation, the variance optimum is exactly zero.
    for field in ["a", "b", "y"] {
        let mut means = [0.; 36];
        for row in rows.iter() {
            let p = &row["properties"];
            means[p["unit"].as_u64().unwrap() as usize] += p[field].as_f64().unwrap() / 3.;
        }
        for row in rows.iter_mut() {
            let p = &mut row["properties"];
            let mean = means[p["unit"].as_u64().unwrap() as usize];
            p[field] = json!(p[field].as_f64().unwrap() - mean);
        }
    }
    let ds = Dataset::from_geojson(&serde_json::to_vec(&raw).unwrap()).unwrap();
    let fit = |model| {
        Spec::parse(
            json!({"model":model, "y":"y","x":["a","b"],"weights":"rook",
            "options":{"unit":"unit","time":"year"}}),
        )
        .unwrap()
        .run(&ds, None)
        .unwrap()
    };
    let mut random = fit("panel_error_re");
    let pooled = fit("panel_error_pool");
    assert_eq!(
        random["beta"].as_array_mut().unwrap().pop(),
        Some(json!(0.))
    );
    for key in ["beta", "sigma2", "loglik", "e_filtered"] {
        compare_numbers(key, &random[key], &pooled[key], 1e-7, 1e-6);
    }
}

fn extended_field(out: &Value, key: &str) -> Value {
    let array = |v: &Value| v.as_array().unwrap().clone();
    let imp = &out["impacts"];
    match key.strip_prefix("score_").unwrap_or(key) {
        "effects" => Value::Array(
            array(&imp["rows"])
                .iter()
                .map(|v| json!([v["direct"], v["indirect"], v["total"]]))
                .collect(),
        ),
        "multipliers" => json!([imp["adi"], imp["aii"], imp["ati"], imp["power"]]),
        "chow" => Value::Array(
            array(&out["diagnostics"])
                .iter()
                .filter(|v| v["id"].as_str().unwrap().starts_with("chow_"))
                .map(|v| json!([v["stat"], v["p"]]))
                .collect(),
        ),
        "errors" => Value::Array(
            array(&out["equations"])
                .iter()
                .map(|v| v["residuals"].clone())
                .collect(),
        ),
        "slopes_vm" => out["marginal"]["vm"].clone(),
        "iterations" => out["solver"]["iterations"].clone(),
        "selected" => out["regionalization"]["selected"].clone(),
        "chosen_ssr" => out["regionalization"]["score"].clone(),
        "edges" => Value::Array(
            array(&out["regionalization"]["cuts"])
                .into_iter()
                .map(|v| v["edge"].clone())
                .collect(),
        ),
        "regions" => out["regionalization"]["labels"].clone(),
        "cuts" => Value::Array(
            array(&out["regionalization"]["cuts"])
                .iter()
                .map(|v| v["sse"].clone())
                .collect(),
        ),
        "selection" => json!(
            ["OLS", "LAG", "ERROR", "SARSAR", "SLX", "SDM", "SLX-ERR", "GNS"]
                .iter()
                .position(|s| out["search"]["selected"] == *s)
                .unwrap()
        ),
        other => {
            if let Some(field) = out.get(other) {
                field.clone()
            } else {
                let d = array(&out["diagnostics"])
                    .into_iter()
                    .find(|d| d["id"] == other)
                    .unwrap();
                json!([d["stat"], d["p"]])
            }
        }
    }
}
pub fn extended() -> u32 {
    let reference: Value = serde_json::from_slice(fixture!("spreg-extended.json")).unwrap();
    let limits: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let cases = reference["cases"].as_object().unwrap();
    let mut count = 0;
    for (label, case) in cases {
        let ds = match case["sample"].as_str().unwrap() {
            "grid" => &grid,
            "panel" => &panel,
            _ => panic!("Invalid fixture"),
        };
        let spec = &case["spec"];
        let out = Spec::parse(spec.clone())
            .unwrap()
            .run(ds, None)
            .unwrap_or_else(|e| panic!("{label} {e}"));
        assert_eq!(out["model"], spec["model"]);
        let responses: Vec<String> = if let Some(wide) = spec["options"].get("wide") {
            assert_eq!(out["wide"]["keys"], json!(ds.keys));
            serde_json::from_value(wide["y"].clone()).unwrap()
        } else {
            vec![spec["y"].as_str().unwrap().to_string()]
        };
        assert_eq!(out["n"], ds.keys.len() * responses.len());
        for (name, value) in case["expected"].as_object().unwrap() {
            let method = if label == "grid/sur_error_ml"
                && !name.starts_with("score_")
                && name != "concentrated_loglik"
            {
                "sur_error_ml"
            } else {
                "phase5"
            };
            let tol = &limits[method];
            count += compare_numbers(
                &format!("{label}/{name}"),
                &extended_field(&out, name),
                value,
                tol["atol"].as_f64().unwrap(),
                tol["rtol"].as_f64().unwrap(),
            );
        }
        for (i, y) in responses.iter().flat_map(|v| ds.numeric(v)).enumerate() {
            assert!(
                (y - out["fitted"][i].as_f64().unwrap() - out["pred_error"][i].as_f64().unwrap())
                    .abs()
                    < 1e-8,
                "{label}"
            );
        }
    }
    assert_eq!(count, 39968);
    cases.len() as u32
}

#[test]
fn frozen_extended() {
    assert_eq!(extended(), 143);
}

#[test]
fn reject_invalid_extensions() {
    let ds = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    for (model, opts) in [
        ("sdm", json!({"slx_lags":0})),
        ("gm_sdm", json!({"slx_vars":[false,false]})),
        ("lag", json!({"spat_impacts":"fast"})),
        ("sdem", json!({"spat_impacts":"full"})),
        ("ols", json!({"robust":"hac"})),
        ("ols", json!({"regimes":"g","cols2regi":[true]})),
        (
            "error",
            json!({"regimes":"g","regime_err_sep":true,"cols2regi":[true,false]}),
        ),
        ("gmm_error", json!({"estimator":"unknown"})),
        ("sur_lag_iv", json!({"equations":[]})),
        ("sur_error_ml", json!({"equations":[{"y":"y","x":["z"]}]})),
        ("stge_pre", json!({"p_value":1})),
        ("gets_sdm", json!({"w_lags":0})),
        ("skater_reg", json!({"quorum":24,"n_clusters":3})),
        ("skater_reg", json!({})),
        (
            "gm_error",
            json!({"regimes":"g","regime_err_sep":false,"cols2regi":[true]}),
        ),
        (
            "gm_error",
            json!({"regimes":"g","constant_regi":"one","cols2regi":[false,false]}),
        ),
        (
            "gm_error",
            json!({"regimes":"g","regime_err_sep":true,"cols2regi":[true,false]}),
        ),
        ("gm_error", json!({"regimes":"g","regime_err_sep":null})),
        (
            "gm_error_het",
            json!({"regimes":"g","regime_err_sep":false,"A1":"hom_sc"}),
        ),
        (
            "gm_error_hom",
            json!({"regimes":"g","regime_err_sep":false,"A1":"unknown"}),
        ),
        (
            "gm_combo",
            json!({"regimes":"g","regime_err_sep":false,"regime_lag_sep":"true"}),
        ),
        (
            "gm_endog_error",
            json!({"regimes":"g","regime_err_sep":false,"yend":["end"],"q":["g"]}),
        ),
        (
            "gm_endog_error",
            json!({"regimes":"g","regime_err_sep":false,"yend":["end"],"q":["z"],"cols2regi":[true,true]}),
        ),
        (
            "gm_combo_het",
            json!({"regimes":"g","regime_err_sep":false,"slx_lags":1,"hard_bound":true}),
        ),
        ("gm_error", json!({"hard_bound":"false"})),
        (
            "ols_endog_regimes",
            json!({"n_clusters":2,"attributes":["z"]}),
        ),
        ("ols_endog_regimes", json!({"quorum":0})),
        ("ols_endog_regimes", json!({"quorum":20})),
        ("gm_lag_endog_regimes", json!({"n_clusters":2,"quorum":5})),
        (
            "gm_lag_endog_regimes",
            json!({"n_clusters":2,"quorum":10,"q":["z"]}),
        ),
        ("tsls_endog_regimes", json!({"n_clusters":3,"quorum":10})),
        (
            "tsls_endog_regimes",
            json!({"n_clusters":3,"quorum":10,"yend":["end"],"q":["a"]}),
        ),
        (
            "tsls_endog_regimes",
            json!({"n_clusters":3,"quorum":10,"yend":["end","b"],"q":["q"]}),
        ),
    ] {
        let spec = json!({"model":model,"weights":"rook","x":["a","b"],"y":"y","options":opts});
        assert!(
            Spec::parse(spec.clone()).unwrap().run(&ds, None).is_err(),
            "{spec}"
        );
    }
    for model in ["tsls_endog_regimes", "gm_lag_endog_regimes"] {
        let opts = if model == "tsls_endog_regimes" {
            json!({"quorum":10,"yend":["end"],"q":["z"]})
        } else {
            json!({"quorum":10})
        };
        let spec = Spec::parse(
            json!({"model":model,"weights":"rook","x":["a","b"],"y":"y","options":opts}),
        )
        .unwrap();
        assert!(spec.run(&ds, None).unwrap_err().contains("increased"));
    }
    let bounded=Spec::parse(json!({"model":"gets_sdm","weights":"rook","x":["a","b"],"y":"ne","options":{"p_value":0.05}})).unwrap();
    assert!(bounded.run(&ds, None).unwrap_err().contains("rho"));
}

#[test]
fn joint_gmm_retains_cross_regime_links_and_legacy_default() {
    let ds = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let fit = |model: &str, options: Value| {
        Spec::parse(json!({"model":model,"weights":"rook","x":["a","b"],"y":"y","options":options}))
            .unwrap()
            .run(&ds, None)
            .unwrap()
    };
    let separate = fit("gm_error", json!({"regimes":"g","regime_mode":"separate"}));
    assert_eq!(
        separate,
        fit("gm_error", json!({"regimes":"g","regime_err_sep":true}))
    );
    let joint = fit("gm_error", json!({"regimes":"g","regime_err_sep":false}));
    assert_eq!(joint, fit("gm_error", json!({"regimes":"g"})));
    assert_eq!(
        joint["links"].as_u64().unwrap(),
        separate["links"].as_u64().unwrap() + 12
    );
    assert_eq!(joint["names"].as_array().unwrap().len(), 7);
    assert_eq!(joint["vm_names"].as_array().unwrap().len(), 6);
    assert_eq!(joint["solver"]["method"], "Joint regimes");
    assert_eq!(joint["names"][6], "lambda");
    let soft = fit(
        "gm_combo_het",
        json!({"regimes":"g","regime_err_sep":false,"slx_lags":1,"hard_bound":false}),
    );
    assert!(soft["warnings"][0].as_str().unwrap().contains("boundary"));
    let mixed = fit(
        "gm_endog_error_hom",
        json!({"regimes":"g","cols2regi":[true,false,true],"yend":["end"],"q":["q","z"]}),
    );
    assert!(mixed["warnings"][0]
        .as_str()
        .unwrap()
        .contains("spreg_chow"));
    assert_ne!(mixed["diagnostics"][2]["stat"], mixed["spreg_chow"][2][0]);
}

#[test]
fn advanced_option_guards() {
    let ds = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    for (model, options) in [
        (
            "tsls",
            json!({"regimes":"g","regime_err_sep":false,"yend":["end"],"q":["q"],"cols2regi":[true,true]}),
        ),
        (
            "gm_lag",
            json!({"regimes":"g","regime_err_sep":false,"regime_lag_sep":"true"}),
        ),
        ("sdm", json!({"regimes":"g","cols2regi":[true,true]})),
        ("gm_error_hom", json!({"step1c":true})),
        (
            "gm_error_het",
            json!({"step1c":true,"inv_method":"true_inv"}),
        ),
        (
            "gm_combo_het",
            json!({"step1c":true,"inv_method":"unknown"}),
        ),
        (
            "sur",
            json!({"equations":[{"y":"ne","x":["b"]}],"regime_lag_sep":true}),
        ),
        (
            "sur_error_gm",
            json!({"equations":[{"y":"ne","x":["b"]}],"vm":1}),
        ),
        (
            "sur_lag_iv",
            json!({"regimes":"g","equations":[{"y":"ne","x":["g"]}]}),
        ),
        (
            "ols",
            json!({"robust":"hac","kernel":{"gwk":[[0,1,0.3],[0,1,0.4]]}}),
        ),
        ("ols", json!({"robust":"hac","kernel":{"gwk":[[0,72,0.3]]}})),
        ("ols", json!({"wald":{"r":[[1,0,0],[2,0,0]],"q":[0,0]}})),
        ("ols", json!({"multipliers":{"rho":1,"method":"full"}})),
        (
            "skater_reg",
            json!({"quorum":10,"n_clusters":3,"islands":"unknown"}),
        ),
    ] {
        let spec = Spec::parse(
            json!({"model":model,"weights":"rook","y":"y","x":["a","b"],"options":options}),
        )
        .unwrap();
        assert!(spec.run(&ds, None).is_err(), "{model} {options}");
    }
}

#[test]
fn frozen_advanced_options() {
    parity();
}
pub fn parity() {
    let reference: Value = serde_json::from_slice(fixture!("spreg-parity.json")).unwrap();
    let limits: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let cases = reference["cases"].as_object().unwrap();
    let tol = &limits["phase5"];
    let mut count = 0;
    assert_eq!(cases.len(), 61);
    for (label, c) in cases {
        let ds = match c["sample"].as_str() {
            Some("grid") => &grid,
            Some("panel") => &panel,
            _ => panic!("Unknown sample"),
        };
        let out = Spec::parse(c["spec"].clone())
            .unwrap()
            .run(ds, None)
            .unwrap_or_else(|e| panic!("{label}: {e}"));
        assert_eq!(out["model"], c["spec"]["model"]);
        for (name, expected) in reference["expected"][label].as_object().unwrap() {
            let actual = match name.as_str() {
                "multipliers" => {
                    let m = &out["multipliers"];
                    json!([m["adi"], m["aii"], m["ati"], m["power"]])
                }
                "labels" => out["regionalization"]["labels"].clone(),
                "chow" | "errors" => extended_field(&out, name),
                _ if out.get(name).is_some() => out[name].clone(),
                _ => {
                    let d = out["diagnostics"]
                        .as_array()
                        .unwrap()
                        .iter()
                        .find(|v| v["id"] == *name)
                        .unwrap();
                    json!([d["stat"], d["df"], d["p"]])
                }
            };
            count += compare_numbers(
                &format!("{label}/{name}"),
                &actual,
                expected,
                tol["atol"].as_f64().unwrap(),
                tol["rtol"].as_f64().unwrap(),
            );
        }
    }
    assert_eq!(count, 6854);
}

#[test]
fn frozen_simulation() {
    simulation();
}

pub fn simulation() {
    let data = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    for (bytes, expected_cases, expected_values) in [
        (fixture!("spreg-simulation.json"), 39, 14274),
        (fixture!("spreg-controls.json"), 35, 2100),
    ] {
        let reference: Value = serde_json::from_slice(bytes).unwrap();
        let limits: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();
        let cases = reference["cases"].as_object().unwrap();
        assert_eq!(cases.len(), expected_cases);
        let mut count = 0;
        for (label, case) in cases {
            let spec = &case["spec"];
            let tol = &limits[if spec["model"] == "dgp" {
                "phase2"
            } else {
                "phase5"
            }];
            let result = Spec::parse(spec.clone())
                .unwrap()
                .run(&data, None)
                .unwrap_or_else(|e| panic!("{label}: {e}"));
            assert_eq!(result["model"], spec["model"]);
            if let Some(family) = spec["options"].get("family") {
                assert_eq!(&result["family"], family);
            }
            for (key, target) in reference["expected"][label].as_object().unwrap() {
                count += compare_numbers(
                    &format!("{label}/{key}"),
                    &result[key],
                    target,
                    tol["atol"].as_f64().unwrap(),
                    tol["rtol"].as_f64().unwrap(),
                );
            }
        }
        assert_eq!(count, expected_values);
    }
}

#[test]
fn frozen_completion() {
    completion()
}

pub fn completion() {
    let guerry =
        Dataset::from_geojson(include_bytes!("../../../../assets/demo/Guerry.geojson")).unwrap();
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    for (bytes, ncases, nvalues) in [
        (fixture!("spreg-completion.json"), 40, 4264),
        (fixture!("spreg-expansion.json"), 44, 2095),
        (fixture!("spreg-defaults.json"), 45, 2080),
        (fixture!("spreg-compatibility.json"), 60, 8311),
        (fixture!("spreg-regional.json"), 44, 12337),
        (fixture!("spreg-split.json"), 71, 26735),
        (fixture!("spreg-inference.json"), 98, 32192),
        (fixture!("spreg-reporting.json"), 168, 10600),
        (fixture!("spreg-optimization.json"), 90, 17023),
        (fixture!("spreg-contracts.json"), 73, 8709),
        (fixture!("spreg-boundaries.json"), 70, 1772),
    ] {
        let suite: Value = serde_json::from_slice(bytes).unwrap();
        let limits: Value = serde_json::from_slice(fixture!("regression-tolerances.json")).unwrap();
        let cases = suite["cases"].as_object().unwrap();
        assert_eq!(cases.len(), ncases);
        let mut count = 0;
        for (key, case) in cases {
            let data = match case["sample"].as_str() {
                Some("grid") => &grid,
                Some("guerry") => &guerry,
                Some("panel") => &panel,
                _ => panic!("Unknown sample"),
            };
            let mut v = Spec::parse(case["spec"].clone())
                .unwrap()
                .run(data, None)
                .unwrap_or_else(|e| panic!("{key}: {e}"));
            let mut diagnostics = json!({});
            if let Some(rows) = v["diagnostics"].as_array() {
                for row in rows {
                    diagnostics[row["id"].as_str().unwrap()] = row.clone();
                }
            }
            if v.is_object() {
                v["tests"] = diagnostics;
            }
            for (field, target) in suite["expected"][key].as_object().unwrap() {
                if target.is_string() {
                    assert_eq!(
                        v.pointer(&format!("/{field}")),
                        Some(target),
                        "{key}/{field}"
                    );
                    continue;
                }
                let t = match (key.as_str(), field.as_str()) {
                    ("bfgs" | "bfgs_eps" | "bfgs_norm" | "bfgs_leaf", "se") => "bfgs_se",
                    ("bfgs" | "bfgs_eps" | "bfgs_norm" | "bfgs_leaf", "vm") => "bfgs_vm",
                    (k, _) if k.starts_with("split_gmm_") || k.starts_with("iter_gmm_") => "gmm",
                    _ => "phase5",
                };
                let abs_key = if key.starts_with("iter_gmm_")
                    && matches!(field.as_str(), "predy" | "residuals" | "e_filtered")
                {
                    "grid_row_atol"
                } else {
                    "atol"
                };
                let path = format!("/{field}");
                count += compare_numbers(
                    &format!("{key}{path}"),
                    v.pointer(&path).unwrap(),
                    target,
                    limits[t][abs_key].as_f64().unwrap(),
                    limits[t]["rtol"].as_f64().unwrap(),
                );
            }
        }
        assert_eq!(count, nvalues);
    }
}

#[test]
fn reject_invalid_settings_and_select_diagnostics() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-completion.json")).unwrap();
    let spec = |s: &str| suite["cases"][s]["spec"].clone();
    let run = |v: Value| Spec::parse(v)?.run(&grid, None);
    for (case, opts) in [
        ("lagORD", json!({"method":"unknown"})),
        ("lagORD", json!({"epsilon":"0.2"})),
        ("lagORD", json!({"epsilon":0})),
        ("lagORD", json!({"mtol":1e-6})),
        ("lagORD", json!({"spat_impacts":["full","full"]})),
        ("errorLU", json!({"spat_impacts":"all"})),
        ("weighted_ols", json!({"robust":"ogmm"})),
        (
            "weighted_ols",
            json!({"white_test":true,"nonspat_diag":false}),
        ),
        ("bfgs", json!({"coords":["east","north"],"var_flag":2})),
        (
            "bfgs",
            json!({"coords":["east","north"],"options":{"maxiter":0}}),
        ),
        (
            "affinity",
            json!({"n_clusters":3,"quorum":10,"affinity":[[1]]}),
        ),
    ] {
        let mut v = spec(case);
        v["options"] = opts;
        assert!(run(v.clone()).is_err(), "{v}");
    }
    let mut p = spec("panel_bskFalse");
    p["options"]["BSK_list"] = json!(["LM1", "LM1"]);
    assert!(Spec::parse(p).unwrap().run(&panel, None).is_err());
    let mut bad = spec("weighted_slx1");
    bad["csr"]["data"][0] = json!(-1);
    assert!(run(bad).is_err());
    let mut p = spec("panel_weighted");
    p["csr"]["data"][0] = json!(9.);
    assert!(Spec::parse(p).unwrap().run(&panel, None).is_err());
    let mut v = spec("weighted_ols");
    v["model"] = json!("diagnostics");
    v["options"] =
        json!({"moran":true,"white_test":false,"nonspat_diag":false,"tests":["moran","lmerr"]});
    let d = run(v).unwrap();
    assert_eq!(d.as_array().unwrap().len(), 2);
    assert_eq!(d[0]["id"], "moran");
    assert_eq!(d[1]["id"], "lmerr");
    let mut v = spec("weighted_ols");
    v["model"] = json!("skater_reg");
    for j in 0..v["csr"]["indices"].as_array().unwrap().len() {
        if j < 2 || v["csr"]["indices"][j] == 0 {
            v["csr"]["data"][j] = json!(0);
        }
    }
    v["options"] = json!({"criterion":"attributes","islands":"ignore","quorum":1,"n_clusters":3,"center":"median","reduction":"max"});
    let out = run(v).unwrap();
    let labels = out["regionalization"]["labels"].as_array().unwrap();
    assert_eq!(labels.len(), 72);
    assert!(labels[1..].iter().all(|l| l != &labels[0]));
}

#[test]
fn expanded_regression_guards() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-expansion.json")).unwrap();
    let recipe = |id: &str| suite["cases"][id]["spec"].clone();
    let fit = |v: Value| Spec::parse(v)?.run(&grid, None);
    let mut s = recipe("joint_white");
    s["options"]["regime_mode"] = json!("separate");
    assert!(fit(s).is_err());
    let mut s = recipe("joint_hac");
    s["options"]["kernel"] = Value::Null;
    assert!(fit(s).is_err());
    let mut s = recipe("lag_all");
    s["options"]["spat_impacts"] = json!(["full", "full"]);
    assert!(fit(s).is_err());
    let mut s = recipe("wls");
    s["options"]["observation_weights"] = json!("a");
    assert!(fit(s).is_err());
    let mut s = recipe("slx_original");
    s["weights_transform"] = json!("unrecognized");
    assert!(fit(s).is_err());
    let mut s = recipe("directed_lag");
    s["options"]["method"] = json!("ORD");
    assert!(fit(s).unwrap()["beta"].as_array().is_some());
    let mut s = recipe("bfgs_eps");
    s["options"]["options"]["eps"] = json!(0);
    assert!(fit(s).is_err());
    let s = fit(recipe("sdm_no_cfh")).unwrap();
    assert!(!s["diagnostics"]
        .as_array()
        .unwrap()
        .iter()
        .any(|v| v["id"] == "cfh"));
    let mut s = recipe("ak");
    s["options"]["z"][0] = json!([]);
    assert!(fit(s).is_err());
    let mut s = recipe("panel_archive");
    s["options"]["legacy_state"]["eigenvectors"][0][0] = json!(2.);
    assert!(Spec::parse(s.clone()).unwrap().run(&panel, None).is_err());
    s["options"].as_object_mut().unwrap().remove("legacy_state");
    let fresh = Spec::parse(s.clone()).unwrap().run(&panel, None).unwrap();
    assert_eq!(fresh["solver"]["archived"], false);
    if fresh["solver"]["spectral_search"] == true {
        // A repeated eigenspace may be rotated by LAPACK on another CPU.
        // Refit from the local graph alone, then independently check the
        // reference graph below. Neither input includes the optimizer state.
        let mut local = s.clone();
        local["options"]["legacy_spectrum"] = fresh["legacy_spectrum"].clone();
        let local = Spec::parse(local).unwrap().run(&panel, None).unwrap();
        for field in ["beta", "vm", "se", "loglik", "residuals", "e_filtered"] {
            assert_eq!(fresh[field], local[field], "{field}");
        }
    }
    let compat: Value = serde_json::from_slice(fixture!("spreg-compatibility.json")).unwrap();
    let mut spectral = compat["cases"]["panel_spectrum"]["spec"].clone();
    assert!(spectral["options"].get("legacy_state").is_none());
    let fit = Spec::parse(spectral.clone())
        .unwrap()
        .run(&panel, None)
        .unwrap();
    assert_eq!(fit["solver"]["archived"], false);
    assert_eq!(fit["solver"]["spectral_search"], true);
    for field in ["beta", "vm", "se", "loglik", "residuals", "e_filtered"] {
        compare_numbers(
            field,
            &fit[field],
            &suite["expected"]["panel_archive"][field],
            1e-7,
            1e-6,
        );
    }
    spectral["options"]["legacy_spectrum"]["eigenvalues"][0] = json!(0.25);
    assert!(Spec::parse(spectral).unwrap().run(&panel, None).is_err());
    s["options"]["legacy_profile"] = json!(true);
    let portable = Spec::parse(s).unwrap().run(&panel, None).unwrap();
    assert_eq!(portable["solver"]["archived"], false);
    let mut replay = recipe("panel_archive");
    replay["options"]["legacy_state"] = portable["legacy_state"].clone();
    let replayed = Spec::parse(replay).unwrap().run(&panel, None).unwrap();
    assert_eq!(replayed["solver"]["archived"], true);
    for field in ["beta", "vm", "se", "loglik", "residuals", "e_filtered"] {
        assert_eq!(portable[field], replayed[field], "{field}");
    }
    assert!(
        portable["loglik"].as_f64().unwrap()
            > suite["expected"]["panel_archive"]["loglik"]
                .as_f64()
                .unwrap()
    );
}

#[test]
fn split_durbin_and_system_guards() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let cases: Value = serde_json::from_slice(fixture!("spreg-compatibility.json")).unwrap();
    let recipe = |id: &str| cases["cases"][id]["spec"].clone();
    let run = |spec: Value| Spec::parse(spec)?.run(&grid, None);
    for name in ["sdm_split", "sdem_split", "gm_sdm_split"] {
        let mut spec = recipe(name);
        spec["options"]["constant_regi"] = json!("one");
        if name == "gm_sdm_split" {
            let mixed = run(spec).unwrap();
            assert_eq!(mixed["solver"]["method"], "Joint regimes");
            assert_eq!(mixed["beta"].as_array().unwrap().len(), 11);
        } else {
            assert!(run(spec).is_err());
        }
        let result = run(recipe(name)).unwrap();
        assert_eq!(result["groups"].as_array().unwrap().len(), 2);
        assert_eq!(result["beta"].as_array().unwrap().len(), 12);
    }
    for name in ["gm_combo_bound_None", "gm_combo_hom_bound_None"] {
        let mut spec = recipe(name);
        let result = run(spec.clone()).unwrap();
        assert_eq!(result["solver"]["reduced_available"], false);
        assert!(result.get("impacts").is_none());
        assert!(result["pr2_e"].is_null());
        assert!(!result["warnings"].as_array().unwrap().is_empty());
        spec["options"]["hard_bound"] = json!(true);
        assert!(run(spec).unwrap_err().contains("|rho|"));
    }
    let capped = run(recipe("het_2")).unwrap();
    assert_eq!(capped["solver"]["iterations"], 2);
    assert!(capped["warnings"]
        .as_array()
        .unwrap()
        .iter()
        .any(|v| v.as_str().unwrap().contains("Iteration limit")));
    for name in ["sur", "sur_error_ml"] {
        let fit = run(recipe(&format!("{name}_diag_False"))).unwrap();
        assert!(fit["diagnostics"]
            .as_array()
            .unwrap()
            .iter()
            .all(|v| v["id"] != "lmtest" && v["id"] != "lrtest"));
    }
    let mut kkp = recipe("panel_kkp_True");
    kkp["model"] = json!("GM_KKP");
    let fit = Spec::parse(kkp.clone()).unwrap().run(&panel, None).unwrap();
    assert_eq!(fit["vm_names"].as_array().unwrap().len(), 6);
    assert!(fit["se"].as_array().unwrap()[6..]
        .iter()
        .all(Value::is_null));
    kkp["options"]["regimes"] = json!("unit");
    assert!(Spec::parse(kkp).unwrap().run(&panel, None).is_err());
}

#[test]
fn regional_options_and_legacy_replay_guards() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-regional.json")).unwrap();
    let recipe = |id: &str| suite["cases"][id]["spec"].clone();
    let fit = |v: Value| Spec::parse(v)?.run(&grid, None);
    let mut s = recipe("grid_iv_wx_ak");
    let fresh = fit(s.clone()).unwrap();
    assert_eq!(
        fresh["diagnostics"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|v| v["id"] == "ak")
            .count(),
        1
    );
    s["options"]["legacy_tsls"] = json!(true);
    s["options"]["sig2n_k"] = json!(false);
    let previous = fit(s).unwrap();
    assert_ne!(fresh["beta"], previous["beta"]);
    assert!(previous["groups"][0]["diagnostics"]
        .as_array()
        .unwrap()
        .iter()
        .any(|v| v["id"] == "ak"));
    for (name, key, value) in [
        ("grid_iv_wx_ak", "legacy_tsls", json!("yes")),
        ("skater_gm_lag", "model_family", json!("statsmodels")),
        ("skater_tsls", "q", json!([])),
        ("skater_ols", "scorer", json!("unknown")),
        ("ols_white", "w_lags", json!(2)),
        ("gmm_diag_True", "spat_diag", json!(1)),
        ("bfgs_leaf", "leafsize", json!(0)),
        ("bfgs_norm", "options", json!({"norm":0})),
    ] {
        let mut s = recipe(name);
        s["options"][key] = value;
        assert!(fit(s).is_err(), "{name}.{key}");
    }
    let mut s = recipe("probit_newton");
    let provisional = fit(s.clone()).unwrap();
    assert_eq!(provisional["solver"]["converged"], false);
    assert_eq!(provisional["solver"]["iterations"], 2);
    assert!(provisional["warnings"][0]
        .as_str()
        .unwrap()
        .contains("provisional"));
    s["options"]["return_last"] = json!(false);
    assert!(fit(s).unwrap_err().contains("converge"));
    for name in ["gm_combo_lambda_bound", "gm_combo_hom_lambda_bound"] {
        let mut s = recipe(name);
        let soft = fit(s.clone()).unwrap();
        assert_eq!(soft["solver"]["reduced_available"], false);
        assert!(soft.get("impacts").is_none());
        s["options"]["strict_rho"] = json!(true);
        assert!(fit(s).unwrap_err().contains("|rho|"));
    }
    let mut s = recipe("panel_canonical");
    let portable = Spec::parse(s.clone()).unwrap().run(&panel, None).unwrap();
    assert_eq!(portable["solver"]["canonical_basis"], true);
    assert_eq!(portable["solver"]["archived"], false);
    s["options"]["legacy_profile"] = json!(true);
    assert!(Spec::parse(s).unwrap().run(&panel, None).is_err());
}

#[test]
fn split_regime_defaults_and_guards() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-split.json")).unwrap();
    let recipe = |id: &str| suite["cases"][id]["spec"].clone();
    let fit = |v: Value| Spec::parse(v)?.run(&grid, None);
    for cmd in ["gm_lag", "gm_combo", "gm_combo_hom", "gm_combo_het"] {
        for (flag, method) in [("err", "Joint regimes"), ("lag", "Separate regimes")] {
            let r = fit(recipe(&format!("{cmd}_{flag}"))).unwrap();
            assert_eq!(r["solver"]["method"], method);
            assert!(r["warnings"]
                .as_array()
                .unwrap()
                .iter()
                .any(|v| v.as_str().unwrap().contains("regime_err_sep")));
        }
    }
    let mut s = recipe("split_gmm_hom_error_1");
    let full = fit(s.clone()).unwrap();
    s["options"] = json!({"estimator":"hom","regimes":"g","regime_mode":"separate","slx_lags":1});
    assert_ne!(full["beta"], fit(s).unwrap()["beta"]);
    for id in ["gm_lag_fixed", "gm_lag_shared"] {
        let result = fit(recipe(id)).unwrap();
        let groups = result["groups"].as_array().unwrap();
        assert_eq!(groups.len(), 2);
        assert_ne!(groups[0]["rho"], groups[1]["rho"]);
        for group in groups {
            assert!(group["impacts"].is_object());
        }
        assert!(result["spreg_chow"].is_array());
        assert!(result["diagnostics"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v["id"] == "chow_joint"));
    }
    for (id, key, value) in [
        ("split_gmm_soft_het_1", "hard_bound", json!(true)),
        ("split_gmm_hom_endog_1", "q", json!(["g"])),
        ("gm_lag_fixed", "cols2regi", json!([false])),
        ("endog_iv_True", "yend", json!([])),
        ("endog_iv_False", "q", json!(["end"])),
        ("sur_error_gm_True_vm", "vm", json!(1)),
    ] {
        let mut s = recipe(id);
        s["options"][key] = value;
        assert!(fit(s).is_err(), "{id} {key}");
    }
}

#[test]
fn regional_hac_covariance_and_stability() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-inference.json")).unwrap();
    let recipe = |id: &str| suite["cases"][id]["spec"].clone();
    let fit = |v: Value| Spec::parse(v)?.run(&grid, None);
    for name in ["hac_gm_lag_0_1", "hac_gm_lag_1_0", "hac_tsls_1_0"] {
        let r = fit(recipe(&format!("{name}_edges"))).unwrap();
        assert_eq!(r["solver"]["method"], "Joint regimes");
        assert_eq!(r["solver"]["robust"], "hac");
        assert_eq!(r["vm_names"], r["names"]);
        assert!(r["warnings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v.as_str().unwrap().contains("HAC")));
        assert!(r["diagnostics"]
            .as_array()
            .unwrap()
            .iter()
            .all(|v| v["id"] != "ak"));
        let names = r["names"].as_array().unwrap();
        let j = names.iter().position(|v| v == "2_CONSTANT").unwrap();
        assert!(r["vm"][0][j].as_f64().unwrap().abs() > 1e-8);
        let coords = fit(recipe(&format!("{name}_coords"))).unwrap();
        compare_numbers("HAC covariance", &r["vm"], &coords["vm"], 1e-10, 1e-10);
    }
    let mut lag = recipe("hac_gm_lag_0_1_coords");
    let r = fit(lag.clone()).unwrap();
    assert_eq!(r["solver"]["reduced_available"], false);
    assert_eq!(r["groups"][0]["reduced_available"], false);
    assert!(r["groups"][1]["rho"].as_f64().unwrap().abs() < 1.);
    assert!(r["fitted"]
        .as_array()
        .unwrap()
        .iter()
        .any(|v| v.as_f64().unwrap() != 0.));
    lag["options"]["hard_bound"] = json!(true);
    assert!(fit(lag).is_err());
    let mut bad = recipe("hac_tsls_1_0_edges");
    bad["options"]["kernel"]["gwk"] = json!([[0, 1, 0.1], [0, 1, 0.1]]);
    assert!(fit(bad).is_err());
}

#[test]
fn gmm_regime_iteration_and_reporting_controls() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-inference.json")).unwrap();
    let recipe = |id: &str| suite["cases"][id]["spec"].clone();
    let fit = |v: Value| Spec::parse(v)?.run(&grid, None);
    for key in ["iter_gmm_hom_combo_1_iter", "iter_gmm_het_combo_0_iterwx"] {
        let mut s = recipe(key);
        let r = fit(s.clone()).unwrap();
        assert_eq!(r["solver"]["converged"], false);
        assert!(r["warnings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v.as_str().unwrap().contains("before convergence")));
        s["options"]["return_last"] = json!(false);
        assert!(fit(s).unwrap_err().contains("did not converge"));
    }
    let mut mask = recipe("split_gmm_het_combo_1_mask");
    let r = fit(mask.clone()).unwrap();
    assert!(r["warnings"]
        .as_array()
        .unwrap()
        .iter()
        .any(|v| v.as_str().unwrap().contains("cols2regi")));
    mask["options"]["cols2regi"] = json!([false]);
    assert!(fit(mask).is_err());
    for key in [
        "split_gmm_het_combo_1_inverse",
        "split_gmm_het_endog_0_inverse",
    ] {
        let mut s = recipe(key);
        let r = fit(s.clone()).unwrap();
        s["options"].as_object_mut().unwrap().remove("inv_method");
        assert_eq!(r["beta"], fit(s.clone()).unwrap()["beta"]);
        s["options"]["inv_method"] = json!("invalid");
        assert!(fit(s).is_err());
    }
    let mut spec = recipe("ml_1_0_vary");
    let r = fit(spec.clone()).unwrap();
    assert!(r["impacts"].is_object());
    let has_cfh = |v: &Value| {
        v["diagnostics"]
            .as_array()
            .unwrap()
            .iter()
            .any(|t| t["id"] == "cfh")
    };
    assert!(!has_cfh(&r));
    spec["options"]["spat_diag"] = json!(true);
    spec["options"]["spat_impacts"] = json!("none");
    let no_impacts = fit(spec).unwrap();
    assert!(no_impacts["impacts"].is_null() && has_cfh(&no_impacts));
    assert_eq!(r["beta"], no_impacts["beta"]);
    assert_eq!(r["vm"], no_impacts["vm"]);
}

#[test]
fn reporting_switches_and_convergence() {
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-reporting.json")).unwrap();
    let recipe = |id: &str| suite["cases"][id]["spec"].clone();
    let fit = |s: Value| {
        let ds = if s["model"].as_str().unwrap().starts_with("panel_") {
            &panel
        } else {
            &grid
        };
        Spec::parse(s)?.run(ds, None)
    };
    let has = |r: &Value, id: &str| {
        r["diagnostics"]
            .as_array()
            .is_some_and(|v| v.iter().any(|t| t["id"] == id))
    };
    let warned = |r: &Value, token: &str| {
        r["warnings"]
            .as_array()
            .is_some_and(|v| v.iter().any(|t| t.as_str().unwrap().contains(token)))
    };
    for method in ["ORD", "FULL", "LU"] {
        let r = fit(recipe(&format!("panel_ml_1_1_{method}"))).unwrap();
        assert_eq!(r["solver"]["method"], "Sparse LU");
        assert_eq!(warned(&r, "sparse LU"), method != "LU");
    }
    for key in ["panel_gm_0_0_2_0", "iter_gmm_gm_error_het_2_0"] {
        let mut s = recipe(key);
        let r = fit(s.clone()).unwrap();
        assert_eq!(r["solver"]["converged"], false);
        assert!(warned(&r, "before convergence"));
        s["options"]["return_last"] = json!(false);
        assert!(fit(s.clone()).unwrap_err().contains("did not converge"));
        s["options"]["max_iter"] = json!(50);
        let r = fit(s).unwrap();
        assert_eq!(r["solver"]["converged"], true);
        assert!(!warned(&r, "before convergence"));
    }
    let tie = fit(recipe("panel_gm_0_0_4_1")).unwrap();
    assert_eq!(tie["solver"]["iterations"], 4);
    assert_eq!(tie["solver"]["converged"], true);
    assert_eq!(
        tie["solver"]["iter_stop"],
        "Maximum number of iterations reached."
    );
    assert!(!warned(&tie, "before convergence"));
    let mut fe = recipe("panel_fe_graph_1");
    let weighted = fit(fe.clone()).unwrap();
    fe["weights"] = json!("none");
    let plain = fit(fe.clone()).unwrap();
    for key in ["beta", "vm", "fitted", "residuals"] {
        assert_eq!(weighted[key], plain[key]);
    }
    fe["options"]["return_last"] = json!(true);
    assert!(fit(fe).is_err());
    let mut pool = recipe("panel_off_0_0");
    assert!(!has(&fit(pool.clone()).unwrap(), "LM1"));
    pool["options"]["spat_diag"] = json!(true);
    let selected = fit(pool).unwrap();
    assert!(has(&selected, "LM1") && !has(&selected, "LM2"));
    let ols = fit(recipe("ols_classic_0_off")).unwrap();
    assert!(!has(&ols, "lmerr") && !has(&ols, "moran") && has(&ols, "jb"));
    let slx = fit(recipe("slx_white_1_on")).unwrap();
    assert!(has(&slx, "lmerr") && !has(&slx, "lmwx"));
    for model in ["ols_hac_0", "slx_hac_1", "tsls_hac_1", "gm_lag_hac_1"] {
        let r = fit(recipe(&format!("{model}_on"))).unwrap();
        let quiet = fit(recipe(&format!("{model}_off"))).unwrap();
        assert_eq!(r["beta"], quiet["beta"]);
        assert_eq!(r["vm"], quiet["vm"]);
        assert!(warned(&r, "disabled for HAC") && !warned(&quiet, "disabled for HAC"));
        for id in ["moran", "lmlag", "lmerr", "lmwx", "ak", "cfh"] {
            assert!(!has(&r, id) && !has(&quiet, id), "{model} {id}");
        }
    }
    for cov in ["white", "hac"] {
        let mut spec = recipe(&format!("tsls_{cov}_1_dwh"));
        let r = fit(spec.clone()).unwrap();
        assert!(has(&r, "dwh") && warned(&r, "homoskedastic"));
        spec["options"]["dwh"] = json!(false);
        assert!(fit(spec).is_err());
        let skip = fit(recipe(&format!("tsls_{cov}_1_skip"))).unwrap();
        assert!(!has(&skip, "dwh") && !warned(&skip, "homoskedastic"));
    }
    let mut s = recipe("ols_hac_0_on");
    s["options"]["lm_tests"] = json!(true);
    assert!(fit(s.clone()).is_err());
    s["options"].as_object_mut().unwrap().remove("spat_diag");
    assert!(has(&fit(s).unwrap(), "lmwx"));
}

#[test]
fn optimization_options_and_report_boundaries() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-optimization.json")).unwrap();
    let spec = |s: &str| suite["cases"][s]["spec"].clone();
    let run = |v: Value| Spec::parse(v)?.run(&grid, None);
    for (case, key, value) in [
        ("vector_eps", "options", json!({"eps":[1e-7]})),
        ("vector_eps", "options", json!({"eps":[1e-7,1e-7,0.,1e-7]})),
        ("vector_eps", "options", json!({"hess_inv0":[[1.]]})),
        (
            "vector_eps",
            "options",
            json!({"hess_inv0":[[1,2,0,0],[2,1,0,0],[0,0,1,0],[0,0,0,1]]}),
        ),
        (
            "vector_eps",
            "options",
            json!({"hess_inv0":[[1,0,0,0],[2,1,0,0],[0,0,1,0],[0,0,0,1]]}),
        ),
        ("vector_eps", "conv_flag", json!(2)),
        ("tsls_spreg_0_None", "robust", json!("white")),
        ("tsls_spreg_0_None", "ogmm_mode", json!("other")),
        ("tsls_spreg_0_None", "regimes", json!("g")),
        ("gm_lag_spreg_0_None", "dwh", json!(true)),
        (
            "skater_euclidean_mean",
            "attribute_weights",
            json!([0., 0.]),
        ),
        (
            "skater_euclidean_mean",
            "attribute_weights",
            json!([-1., 1.]),
        ),
        ("skater_euclidean_mean", "attribute_weights", json!([1.])),
        ("ncg_2_1_1", "predflag", json!(1)),
    ] {
        let mut s = spec(case);
        s["options"][key] = value;
        assert!(run(s).is_err(), "{case} {key}");
    }
    let mut s = spec("ncg_2_1_1");
    s["options"]["predflag"] = json!(false);
    assert!(run(s).unwrap().get("predtable").is_none());
    for lag in 0..=2 {
        for flag in ["True", "False", "None"] {
            let out = run(spec(&format!("tsls_spreg_{lag}_{flag}"))).unwrap();
            let dwh = out["diagnostics"]
                .as_array()
                .unwrap()
                .iter()
                .any(|t| t["id"] == "dwh");
            assert_eq!(dwh, flag != "False");
        }
        for cmd in ["tsls", "gm_lag"] {
            let mut recipe = spec(&format!("{cmd}_spreg_{lag}_None"));
            let explicit = run(recipe.clone()).unwrap();
            recipe["options"]
                .as_object_mut()
                .unwrap()
                .remove("ogmm_mode");
            let old = run(recipe).unwrap();
            for key in ["beta", "vm", "fitted", "predy", "pred_error", "residuals"] {
                assert_eq!(explicit[key], old[key], "{cmd} {lag} {key}");
            }
        }
    }
}

#[test]
fn version_seven_optimizer_replay() {
    // Final statistics from the phase 107 CLI. In particular, the previous
    // Hessian included the terminal rank-two update.
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    for (bytes, key, it, stat) in [
        (
            fixture!("spreg-completion.json"),
            "bfgs",
            11,
            71.27715442152581,
        ),
        (
            fixture!("spreg-expansion.json"),
            "bfgs_eps",
            11,
            71.27757626703692,
        ),
        (
            fixture!("spreg-regional.json"),
            "probit_ncg",
            4,
            -2.077972625499176,
        ),
        (
            fixture!("spreg-regional.json"),
            "probit_bfgs",
            8,
            -2.077972625653061,
        ),
    ] {
        let suite: Value = serde_json::from_slice(bytes).unwrap();
        let mut s = suite["cases"][key]["spec"].clone();
        s["options"]["legacy_optimizer"] = json!(true);
        let output = Spec::parse(s).unwrap().run(&grid, None).unwrap();
        assert_eq!(output["solver"]["iterations"], it, "{key}");
        let last = output["stat"]
            .as_array()
            .unwrap()
            .last()
            .unwrap()
            .as_f64()
            .unwrap();
        assert!((last - stat).abs() < 1e-9, "{key} {last}");
    }
}

#[test]
fn public_option_guards_and_replay() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-contracts.json")).unwrap();
    let recipe = |key: &str| suite["cases"][key]["spec"].clone();
    let fit = |spec| Spec::parse(spec)?.run(&grid, None);
    for (key, k, val) in [
        ("public_one", "params", json!([[1, null, "power"]])),
        (
            "public_relative",
            "options",
            json!({"finite_diff_rel_step":[1.,1.]}),
        ),
        ("public_one", "gradient", json!("other")),
        ("labels_0", "name_x", json!(["wrong"])),
        ("labels_0", "maxiter", json!(10001)),
        ("labels_0", "bstart", json!(true)),
        ("labels_0", "slx_vars", json!([true])),
        (
            "prediction_tests",
            "tests",
            json!(["pred_table", "pred_table"]),
        ),
        ("spatial_tests", "spat_diag", json!(false)),
    ] {
        let mut s = recipe(key);
        s["options"][k] = val;
        assert!(fit(s).is_err(), "{key}/{k}");
    }
    for key in ["public_verbose", "public_mixed"] {
        let mut s = recipe(key);
        s["options"]["verbose"] = json!(false);
        let quiet = fit(s.clone()).unwrap();
        s["options"]["verbose"] = json!(true);
        let trace = fit(s).unwrap();
        assert_eq!(trace["beta"], quiet["beta"]);
        assert_eq!(trace["vm"], quiet["vm"]);
        assert_eq!(
            trace["solver"]["sse_path"].as_array().unwrap().last(),
            Some(&trace["sse"])
        );
    }
    let mut spec = recipe("labels_1");
    spec["options"]["name_x"] = json!(["a&b", "x%"]);
    let output = fit(spec).unwrap();
    assert_eq!(output["x"], json!(["a", "b"]));
    let tex = output["report"]["latex"].as_str().unwrap();
    for label in [
        r"case\_1",
        r"W\_a\&b",
        r"W\_x\%",
        "Variance-covariance matrix",
    ] {
        assert!(tex.contains(label), "{tex}");
    }
    for metric in ["euclidean", "sqeuclidean", "cityblock"] {
        for n in [3, 4] {
            for reduce in ["mean", "median", "max"] {
                let mut s = recipe(&format!("cuts_{metric}_{n}"));
                s["options"]["reduction"] = json!(reduce);
                assert!(fit(s.clone()).unwrap_err().contains("score increased"));
                s["options"]["legacy_scoring"] = json!(true);
                assert_eq!(fit(s).unwrap()["regionalization"]["selected"], n);
            }
        }
    }
    let refit = |spec| Spec::parse(spec)?.run(&panel, None);
    let mut s = recipe("panel_canonical");
    s["options"]
        .as_object_mut()
        .unwrap()
        .remove("legacy_spectrum");
    let fresh = refit(s.clone()).unwrap();
    s["options"]["legacy_spectrum"] = fresh["legacy_spectrum"].clone();
    let again = refit(s.clone()).unwrap();
    assert_eq!(again["solver"]["reused_basis"], true);
    for field in ["beta", "vm", "loglik", "e_filtered"] {
        assert_eq!(fresh[field], again[field], "{field}");
    }
    s["options"]["legacy_spectrum"]["eigenvalues"][0] = json!(0.4);
    assert!(refit(s).is_err());
}

#[test]
fn boundary_reports_and_stopping_rules() {
    let grid = Dataset::from_geojson(fixture!("phase5-grid.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-boundaries.json")).unwrap();
    let recipe = |key: &str| suite["cases"][key]["spec"].clone();
    let fit = |spec| Spec::parse(spec)?.run(&grid, None);
    for (key, k, val) in [
        ("ols_wx0", "slx_vars", json!([true])),
        ("regimes_ols_all", "cols2regi", json!("allx")),
        ("regimes_ols_all", "cores", json!(true)),
        ("regimes_error_lagsep", "regime_lag_sep", json!(true)),
        ("ols_latex", "name_x", json!(["too short"])),
        ("ols_latex", "name_ds", json!("bad\nname")),
        ("nslx_coords", "name_coords", json!(["only"])),
        ("nslx_eps", "return_last", json!(1)),
    ] {
        let mut s = recipe(key);
        s["options"][k] = val;
        assert!(fit(s).is_err(), "{key}/{k}");
    }
    let mut s = recipe("ols_wx2");
    let raw = fit(s.clone()).unwrap();
    s["options"]["latex"] = json!(true);
    s["options"]["name_x"] = json!(["A & B", "x_2"]);
    let out = fit(s).unwrap();
    assert_eq!(out["names"], raw["names"]);
    assert_eq!(out["beta"], raw["beta"]);
    let tex = out["report"]["latex"].as_str().unwrap();
    assert!(tex.contains(r"A \& B") && tex.contains(r"x\_2"));
    assert_eq!(out["report"]["name_x"][3], "W_x_2");
    let mut s = recipe("stop_5_2");
    let last = fit(s.clone()).unwrap();
    assert_eq!(last["solver"]["status"], 1);
    assert_eq!(last["solver"]["converged"], false);
    assert!(last["solver"]["gradient_inf"].as_f64().unwrap().is_finite());
    assert!(last["warnings"]
        .as_array()
        .unwrap()
        .iter()
        .any(|v| v.as_str().unwrap().contains("provisional")));
    s["options"]["return_last"] = json!(false);
    assert!(fit(s).is_err());
}

#[test]
fn legacy_replay_checks_ordered_panel_inputs() {
    let panel = Dataset::from_geojson(fixture!("phase5-panel.geojson")).unwrap();
    let suite: Value = serde_json::from_slice(fixture!("spreg-boundaries.json")).unwrap();
    let mut spec = suite["cases"]["panel_canonical"]["spec"].clone();
    let fit = |s| Spec::parse(s)?.run(&panel, None);
    let original = fit(spec.clone()).unwrap();
    let o = spec["options"].as_object_mut().unwrap();
    o.remove("legacy_spectrum");
    o.remove("legacy_portable");
    o.insert("legacy_state".into(), original["legacy_state"].clone());
    let replay = fit(spec.clone()).unwrap();
    assert_eq!(replay["solver"]["source_checked"], true);
    assert_eq!(original["beta"], replay["beta"]);
    let mut changed = spec.clone();
    changed["x"] = json!(["a", "b"]);
    assert!(fit(changed).unwrap_err().contains("inputs changed"));
    spec["options"]["legacy_state"]
        .as_object_mut()
        .unwrap()
        .remove("source");
    assert_eq!(fit(spec).unwrap()["solver"]["source_checked"], false);
}
