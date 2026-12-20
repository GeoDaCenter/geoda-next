//! Directed probabilities before t-SNE symmetrization. Also evaluate
//! Vol II §4.2's squared Gaussian on all non-focal observations. The
//! latter is a separate illustration and never enters the optimizer.
use super::{conditional, distance, scalar};
use serde_json::{json, Value};

fn entropy(p: &[f64], log: &scalar::Log) -> f64 {
    -p.iter()
        .filter(|&&a| a > 0.)
        .map(|&a| a * log.eval(a))
        .sum::<f64>()
}

// Entropy is nonnegative. The optimizer's scalar approximation is only
// defined for nonpositive exponential arguments.
fn distribution(p: &[f64], log: &scalar::Log) -> Value {
    let h = entropy(p, log);
    json!({"nats":h,"bits":h/std::f64::consts::LN_2,
           "power":libm::exp(h*std::f64::consts::LN_2),"effective":libm::exp(h)})
}

fn examples(log: &scalar::Log) -> Value {
    let probs = [
        [0.25; 4],
        [0.125, 0.125, 0.25, 0.5],
        [0.125, 0.125, 0.125, 0.625],
    ];
    let mut examples = vec![];
    for row in &probs {
        let mut v = distribution(row, log);
        v["values"] = json!(row);
        let divergence = probs
            .iter()
            .map(|other| {
                row.iter()
                    .zip(other)
                    .map(|(&p, &q)| p * log.eval(p / q))
                    .sum::<f64>()
            })
            .collect::<Vec<_>>();
        v["kl"] = json!(divergence);
        examples.push(v);
    }
    json!(examples)
}

fn describe(
    row: &[(usize, f64)],
    p: &[f64],
    beta: f64,
    log: &scalar::Log,
) -> Value {
    let mut v = distribution(p, log);
    v["beta"] = json!(beta);
    v["rows"] = json!(row
        .iter()
        .zip(p)
        .map(|(&(slot, d), &prob)| json!([slot, d, prob]))
        .collect::<Vec<_>>());
    v
}

pub(super) fn report(
    data: &[Vec<f64>],
    i: usize,
    row: &[(usize, f64)],
    p: &[f64],
    beta: f64,
    target: f64,
) -> Value {
    let (exp, log) = (scalar::Exp::new(), scalar::Log::new());
    let mut all = data
        .iter()
        .enumerate()
        .filter(|(j, _)| *j != i)
        .map(|(j, x)| (j, distance(&data[i], x)))
        .collect::<Vec<_>>();
    all.sort_unstable_by(|a, b| a.1.total_cmp(&b.1).then(a.0.cmp(&b.0)));
    let mut result = json!({"examples":examples(&log),"target":target,
        "input":describe(row,p,beta,&log)});
    match conditional(&exp, &log, &all, target) {
        Ok((p, b)) => result["gaussian"] = describe(&all, &p, b, &log),
        Err(message) => result["unavailable"] = json!(message),
    }
    result
}

#[test]
fn nats_are_not_bits() {
    let e = examples(&scalar::Log::new());
    for (i, expected) in [2.614, 2.318, 2.105].iter().enumerate() {
        assert!((e[i]["power"].as_f64().unwrap() - expected).abs() < 0.001);
    }
    assert!((e[0]["effective"].as_f64().unwrap() - 4.).abs() < 1e-12);
    assert_ne!(e[0]["kl"][2], e[2]["kl"][0]);
}
