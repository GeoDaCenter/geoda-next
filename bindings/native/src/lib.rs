//! Stable C boundary. No allocator, Arrow, data set or UI state crosses it.
//! Arguments by address also work directly with R's .C().
use geoda_statistics::{breaks, Method};
use std::panic::catch_unwind;

const INVALID: i32 = -1;
const NO_DATA: i32 = -2;
const TOO_SMALL: i32 = -3;
const RANGE: i32 = -4;
const FAILED: i32 = -5;

fn calculate(method: i32, k: i32, values: &[f64]) -> Result<Vec<f64>, i32> {
    use Method::*;
    let method = match (method, k) {
        (1, 2..=256) => Quantile(k as usize),
        (2, 2..=256) => Natural(k as usize),
        (3, 6) => Hinge15,
        (4, 6) => Hinge30,
        (5, 6) => Percentile,
        (6, 6) => StdDev,
        (7, 2..=256) => Equal(k as usize),
        _ => return Err(INVALID),
    };
    let mut sorted: Vec<_> = values.iter().copied().filter(|v| !v.is_nan()).collect();
    if sorted.is_empty() {
        return Err(NO_DATA);
    }
    sorted.sort_unstable_by(f64::total_cmp);
    breaks(method, &sorted).map_err(|_| RANGE)
}

/// See geoda.h. On failure, only the length code changes.
///
/// # Safety
/// All non-null pointers must be aligned and live for the call. Scalars
/// point to one i32 each. Input and output contain at least n and capacity
/// doubles respectively. Output and length must be writable and unaliased.
#[no_mangle]
pub unsafe extern "C" fn geoda_breaks_v1(
    method: *const i32,
    k: *const i32,
    input: *const f64,
    n: *const i32,
    out: *mut f64,
    length: *mut i32,
) {
    if length.is_null() {
        return;
    }
    let count = catch_unwind(|| {
        if method.is_null()
            || k.is_null()
            || n.is_null()
            || input.is_null()
            || out.is_null()
            || *n < 0
            || *length < 0
            || (*n as usize) > isize::MAX as usize / 8
        {
            return Err(INVALID);
        }
        let values = std::slice::from_raw_parts(input, *n as usize);
        let cuts = calculate(*method, *k, values)?;
        if cuts.len() > *length as usize {
            return Err(TOO_SMALL);
        }
        std::ptr::copy_nonoverlapping(cuts.as_ptr(), out, cuts.len());
        Ok(cuts.len() as i32)
    })
    .unwrap_or(Err(FAILED));
    *length = count.unwrap_or_else(|code| code);
}

#[test]
fn transactional_output() {
    let mut buf = [-77.; 10];
    let x = [1., 2., f64::NAN, 3.];
    for (method, k, n, capacity, want) in [
        (1, 5, 4, 3, TOO_SMALL),
        (1, 5, 0, 4, NO_DATA),
        (9, 4, 4, 4, INVALID),
        (2, -1, 4, 4, INVALID),
    ] {
        let mut size = capacity;
        unsafe {
            geoda_breaks_v1(&method, &k, x.as_ptr(), &n, buf.as_mut_ptr(), &mut size);
        }
        assert_eq!(size, want);
        assert_eq!(buf, [-77.; 10]);
    }
    let mut size = 1;
    unsafe {
        geoda_breaks_v1(&1, &2, x.as_ptr(), &4, buf.as_mut_ptr(), &mut size);
    }
    assert_eq!(size, 1);
    assert_eq!(buf[0], 2.);
    assert_eq!(buf[1..], [-77.; 9]);
}
