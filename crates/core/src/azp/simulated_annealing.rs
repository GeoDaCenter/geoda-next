//! Reproduce the serial GeoDa 1.x AZP-SA path. Candidate membership
//! order matters because accepted moves change the next random draw.
//! The ordinary large-data search and Max-p keep their existing path.
use super::{squared_distance, Graph, Options, Random, Region, Rows, SearchState, Solution};
use serde_json::{json, Value};

// Copy construction of a Boost 1.90 unordered_map allocates for its
// actual size. Assignment to a surviving map retains its capacity.
// Insertion prepends inside each bucket, so copying is not a blind clone.
fn copied(region: &Region, data: &Rows, work: &SearchState, min: usize) -> Region {
    let mut out = Region::new(data[0].len());
    let size = super::BUCKETS
        .iter()
        .copied()
        .find(|&n| n >= region.len.max(min))
        .unwrap();
    out.buckets = vec![vec![]; size];
    out.groups = vec![size / 64];
    out.counts = vec![0; size / 64 + 1];
    out.counts[size / 64] = 1;
    for i in visit(region) {
        out.add(i, data, false, work);
    }
    out
}

fn visit(region: &Region) -> impl Iterator<Item = usize> + '_ {
    region.groups.iter().flat_map(|&g| {
        region
            .buckets
            .iter()
            .skip(64 * g)
            .take(64)
            .flatten()
            .copied()
    })
}

pub(super) fn copy_regions(
    s: &mut Solution,
    graph: &Graph,
    data: &Rows,
    work: &mut SearchState,
) -> Result<(), String> {
    work.spend(data.len())?;
    for rid in 0..s.regions.len() {
        s.regions[rid] = copied(&s.regions[rid], data, work, 0);
        s.index_boundary(rid, graph);
    }
    Ok(())
}

fn cost(region: &Region, data: &Rows) -> f64 {
    let mut center = vec![0.; data[0].len()];
    for i in visit(region) {
        for (m, x) in center.iter_mut().zip(&data[i]) {
            *m += x;
        }
    }
    for m in &mut center {
        *m /= region.len as f64;
    }
    visit(region).map(|i| squared_distance(&data[i], &center)).sum()
}
fn objective(s: &Solution, data: &Rows) -> Vec<f64> {
    s.regions.iter().map(|g| cost(g, data)).collect()
}

// Fingerprint the decisions and integer RNG draws in order. This keeps
// trace memory bounded regardless of the number of trial moves.
struct Journal {
    signature: u64,
    direct: usize,
    tests: usize,
    accepted: usize,
    proposal: Option<Value>,
}
impl Journal {
    fn new() -> Self {
        Self {
            signature: 14695981039346656037,
            direct: 0,
            tests: 0,
            accepted: 0,
            proposal: None,
        }
    }
    fn log(&mut self, event: u64, from: usize, slot: usize, to: usize, draw: f64) {
        match event {
            1 => self.direct += 1,
            2 => {
                self.tests += 1;
                self.accepted += 1
            }
            3 => self.tests += 1,
            _ => {}
        }
        for code in [
            event,
            from as u64,
            slot as u64,
            to as u64,
            (draw * 9007199254740992.) as u64,
        ] {
            self.signature = (self.signature ^ code).wrapping_mul(1099511628211);
        }
    }
}

fn local(
    mut s: Solution,
    data: &Rows,
    graph: &Graph,
    rng: &mut Random,
    temp: f64,
    work: &mut SearchState,
    log: &mut Journal,
) -> Result<Solution, String> {
    work.spend(data.len())?;
    let mut costs = objective(&s, data);
    let mut best = s.clone();
    let mut ties = 0;
    log.log(4, 0, 0, 0, 0.);
    loop {
        let mut order: Vec<_> = (0..s.regions.len()).collect();
        let mut improved = false;
        while !order.is_empty() {
            let r = order.remove(rng.index(order.len()));
            improved = false;
            while s.regions[r].len > 1 {
                let mut selected = None;
                'slots: for i in s.regions[r].candidates() {
                    work.spend(graph[i].len() + 1)?;
                    for dest in s.destinations(i, graph, work) {
                        if !s.removable(i, graph, work)? {
                            continue;
                        }
                        work.spend(s.regions[r].len + s.regions[dest].len + s.regions.len())?;
                        // ObjectiveFunction::TrySwapSA scores two fresh maps.
                        // Parentheses and iteration order affect exact ties.
                        let mut a = copied(&s.regions[r], data, work, 0);
                        a.remove(i, data, work);
                        let mut b = copied(&s.regions[dest], data, work, 0);
                        b.add(i, data, false, work);
                        let ca = cost(&a, data);
                        let cb = cost(&b, data);
                        let obj = costs.iter().sum::<f64>() + (ca + cb - costs[r] - costs[dest]);
                        let gain = obj <= best.ss;
                        if gain {
                            log.log(1, r, i, dest, 0.);
                        } else {
                            let draw = rng.unit();
                            let delta = obj - s.ss;
                            let p = libm::exp(-delta * data.len() as f64 / (s.ss * temp));
                            let accepted = p > draw;
                            log.log(if accepted { 2 } else { 3 }, r, i, dest, draw);
                            if work.trace.is_some() && log.proposal.is_none() && delta > 0. {
                                log.proposal = Some(
                                    json!({"slot":i,"from":r+1,"to":dest+1,"current":s.ss,"delta":delta,"draw":draw,"probability":p}),
                                );
                            }
                            if !accepted {
                                continue;
                            }
                        }
                        selected = Some((i, dest, gain, a, b, ca, cb, obj));
                        break 'slots;
                    }
                }
                let Some((i, dest, gain, a, b, ca, cb, obj)) = selected else {
                    break;
                };
                if gain {
                    // TrySwapSA assigns the copies but keeps their cached SS.
                    let source = copied(&a, data, work, s.regions[r].buckets.len());
                    let target = copied(&b, data, work, s.regions[dest].buckets.len());
                    s.relocate(i, dest, data, graph, false, work)?;
                    s.regions[r] = source;
                    s.regions[dest] = target;
                    s.index_boundary(r, graph);
                    s.index_boundary(dest, graph);
                    costs[r] = ca;
                    costs[dest] = cb;
                    s.ss = obj;
                    improved = true;
                } else {
                    // MakeMove edits in place, then recalculates both SS.
                    s.relocate(i, dest, data, graph, false, work)?;
                    costs[r] = cost(&s.regions[r], data);
                    costs[dest] = cost(&s.regions[dest], data);
                    s.ss = costs.iter().sum();
                }
                if gain || s.ss < best.ss {
                    ties = if s.ss == best.ss { ties + 1 } else { 0 };
                    if ties > data.len() * s.regions.len() {
                        return Err("Too many tied AZP moves. Use the standard search.".into());
                    }
                    work.spend(data.len())?;
                    best.clone_from(&s);
                }
            }
        }
        // The legacy control flag is reset on entry to each region.
        if !improved {
            break;
        }
    }
    log.log(5, 0, 0, 0, 0.);
    // Save and restore via nested map copy construction.
    copy_regions(&mut best, graph, data, work)?;
    copy_regions(&mut best, graph, data, work)?;
    Ok(best)
}

pub(super) fn run(
    mut s: Solution,
    data: &Rows,
    graph: &Graph,
    o: &Options,
    rng: &mut Random,
    work: &mut SearchState,
) -> Result<Solution, String> {
    s.ss = objective(&s, data).iter().sum();
    let mut optimum = s.clone();
    let mut temp = 1.;
    let mut stale = 0;
    while stale < 3 {
        let before = s.ss;
        let mut journal = Journal::new();
        for _ in 0..o.iterations {
            s = local(s, data, graph, rng, temp, work, &mut journal)?;
            if s.ss < optimum.ss {
                work.spend(data.len())?;
                optimum.clone_from(&s);
            }
        }
        stale = if s.ss < before { 0 } else { stale + 1 };
        if let Some(t) = work.trace.as_mut() {
            t.record(
                json!({"temperature":temp,"before":before,"wss":s.ss,"counter":stale,
                "proposal":journal.proposal,"audit":{"direct":journal.direct,"tests":journal.tests,
                "accepted":journal.accepted,"signature":format!("{:016x}",journal.signature)}}),
            );
        }
        temp *= o.cooling;
    }
    Ok(optimum)
}
