//! Tie ordering shared by the original macOS MST and conditional LOWESS.
//! Conditional fits use the original row slot in the first column and X
//! in the last. Tied X values can affect which residuals enter robust_scale.
type Edge = (usize, usize, f64);

// GeoDa on macOS sorts equal-weight MST edges using the non-branchless
// libc++ introsort ordering. Their order matters when a point and a cluster
// leave at the same lambda. Match that pivot and partition policy explicitly
// on Native and Wasm, with a stable fallback at the introsort depth limit.
pub(crate) fn order_edges(edges: &mut [Edge], depth: u32, previous: Option<f64>) {
    fn triple(x: &mut [Edge], a: usize, b: usize, c: usize) {
        if x[b].2 < x[a].2 {
            x.swap(a, b);
        }
        if x[c].2 < x[b].2 {
            x.swap(b, c);
            if x[b].2 < x[a].2 {
                x.swap(a, b);
            }
        }
    }
    fn nearly_sorted(x: &mut [Edge]) -> bool {
        if x.len() < 3 {
            x.sort_by(|a, b| a.2.total_cmp(&b.2));
            return true;
        }
        triple(x, 0, 1, 2);
        let mut moved = 0;
        for i in 3..x.len() {
            if x[i].2 < x[i - 1].2 {
                let index = x[..i].partition_point(|e| e.2 <= x[i].2);
                x[index..=i].rotate_right(1);
                moved += 1;
                if moved == 8 {
                    return i + 1 == x.len();
                }
            }
        }
        true
    }
    let n = edges.len();
    if n < 24 || depth == 0 {
        edges.sort_by(|a, b| a.2.total_cmp(&b.2));
        return;
    }
    let mid = n / 2;
    if n > 128 {
        triple(edges, 0, mid, n - 1);
        triple(edges, 1, mid - 1, n - 2);
        triple(edges, 2, mid + 1, n - 3);
        triple(edges, mid - 1, mid, mid + 1);
        edges.swap(0, mid);
    } else {
        triple(edges, mid, 0, n - 1);
    }
    let pivot = edges[0].2;
    let equals = previous == Some(pivot);
    let left = |v: f64| v < pivot || equals && v == pivot;
    let (mut lo, mut hi) = (1, n - 1);
    let mut perfect = true;
    loop {
        while lo < n && left(edges[lo].2) {
            lo += 1;
        }
        while hi > 0 && !left(edges[hi].2) {
            hi -= 1;
        }
        if lo >= hi {
            break;
        }
        perfect = false;
        edges.swap(lo, hi);
        lo += 1;
        hi -= 1;
    }
    let (a, b) = edges.split_at_mut(lo);
    a.swap(0, lo - 1);
    let a = &mut a[..lo - 1];
    if !equals && !(perfect && nearly_sorted(a)) {
        order_edges(a, depth - 1, previous);
    }
    if equals || !perfect || !nearly_sorted(b) {
        order_edges(b, depth - 1, Some(pivot));
    }
}
