//! Full-data Lloyd iterations. The difference of two squared distances
//! is affine, so one box corner certifies a winner for the whole box.
//! No sample or mini-batch replaces input rows.
use super::{index::Tree, initialize, squared, Rows, ITERATIONS, STARTS};

struct Partition {
    sums: Rows,
    sizes: Vec<usize>,
}

fn nearest(row: &[f64], centers: &Rows, mut mask: u32) -> (usize, f64) {
    let mut d = f64::INFINITY;
    let mut g = 0;
    while mask != 0 {
        let i = mask.trailing_zeros() as usize;
        mask &= mask - 1;
        let dist = squared(row, &centers[i]);
        if dist < d {
            d = dist;
            g = i;
        }
    }
    (g, d)
}

struct Points<'a> {
    tree: Tree,
    sums: Rows,
    rows: &'a Rows,
}

impl<'a> Points<'a> {
    fn new(rows: &'a Rows) -> Self {
        let tree = Tree::new((0..rows.len()).collect(), rows, &[]);
        let mut sums = vec![vec![0.; rows[0].len()]; tree.nodes.len()];
        for i in (1..tree.nodes.len()).rev() {
            if i < tree.leaves {
                for j in 0..rows[0].len() {
                    sums[i][j] = sums[2 * i][j] + sums[2 * i + 1][j];
                }
            } else {
                for &slot in &tree.order[tree.nodes[i].ids.clone()] {
                    for (s, v) in sums[i].iter_mut().zip(&rows[slot]) {
                        *s += v;
                    }
                }
            }
        }
        Self { tree, sums, rows }
    }
    fn assign(&self, index: usize, centers: &Rows, mask: u32, out: &mut Partition) {
        let node = &self.tree.nodes[index];
        let mut best = 0;
        let mut min = f64::INFINITY;
        let mut todo = mask;
        while todo != 0 {
            let i = todo.trailing_zeros() as usize;
            todo &= todo - 1;
            let dist = centers[i]
                .iter()
                .zip(&node.bounds)
                .map(|(&c, &(lo, hi))| (c - (lo + hi) * 0.5).powi(2))
                .sum::<f64>();
            if dist < min {
                min = dist;
                best = i;
            }
        }
        let mut keep = mask;
        let mut todo = mask ^ (1 << best);
        while todo != 0 {
            let i = todo.trailing_zeros() as usize;
            todo &= todo - 1;
            let (mut db, mut di) = (0., 0.);
            for ((&a, &b), &(lo, hi)) in centers[best].iter().zip(&centers[i]).zip(&node.bounds) {
                let corner = if b > a { hi } else { lo };
                db += (corner - a).powi(2);
                di += (corner - b).powi(2);
            }
            // Leave numerically ambiguous corners to the per-point
            // search, including exact bisectors with tied centers.
            let margin = 8. * f64::EPSILON * node.bounds.len() as f64 * (db + di);
            if db + margin < di {
                keep &= !(1 << i);
            }
        }
        if keep.is_power_of_two() {
            out.sizes[best] += node.ids.len();
            for (s, x) in out.sums[best].iter_mut().zip(&self.sums[index]) {
                *s += x;
            }
        } else if index < self.tree.leaves {
            self.assign(index * 2, centers, keep, out);
            self.assign(index * 2 + 1, centers, keep, out);
        } else {
            for &slot in &self.tree.order[node.ids.clone()] {
                let row = &self.rows[slot];
                let g = nearest(row, centers, keep).0;
                out.sizes[g] += 1;
                for (s, x) in out.sums[g].iter_mut().zip(row) {
                    *s += x;
                }
            }
        }
    }
}

pub(super) fn kmeans(rows: &Rows, k: usize, mut seed: u64) -> Result<Vec<usize>, String> {
    let points = Points::new(rows);
    let mut out = Partition {
        sums: vec![vec![0.; rows[0].len()]; k],
        sizes: vec![0; k],
    };
    let mut best = Vec::new();
    let mut minimum = f64::INFINITY;
    let mask = (1 << k) - 1;
    let mut labels = vec![0; rows.len()];
    for _ in 0..STARTS {
        let mut centers = initialize(rows, k, &mut seed)?;
        for _ in 0..ITERATIONS {
            out.sizes.fill(0);
            for s in &mut out.sums {
                s.fill(0.);
            }
            points.assign(1, &centers, mask, &mut out);
            if out.sizes.contains(&0) {
                break;
            }
            for (center, &n) in out.sums.iter_mut().zip(&out.sizes) {
                for x in center {
                    *x /= n as f64;
                }
            }
            if centers == out.sums {
                let mut sum = 0.;
                for (row, label) in rows.iter().zip(&mut labels) {
                    let (i, d) = nearest(row, &centers, mask);
                    *label = i;
                    sum += d;
                }
                if sum < minimum {
                    minimum = sum;
                    best.clone_from(&labels);
                }
                break;
            }
            std::mem::swap(&mut centers, &mut out.sums);
        }
    }
    if best.is_empty() {
        return Err("No nonempty converged K-Means partition".into());
    }
    Ok(best)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn box_filter_retains_same_assignments_as_linear_scan() {
        let rows: Rows = (0..4096)
            .map(|i| vec![(i % 64) as f64, (i / 64) as f64])
            .collect();
        let points = Points::new(&rows);
        for k in [2, 5, 20] {
            let centers: Rows = (0..k).map(|i| rows[i * 191].clone()).collect();
            let mut out = Partition {
                sums: vec![vec![0.; 2]; k],
                sizes: vec![0; k],
            };
            let mask = (1 << k) - 1;
            points.assign(1, &centers, mask, &mut out);
            let mut expected = vec![vec![0.; 2]; k];
            let mut counts = vec![0; k];
            for row in &rows {
                let g = nearest(row, &centers, mask).0;
                counts[g] += 1;
                for (s, x) in expected[g].iter_mut().zip(row) {
                    *s += x
                }
            }
            assert_eq!(out.sizes, counts);
            assert_eq!(out.sums, expected);
        }
    }
}
