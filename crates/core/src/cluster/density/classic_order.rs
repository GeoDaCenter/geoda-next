//! Equal reachability distances can change the binary tree consumed by
//! HDBSCAN. Reproduce the partition order of the older macOS GeoDa builds
//! (libc++ in the macOS 13.1 SDK, sorting pointers with EdgeLess1).
//! Input is always Prim insertion order, with finite nonnegative weights.
use super::Edge;

use crate::legacy_tie_order::nearly_sorted;

fn sample(a: &mut [Edge], slots: &[usize]) -> bool {
    let mut changed = false;
    for i in 1..slots.len() {
        for j in (1..=i).rev() {
            let (l, r) = (slots[j - 1], slots[j]);
            if a[l].2 <= a[r].2 {
                break;
            }
            a.swap(l, r);
            changed = true;
        }
    }
    changed
}

pub(super) fn sort(edges: &mut [Edge]) {
    // Explicit ranges avoid recursive calls for skewed partitions.
    let mut pending = vec![0..edges.len()];
    while let Some(range) = pending.pop() {
        let start = range.start;
        let end = range.end;
        let a = &mut edges[range];
        let n = a.len();
        if n <= 30 {
            a.sort_by(|x, y| x.2.total_cmp(&y.2));
            continue;
        }
        let mid = n / 2;
        let mut changed = if n >= 1000 {
            sample(a, &[0, mid / 2, mid, mid + mid / 2, n - 1])
        } else {
            sample(a, &[0, mid, n - 1])
        };
        let pivot = a[mid].2;
        let mut pivot_slot = mid;
        let (mut lo, mut hi) = (1, n - 1);
        if a[0].2 == pivot {
            if let Some(i) = a[1..hi].iter().rposition(|e| e.2 < pivot) {
                hi = i + 1;
                a.swap(0, hi);
                changed = true;
            } else {
                // Minimum pivot. Collect all equal edges as one final prefix.
                hi = n;
                while lo < hi {
                    if a[lo].2 == pivot {
                        lo += 1;
                        continue;
                    }
                    while hi > lo && a[hi - 1].2 > pivot {
                        hi -= 1;
                    }
                    if lo < hi {
                        hi -= 1;
                        a.swap(lo, hi);
                        lo += 1;
                    }
                }
                pending.push(start + lo..end);
                continue;
            }
        }
        while lo < hi {
            while a[lo].2 < pivot {
                lo += 1;
            }
            hi -= 1;
            while a[hi].2 >= pivot {
                hi -= 1;
            }
            if lo >= hi {
                break;
            }
            a.swap(lo, hi);
            if pivot_slot == lo {
                pivot_slot = hi;
            }
            changed = true;
            lo += 1;
        }
        if a[lo].2 > pivot {
            a.swap(lo, pivot_slot);
            changed = true;
        }
        if changed || !nearly_sorted(&mut a[..lo]) {
            pending.push(start..start + lo);
        }
        if changed || !nearly_sorted(&mut a[lo + 1..]) {
            pending.push(start + lo + 1..end);
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn handles_equal_minima_and_sample_boundaries() {
        for n in [0usize, 1, 3, 30, 31, 111, 999, 1000, 1001, 4999] {
            for bins in [1, 2, 17, 10000] {
                let mut edges: Vec<_> = (0..n)
                    .map(|i| (i, i + 1, ((i * 97 + i / 7) % bins) as f64))
                    .collect();
                super::sort(&mut edges);
                assert!(edges.windows(2).all(|e| e[0].2 <= e[1].2));
                edges.sort_by_key(|e| e.0);
                assert!(edges.iter().enumerate().all(|(i, e)| i == e.0));
            }
        }
    }
}
