//! Scale and numerical checks for the public model-dispatch path.
use geoda_plot_core::{csv, dataset::Dataset, study::Spec};
use serde_json::{json, Value};
use std::{fmt::Write, time::Instant};

#[test]
fn chicago_legacy_partitions() {
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap();
    let old: Value = serde_json::from_slice(include_bytes!(
        "../../../tests/reference/chicago-legacy.json"
    ))
    .unwrap();
    for model in ["kmeans", "ward"] {
        let result =
            Spec::parse(json!({"model":model,"x":["unemprt","lt_high"],"k":3,"seed":12345}))
                .unwrap()
                .run(&ds, None)
                .unwrap();
        assert_eq!(ds.keys.len(), 77);
        for i in 0..77 {
            for j in 0..i {
                assert_eq!(
                    old[model][i] == old[model][j],
                    result["labels"][i] == result["labels"][j],
                    "{model} labels at {i},{j}"
                );
            }
        }
    }
}

#[test]
fn hundred_thousand_full_rows() {
    const N: usize = 100_000;
    // 32-bit deterministic arithmetic, reproducible in JS via Math.imul.
    let mut seed = 12345u32;
    let mut draw = || {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        seed >> 8
    };
    let mut input = String::from("x,y\n");
    for _ in 0..N {
        writeln!(input, "{},{}", draw(), draw()).unwrap();
    }
    let output = std::env::var_os("GEODA_CLUSTER_OUTPUT").map(std::path::PathBuf::from);
    if let Some(dir) = &output {
        std::fs::write(dir.join("cluster.csv"), &input).unwrap();
    }
    let ds = csv::read(input.as_bytes(), &Default::default()).unwrap();
    assert_eq!(ds.keys.len(), N);
    for model in ["ward", "kmeans", "lowess"] {
        let start = Instant::now();
        let spec = Spec::parse(json!({"model":model,"x":["x","y"],"k":3,"seed":12345})).unwrap();
        let result = spec.run(&ds, None).unwrap();
        let ms = start.elapsed().as_secs_f64() * 1e3;
        if let Some(dir) = &output {
            let bytes = serde_json::to_vec(&(ms, &result)).unwrap();
            std::fs::write(dir.join(format!("{model}.json")), bytes).unwrap();
        }
        if model == "lowess" {
            let fits = result.as_array().unwrap();
            assert_eq!(fits.len(), N);
            assert!(fits.iter().all(|v| v.as_f64().unwrap().is_finite()));
            println!(
                "{}",
                json!({"model":model,"rows":N,"ms":ms,"mid":fits[N/2]})
            );
            continue;
        }
        let labels = result["labels"].as_array().unwrap();
        assert_eq!(labels.len(), N);
        let mut sizes = [0; 3];
        for g in labels {
            sizes[g.as_u64().unwrap() as usize - 1] += 1;
        }
        assert!(sizes.iter().all(|&n| n > 0));
        assert_eq!(result["sizes"], json!(sizes));
        let total = result["total"].as_f64().unwrap();
        let within = result["within"].as_f64().unwrap();
        assert!((total - 2. * (N - 1) as f64).abs() < 1e-6);
        assert!(within > 0. && within < 0.5 * total);
        let tree = result["merges"].as_array().unwrap();
        if model == "ward" {
            assert_eq!(tree.len(), N - 1);
            let mut masses = vec![1; N];
            let mut last = 0.;
            let mut sse = 0.;
            for (step, edge) in tree.iter().enumerate() {
                let a = edge[0].as_u64().unwrap() as usize;
                let b = edge[1].as_u64().unwrap() as usize;
                assert!(a < b && masses[a] > 0 && masses[b] > 0);
                masses.push(masses[a] + masses[b]);
                masses[a] = 0;
                masses[b] = 0;
                let cost = edge[2].as_f64().unwrap();
                assert!(cost >= last - 1e-12);
                last = cost;
                sse += cost / 2.;
                if step == N - 4 {
                    assert!((sse - within).abs() < 1e-6);
                }
            }
            assert_eq!(*masses.last().unwrap(), N);
            assert!((sse - total).abs() < 1e-6);
        } else {
            assert!(tree.is_empty());
            assert_eq!(result["starts"], 150);
            // Independent assignment check in original units.
            let x = ds.numeric("x");
            let y = ds.numeric("y");
            let ss = |v: &[f64]| {
                let mean = v.iter().sum::<f64>() / N as f64;
                v.iter().map(|z| (z - mean).powi(2)).sum::<f64>()
            };
            let (sx, sy) = (ss(&x), ss(&y));
            let centers = result["centers"].as_array().unwrap();
            for (i, label) in labels.iter().enumerate() {
                let d = |g: usize| {
                    (centers[g][0].as_f64().unwrap() - x[i]).powi(2) / sx
                        + (centers[g][1].as_f64().unwrap() - y[i]).powi(2) / sy
                };
                let chosen = d(label.as_u64().unwrap() as usize - 1);
                assert!((0..3).all(|g| chosen <= d(g) + 1e-16));
            }
        }
        println!(
            "{}",
            json!({"model":model,"rows":N,"ms":ms,"sizes":sizes,"within":within,"merges":tree.len()})
        );
    }
}
