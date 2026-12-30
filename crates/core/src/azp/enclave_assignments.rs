//! Enumerate assignments for a small Max-p classroom worksheet. This is
//! independent of the stochastic optimizer. Zero means unassigned.
use super::{squared_distance, Graph, Rows, SearchState};
use serde_json::{json, Value};
use std::collections::BTreeSet;

fn connected(start: usize, labels: &[usize], graph: &Graph) -> Vec<usize> {
    let mut queue = vec![start];
    let mut p = 0;
    while p < queue.len() {
        for &i in &graph[queue[p]] {
            if labels[i] == labels[start] && !queue.contains(&i) {
                queue.push(i);
            }
        }
        p += 1;
    }
    queue
}

pub(super) fn evaluate(
    core: &[usize],
    data: &Rows,
    graph: &Graph,
    work: &SearchState,
) -> Result<Value, String> {
    let n = data.len();
    let k = core.iter().max().copied().unwrap_or(0);
    if n > 32
        || core.len() != n
        || k < 2
        || k >= n
        || !core.contains(&0)
        || !(1..=k).all(|r| core.contains(&r))
    {
        return Err(
            "Use up to 32 rows, connected regions numbered 1 through p and 0 for unassigned areas."
                .into(),
        );
    }
    let mut base = core.to_owned();
    let mut forced = Vec::new();
    let mut free = Vec::new();
    let mut choices = Vec::new();
    let mut count = 1;
    let mut changing = BTreeSet::new();
    for i in 0..n {
        if core[i] != 0 {
            continue;
        }
        // A chain of enclaves can join a region without every member
        // touching it directly. Filter disconnected proposals afterwards.
        let targets: BTreeSet<_> = connected(i, core, graph)
            .iter()
            .flat_map(|&j| &graph[j])
            .map(|&j| core[j])
            .filter(|&r| r != 0)
            .collect();
        if targets.is_empty() {
            return Err("An unassigned component has no adjacent region.".into());
        }
        if targets.len() == 1 {
            base[i] = *targets.first().unwrap();
            forced.push(i);
        } else {
            count *= targets.len();
            if count > 128 {
                return Err("More than 128 combinations. Assign more areas first.".into());
            }
            changing.extend(targets.iter().copied());
            free.push(i);
            choices.push(targets.into_iter().collect::<Vec<_>>());
        }
    }
    let score = |labels: &[usize]| {
        let mut regions = Vec::new();
        let mut affected = 0.;
        let mut within = 0.;
        let mut valid = true;
        for r in 1..=k {
            let slots: Vec<_> = (0..n).filter(|&i| labels[i] == r).collect();
            let mut center = vec![0.; data[0].len()];
            for &i in &slots {
                for (c, v) in center.iter_mut().zip(&data[i]) {
                    *c += v / slots.len() as f64;
                }
            }
            let ss = slots.iter().map(|&i| squared_distance(&data[i], &center)).sum::<f64>();
            let sum = |values: &[f64]| slots.iter().filter_map(|&i| values.get(i)).sum::<f64>();
            let lower = sum(&work.values);
            let upper = sum(&work.upper_values);
            let reason = if connected(slots[0], labels, graph).len() != slots.len() {
                "Disconnected"
            } else if slots.len() < work.min_size {
                "Too few areas"
            } else if slots.len() > work.max_size {
                "Too many areas"
            } else if lower < work.floor {
                "Below minimum"
            } else if upper > work.ceiling {
                "Above maximum"
            } else {
                ""
            };
            valid &= reason.is_empty();
            if changing.contains(&r) {
                affected += ss;
            }
            within += ss;
            regions.push(json!({"ss":ss,"lower":lower,"upper":upper,"reason":reason}));
        }
        (
            within,
            valid,
            json!({"labels":labels,"regions":regions,"affected":affected,"within":within,"valid":valid}),
        )
    };
    let mut plans = Vec::new();
    let mut best = None;
    let mut min = f64::INFINITY;
    for num in 0..count {
        let mut labels = base.clone();
        let mut m = num;
        for (&i, opts) in free.iter().zip(&choices).rev() {
            labels[i] = opts[m % opts.len()];
            m /= opts.len();
        }
        let (loss, valid, plan) = score(&labels);
        if valid && loss < min {
            min = loss;
            best = Some(num);
        }
        plans.push(plan);
    }
    Ok(
        json!({"base":score(&base).2,"forced":forced,"free":free,"changing":changing,"plans":plans,"best":best}),
    )
}
