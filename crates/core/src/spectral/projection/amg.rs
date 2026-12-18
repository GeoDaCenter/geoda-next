//! Multilevel correction for the low end of a sparse normalized Laplacian.
//! Aggregates only precondition the residual. Ritz values and stopping tests
//! always use the original graph, including every weak inter-region edge.
use super::{combine, dot, eigen, extend, subtract, Graph, Neighbors, Rows};

struct Coarse {
    edges: Neighbors,
    diagonal: Vec<f64>,
    next: Link,
}
type Link = Option<(Vec<usize>, Box<Coarse>)>;

fn diagonal(g: &Neighbors) -> Vec<f64> {
    g.iter()
        .map(|row| row.iter().map(|p| p.1).sum::<f64>().max(0.5))
        .collect()
}

fn hierarchy(g: &Neighbors, depth: usize) -> Link {
    let n = g.len();
    if n <= 64 || depth == 0 {
        return None;
    }
    let none = usize::MAX;
    let mut id = vec![none; n];
    let mut count = 0;
    // Independent seeds, then attach leftover vertices by strongest edge.
    for (i, row) in g.iter().enumerate() {
        if id[i] != none || row.iter().any(|p| id[p.0] != none) {
            continue;
        }
        id[i] = count;
        for &(j, _) in row {
            id[j] = count;
        }
        count += 1;
    }
    for (i, row) in g.iter().enumerate() {
        if id[i] != none {
            continue;
        }
        let &(j, _) = row
            .iter()
            .filter(|p| id[p.0] != none)
            .max_by(|a, b| a.1.total_cmp(&b.1))?;
        id[i] = id[j];
    }
    if count * 2 > n {
        return None;
    }
    let mut rows = vec![Vec::new(); count];
    for (i, row) in g.iter().enumerate() {
        let a = id[i];
        for &(j, w) in row {
            let b = id[j];
            if a != b {
                rows[a].push((b, w));
            }
        }
    }
    for row in &mut rows {
        row.sort_unstable_by_key(|x| x.0);
        row.dedup_by(|u, v| {
            if u.0 == v.0 {
                v.1 += u.1;
                true
            } else {
                false
            }
        });
        row.shrink_to_fit();
    }
    if rows.iter().map(Vec::len).sum::<usize>() * 2 > g.iter().map(Vec::len).sum::<usize>() {
        return None;
    }
    Some((
        id,
        Box::new(Coarse {
            diagonal: diagonal(&rows),
            next: hierarchy(&rows, depth - 1),
            edges: rows,
        }),
    ))
}

// Symmetric Gauss–Seidel smoothing and a V-cycle on the combinatorial
// Laplacian. Two triangular solves bracket the coarse correction.
fn cycle(g: &Neighbors, d: &[f64], next: &Link, rhs: &[f64]) -> Vec<f64> {
    let n = g.len();
    let mut x = vec![0.; n];
    let sweeps = if next.is_none() && n <= 64 { 24 } else { 1 };
    for _ in 0..sweeps {
        for i in 0..n {
            x[i] = (rhs[i] + g[i].iter().map(|&(j, w)| w * x[j]).sum::<f64>()) / d[i];
        }
    }
    if let Some((id, coarse)) = next {
        let mut r = vec![0.; coarse.edges.len()];
        for (i, row) in g.iter().enumerate() {
            r[id[i]] += rhs[i] - d[i] * x[i] + row.iter().map(|&(j, w)| w * x[j]).sum::<f64>();
        }
        let c = cycle(&coarse.edges, &coarse.diagonal, &coarse.next, &r);
        for (i, v) in x.iter_mut().enumerate() {
            *v += c[id[i]];
        }
    }
    for _ in 0..sweeps {
        for i in (0..n).rev() {
            x[i] = (rhs[i] + g[i].iter().map(|&(j, w)| w * x[j]).sum::<f64>()) / d[i];
        }
    }
    x
}

// Locally optimal block iteration. Keep two extra directions to separate
// close eigenvalues at the cutoff. Deflate the known component indicators.
pub(super) fn solve(
    graph: &Graph,
    g: &Neighbors,
    inv: &[f64],
    null: &Rows,
    wanted: usize,
) -> Result<(Vec<f64>, Rows), String> {
    let n = g.len();
    let block = wanted + 2;
    let entries = g.iter().map(Vec::len).sum::<usize>() as u64;
    let mut seed = 0xada475b51c459d3b;
    let mut q = Rows::new();
    let d = diagonal(g);
    let tree = hierarchy(g, 10);
    let mut work = 0;
    for _ in 0..180 {
        work += block as u64 * (entries * 8 + (n * block * 18) as u64);
        if work > 15_000_000_000u64 {
            break;
        }
        while q.len() < block {
            extend(&mut q, null, vec![0.; n], &mut seed)?;
        }
        let mut small = vec![vec![0.; q.len()]; q.len()];
        for (i, v) in q.iter().enumerate() {
            let a = graph.apply(inv, v);
            for j in 0..=i {
                small[i][j] = dot(&q[j], &a);
                small[j][i] = small[i][j];
            }
        }
        let (lambda, rotation) = eigen::smallest(small, block)?;
        let mut x = Rows::new();
        let mut directions = Rows::new();
        let mut updates = Rows::new();
        let mut residual = 0.0f64;
        for (i, &l) in lambda.iter().enumerate() {
            let v = combine(&q, &rotation, i);
            let mut r = graph.apply(inv, &v);
            subtract(&mut r, &v, l);
            let error = dot(&r, &r).sqrt();
            if !error.is_finite() {
                return Err("Invalid large spectral residual".into());
            }
            if i < wanted {
                residual = residual.max(error);
            }
            if error > 1e-12 {
                for (v, &a) in r.iter_mut().zip(inv) {
                    *v /= a;
                }
                let mut p = cycle(g, &d, &tree, &r);
                for (v, &a) in p.iter_mut().zip(inv) {
                    *v /= a;
                }
                updates.push(p);
            }
            if q.len() > block {
                let p = combine(&q[block..], &rotation[block..], i);
                if dot(&p, &p) > 1e-24 {
                    directions.push(p);
                }
            }
            x.push(v);
        }
        if residual < 1e-11 {
            return Ok((
                lambda[..wanted].to_vec(),
                x.into_iter().take(wanted).collect(),
            ));
        }
        q.clear();
        for v in x.into_iter().chain(updates).chain(directions) {
            extend(&mut q, null, v, &mut seed)?;
        }
    }
    Err("Large spectral graph did not converge within the work budget. Try fewer clusters.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cycle_graph_has_two_identical_low_frequencies() {
        let n = 144usize;
        let rows: Neighbors = (0..n)
            .map(|i| vec![((i + 1) % n, 1.), ((i + n - 1) % n, 1.)])
            .collect();
        let graph = Graph::Knn(rows);
        let Graph::Knn(ref edges) = graph else {
            unreachable!()
        };
        let d = graph.degrees();
        let inv = vec![1. / 2f64.sqrt(); n];
        let null = graph.nullspace(&d, 3).unwrap();
        let (eval, basis) = solve(&graph, edges, &inv, &null, 2).unwrap();
        let expected = 1. - (std::f64::consts::TAU / n as f64).cos();
        for i in 0..2 {
            assert!((eval[i] - expected).abs() < 1e-11);
            assert!((dot(&basis[i], &basis[i]) - 1.).abs() < 1e-10);
            assert!(dot(&basis[i], &null[0]).abs() < 1e-10);
        }
        assert!(dot(&basis[0], &basis[1]).abs() < 1e-10);
    }
}
