//! FastCLARA resamples a dense m×m submatrix only. FastCLARANS keeps
//! n assignments and evaluates each proposed swap directly from the rows.
use super::{fit, lab, Config, Distance, Sampler};
use serde_json::{json, Value};

fn draw(rng: &mut Sampler, n: usize, m: usize) -> Vec<usize> {
    let mut used = vec![false; n];
    let mut out = Vec::with_capacity(m);
    while out.len() < m {
        let i = rng.below(n);
        if !used[i] {
            used[i] = true;
            out.push(i);
        }
    }
    out
}

// Preserve the draw order and refill policy of GeoDa's PAMUtils::randomSample.
fn sample(rng: &mut Sampler, n: usize, m: usize, previous: &[usize]) -> Vec<usize> {
    if previous.is_empty() {
        return draw(rng, n, m);
    }
    let mut out = previous.to_vec();
    let mut seen = vec![false; n];
    for &i in previous {
        seen[i] = true;
    }
    for size in [m - previous.len(), m] {
        for i in draw(rng, n, size) {
            if !seen[i] {
                seen[i] = true;
                out.push(i);
            }
            if out.len() == m {
                return out;
            }
        }
    }
    out
}
pub(super) type State = Vec<(usize, f64, f64)>;
pub(super) fn assign(n: usize, d: &Distance<'_>, centers: &[usize]) -> State {
    (0..n)
        .map(|i| {
            let mut best = (0, f64::INFINITY, f64::INFINITY);
            for (j, &m) in centers.iter().enumerate() {
                let v = d(i, m);
                if v < best.1 {
                    best = (j, v, best.1);
                } else {
                    best.2 = best.2.min(v);
                }
            }
            best
        })
        .collect()
}
type Outcome = (Vec<usize>, usize, Value);
fn clara(
    c: &Config,
    n: usize,
    d: &Distance<'_>,
    rng: &mut Sampler,
    count: usize,
) -> Result<Outcome, String> {
    let raw = c.sampling.unwrap_or_else(|| {
        if n <= 100 {
            (40 + 2 * c.k).min(n) as f64
        } else {
            (80 + 4 * c.k).min(n) as f64
        }
    });
    let m = if raw <= 1. {
        (raw * n as f64).floor() as usize
    } else if raw.fract() == 0. {
        raw as usize
    } else {
        0
    };
    if m < 3 * c.k || m > n {
        return Err(
            "CLARA requires at least 3 × k sampled observations, up to the number of rows.".into(),
        );
    }
    if (m as u64).pow(2) * (count * (c.k + c.iterations)) as u64 > 800_000_000 {
        return Err("Reduce sample size, sample count, or PAM iterations.".into());
    }
    let keep = c.keep_medoids.unwrap_or(true);
    let mut initializer = Sampler::new(c.seed.unwrap_or(123456789));
    let mut centers = vec![];
    let mut best = f64::INFINITY;
    let mut swaps = 0;
    let mut scores = vec![];
    for _ in 0..count {
        let ids = sample(rng, n, m, if keep { &centers } else { &[] });
        let sub = ids
            .iter()
            .map(|&i| ids.iter().map(|&j| d(i, j)).collect())
            .collect::<Vec<Vec<_>>>();
        let init = match c.initialization.as_deref() {
            Some("lab") => Some(lab(&sub, c.k, &mut initializer)?),
            Some("build") | None => None,
            _ => return Err("Select LAB or BUILD initialization.".into()),
        };
        let (reps, _, changes) = fit(&sub, c.k, c.iterations, c.fast_swap == "on", init)?;
        let slots = reps.iter().map(|&i| ids[i]).collect::<Vec<_>>();
        let full = assign(n, d, &slots);
        let cost = full.iter().map(|x| x.1).sum::<f64>();
        scores.push(cost);
        if cost < best {
            best = cost;
            centers = slots;
            swaps = changes;
        }
    }
    Ok((
        centers,
        swaps,
        json!({"method":"clara","sampleSize":m,"samples":count,"keepMedoids":keep,"scores":scores}),
    ))
}

// Preserve both cached ranks in GeoDa's FastAssignment search. Replacing
// a primary while keeping its rank carries forward the old second distance.
// Final labels and distances always use a fresh all-medoid evaluation.
fn ranking(
    i: usize,
    d: &Distance<'_>,
    medoids: &[usize],
    known: Option<(usize, f64)>,
) -> (usize, f64, usize, f64) {
    let (mut first, mut v) = known.unwrap_or((usize::MAX, f64::INFINITY));
    let (mut second, mut w) = (usize::MAX, f64::INFINITY);
    for (g, &m) in medoids.iter().enumerate() {
        if known.is_some_and(|(k, _)| k == g) {
            continue;
        }
        let dist = d(i, m);
        if i == m || dist < v {
            (second, w) = (first, v);
            (first, v) = (g, dist);
        } else if dist < w {
            (second, w) = (g, dist);
        }
    }
    (first, v, second, w)
}

fn clarans(
    c: &Config,
    n: usize,
    d: &Distance<'_>,
    rng: &mut Sampler,
    count: usize,
) -> Result<Outcome, String> {
    let rate = c.sampling.unwrap_or(0.025);
    if !(rate > 0. && rate <= 1.)
        || n <= c.k
        || c.initialization.is_some()
        || c.keep_medoids.is_some()
    {
        return Err(
            "CLARANS needs a positive sample rate up to 1, k < n and random initialization.".into(),
        );
    }
    let retries = (rate * (n - c.k) as f64).ceil() as usize;
    let mut choices = (0..n).collect::<Vec<_>>();
    let mut best = f64::INFINITY;
    let mut centers = vec![];
    let mut swaps = 0;
    let mut scores = vec![];
    let mut budget = 800_000_000u64;
    // GeoDa caches candidate exclusions on first lookup, keeping the cache
    // with the corresponding current/best search object across swaps.
    let (mut exclusion, mut winner) = (Vec::<usize>::new(), Vec::new());
    for _ in 0..count {
        let mut medoids = draw(rng, n, c.k);
        let mut state = (0..n)
            .map(|i| ranking(i, d, &medoids, None))
            .collect::<Vec<_>>();
        let mut score = state.iter().map(|x| x.1).sum::<f64>();
        let mut j = 1;
        let mut changes = 0;
        let mut costs = vec![0.; c.k];
        while j < retries {
            budget = budget
                .checked_sub((n * c.k) as u64)
                .ok_or("Reduce CLARANS iterations or the sample rate.")?;
            let mut h = 0;
            for i in 0..n {
                choices.swap(i, i + rng.below(n - i));
                h = choices[i];
                if state[h].1 > 0. || state[h].3 == 0. {
                    break;
                }
                if exclusion.is_empty() {
                    exclusion = medoids.clone();
                }
                if !exclusion.contains(&h) {
                    break;
                }
            }
            if state[h].3 == 0. {
                j += 1;
                continue;
            }
            costs.fill(0.);
            // Match GeoDa FastAssignment's search score, which omits the new
            // medoid's own distance change. Recompute reported fit separately.
            for (i, &(current, first, _, second)) in state.iter().enumerate() {
                if i == h {
                    continue;
                }
                let v = d(i, h);
                costs[current] += v.min(second) - first;
                if v < first {
                    for (g, cost) in costs.iter_mut().enumerate() {
                        if g != current {
                            *cost += v - first;
                        }
                    }
                }
            }
            let (id, &delta) = costs
                .iter()
                .enumerate()
                .min_by(|a, b| a.1.total_cmp(b.1))
                .unwrap();
            if delta >= -1e-12 * score {
                j += 1;
                continue;
            }
            score += delta;
            medoids[id] = h;
            for (i, item) in state.iter_mut().enumerate() {
                let (g, first, next, second) = *item;
                let v = d(i, h);
                *item = if i == h {
                    ranking(i, d, &medoids, Some((id, 0.)))
                } else if g == id {
                    if v < second {
                        (id, v, g, second)
                    } else {
                        ranking(i, d, &medoids, Some((id, v)))
                    }
                } else if v < first {
                    (id, v, g, first)
                } else if id != next && second <= v {
                    *item
                } else {
                    ranking(i, d, &medoids, Some((g, first)))
                };
            }
            changes += 1;
            j = 1;
        }
        scores.push(score);
        if score < best {
            std::mem::swap(&mut winner, &mut exclusion);
            best = score;
            centers = medoids;
            swaps = changes;
        }
    }
    Ok((
        centers,
        swaps,
        json!({"method":"clarans","rate":rate,"samples":count,"retries":retries,"scores":scores}),
    ))
}
pub(super) fn run(c: &Config, n: usize, d: &Distance<'_>) -> Result<Outcome, String> {
    let mut rng = Sampler::new(c.seed.unwrap_or(123456789));
    let use_clara = c.method.as_deref() == Some("clara");
    let samples = c.samples.unwrap_or(if use_clara {
        if n <= 100 {
            5
        } else {
            10
        }
    } else {
        2
    });
    if !(1..=100).contains(&samples) {
        return Err("Choose 1–100 samples or iterations.".into());
    }
    if use_clara {
        clara(c, n, d, &mut rng, samples)
    } else {
        clarans(c, n, d, &mut rng, samples)
    }
}
