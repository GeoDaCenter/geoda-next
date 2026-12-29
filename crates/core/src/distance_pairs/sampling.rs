//! Pair sampling for distance plots and correlograms.
//!
//! Classic MakeCorrRandSamp samples ordered pairs with replacement via
//! floor(U * (n-1)), excluding row n-1 and permitting self-pairs.
//! Default correlograms instead sample unique unordered pairs.
pub(super) use geoda_statistics::classic::LegacyDraws;
use std::collections::BTreeSet;

// Floyd sampling of unique unordered pairs. Integer arithmetic avoids
// materializing the complete pair matrix for a small random sample.
pub(super) fn unique_keys(total: u64, size: usize, mut seed: u64) -> Vec<u64> {
    let mut keys = BTreeSet::new();
    for j in total - size as u64..total {
        seed = seed.wrapping_add(0x9e3779b97f4a7c15);
        let mut z = seed;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
        z ^= z >> 31;
        let k = ((z as u128 * (j + 1) as u128) >> 64) as u64;
        if !keys.insert(k) {
            keys.insert(j);
        }
    }
    keys.into_iter().collect()
}

/// Decode a key in the triangular array of pairs (i, j) with i < j.
pub(super) fn pair_index(k: u64) -> (usize, usize) {
    let mut j = (((8. * k as f64 + 1.).sqrt() + 1.) * 0.5) as u64;
    let base = |j: u64| j * (j - 1) / 2;
    while base(j) > k {
        j -= 1
    }
    while base(j + 1) <= k {
        j += 1
    }
    ((k - base(j)) as usize, j as usize)
}
