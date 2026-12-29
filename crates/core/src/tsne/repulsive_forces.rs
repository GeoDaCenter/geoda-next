//! Inspect repulsive forces at fixed final coordinates. The same traversal
//! as the optimizer emits the cells that contributed to the focal row.
use super::{distance, scalar, Cell, Edges, Options, Point};
use serde_json::{json, Value};

fn cost(points: &[Point], adj: &Edges, z: f64) -> f64 {
    let log = scalar::Log::new();
    let eps = f32::MIN_POSITIVE as f64;
    let mut kl = 0.;
    for (i, row) in adj.iter().enumerate() {
        for &(j, p) in row {
            if p > 0. {
                let q = (1. / (1. + distance(&points[i], &points[j]))) / z;
                kl += p * log.eval((p + eps) / (q + eps));
            }
        }
    }
    kl
}

// Recover memberships in the same closed-child order as SplitTree::insert.
// The legacy tree can omit a child when two rounded boundaries leave a gap.
fn memberships(cells: &[Cell], points: &[Point], legacy: bool) -> Vec<Vec<usize>> {
    let mut slots = vec![vec![]; cells.len()];
    for (i, &p) in points.iter().enumerate() {
        let mut index = 0;
        loop {
            let cell = &cells[index];
            slots[index].push(i);
            let Some(start) = cell.children else { break };
            if legacy {
                let Some(next) = (start..start + 4).find(|&j| {
                    (0..2).all(|d| (p[d] - cells[j].center[d]).abs() <= cells[j].half[d])
                }) else {
                    break;
                };
                index = next;
            } else {
                index = start + cell.branch(p);
            }
        }
    }
    slots
}

pub(super) fn frozen(points: &[Point], adj: &Edges, opt: &Options, slot: usize) -> Value {
    let n = points.len();
    let mut cells = vec![];
    Cell::rebuild(&mut cells, points, opt.legacy_vp);
    let members = memberships(&cells, points, opt.legacy_vp);
    let mut exact = vec![[0.; 2]; n];
    let mut norm = 0.;
    for (i, p) in points.iter().enumerate() {
        for (j, r) in points.iter().enumerate() {
            if i == j {
                continue;
            }
            let q = 1. / (1. + distance(p, r));
            norm += q;
            for d in 0..2 {
                exact[i][d] += q * q * (p[d] - r[d]);
            }
        }
    }
    let exact_kl = cost(points, adj, norm);
    let mut attraction = [0.; 2];
    for &(j, p) in &adj[slot] {
        let r = 1. + distance(&points[slot], &points[j]);
        for d in 0..2 {
            attraction[d] += p / r * (points[slot][d] - points[j][d]);
        }
    }
    let gradient = |force: Point, z: f64| -> [f64; 2] {
        std::array::from_fn(|d| attraction[d] - force[d] / z)
    };
    let mut results = vec![];
    let mut angles = vec![0., 0.2, 0.5, 0.8, 1., opt.theta];
    angles.sort_by(f64::total_cmp);
    angles.dedup();
    for theta in angles {
        let mut boxes = vec![];
        let mut force = vec![[0.; 2]; n];
        let mut z = 0.;
        let mut terms = 0;
        for (i, p) in points.iter().enumerate() {
            cells[0].repulsion(
                &cells,
                *p,
                theta,
                true,
                opt.legacy_vp.then_some(i),
                &mut force[i],
                &mut z,
                &mut |cell, count| {
                    if count == 0 {
                        return;
                    }
                    terms += 1;
                    if i != slot {
                        return;
                    }
                    let index = cells.iter().position(|c| std::ptr::eq(c, cell)).unwrap();
                    let mut slots = members[index].clone();
                    if count < cell.count {
                        slots.retain(|&j| j != slot);
                    }
                    boxes.push(
                        json!({"center":cell.center,"half":cell.half,"mass":cell.mass,
                    "count":count,"leaf":cell.children.is_none(),"slots":slots}),
                    );
                },
            );
        }
        let mut error = 0.;
        for i in 0..n {
            for d in 0..2 {
                error += (force[i][d] / z - exact[i][d] / norm).powi(2);
            }
        }
        let kl = cost(points, adj, z);
        results.push(
            json!({"theta":theta,"z":z,"kl":kl,"terms":terms,"cells":boxes,"force":force[slot],
            "stepGradient":gradient(force[slot],z),"rms":(error/n as f64).sqrt()}),
        );
    }
    let mut edges = adj[slot].clone();
    edges.sort_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
    json!({"slot":slot,"theta":opt.theta,"edges":edges,"attraction":attraction,"angles":results,
        "mass":adj.iter().flatten().map(|(_,p)|p).sum::<f64>(),
        "exact":{"z":norm,"kl":exact_kl,"terms":n*(n-1),"force":exact[slot],
          "stepGradient":gradient(exact[slot],norm)}})
}
