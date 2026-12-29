//! Chapter 6. Show the actual allocation and update passes of the fitted
//! partition. Keep seed numbering stable when the final legend is reordered.
use super::{json, means, squared, Rows, Value};

pub(super) fn from_seeds(rows: &Rows, seeds: &[usize]) -> Result<Vec<usize>, String> {
    if seeds
        .iter()
        .enumerate()
        .any(|(i, &slot)| slot >= rows.len() || seeds[..i].iter().any(|&p| rows[p] == rows[slot]))
    {
        return Err("Select distinct seed rows with different values.".into());
    }
    Ok(rows
        .iter()
        .map(|row| {
            (0..seeds.len())
                .min_by(|&a, &b| {
                    squared(row, &rows[seeds[a]]).total_cmp(&squared(row, &rows[seeds[b]]))
                })
                .unwrap()
        })
        .collect())
}

pub(super) fn summary(
    rows: &Rows,
    seeds: &[usize],
    history: &[Vec<usize>],
    manual: bool,
    total: f64,
) -> Value {
    let k = seeds.len();
    let mut centers = seeds.iter().map(|&p| rows[p].clone()).collect::<Rows>();
    let mut draws = Vec::new();
    if !manual {
        for (j, &chosen) in seeds.iter().enumerate() {
            // Probability of one candidate draw. GeoDa samples several
            // candidates and keeps the one giving the smallest potential.
            let costs = rows
                .iter()
                .map(|row| {
                    if j == 0 {
                        1.
                    } else {
                        centers[..j]
                            .iter()
                            .map(|v| squared(row, v))
                            .fold(f64::INFINITY, f64::min)
                    }
                })
                .collect::<Vec<_>>();
            let weight = costs.iter().sum::<f64>();
            let probabilities = costs.iter().map(|v| v / weight).collect::<Vec<_>>();
            draws.push(json!({"chosen":chosen,"probabilities":probabilities,"draws":if j==0{1}else{2+libm::log(k as f64) as usize}}));
        }
    }
    let mut steps = vec![];
    for (step, labels) in history.iter().enumerate() {
        let distances: Rows = rows
            .iter()
            .map(|row| centers.iter().map(|v| squared(row, v).sqrt()).collect())
            .collect();
        let (updated, sizes) = means(rows, labels, k);
        let mut groups = vec![0.; k];
        let errors = rows
            .iter()
            .zip(labels)
            .map(|(row, &g)| {
                let ss = squared(row, &updated[g]);
                groups[g] += ss;
                ss
            })
            .collect::<Vec<_>>();
        let within = groups.iter().sum::<f64>();
        let moved = (0..rows.len())
            .filter(|&i| step > 0 && labels[i] != history[step - 1][i])
            .collect::<Vec<_>>();
        steps.push(
            json!({"centers":centers,"next":updated,"distances":distances,"moved":moved,
            "sizes":sizes,"labels":labels,"errors":errors,"groups":groups,
            "within":within,"ratio":1.-within/total}),
        );
        centers = updated;
    }
    let center = means(rows, &vec![0; rows.len()], 1).0.remove(0);
    json!({"seeds":seeds,"draws":draws,"rows":rows,"mean":center,"steps":steps})
}
