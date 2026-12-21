//! NumPy on macOS uses Accelerate's ILP64 divide-and-conquer eigensolver.
//! Repeated eigenvalues make the particular basis observable in Panel_RE_Error.
use super::*;
use std::ffi::{c_char, c_void};

pub(super) fn decompose(w: &Weights) -> Option<Spectrum> {
    let n = w.keys.len();
    if !(2..=128).contains(&n) {
        return None;
    }
    let mut matrix = vec![0.; n * n];
    for (i, row) in w.neighbors.iter().enumerate() {
        let d = row.len() as f64;
        for &j in row {
            // Match the order of D^(1/2) @ W @ D^(-1/2).
            matrix[j * n + i] = (d.sqrt() * (1. / d)) * (1. / (w.neighbors[j].len() as f64).sqrt());
        }
    }
    let mut values = vec![0.; n];
    let mut work = vec![0.; 1 + 6 * n + 2 * n * n];
    let mut iwork = vec![0_i64; 3 + 5 * n];
    let size = n as i64;
    let mut info = 0_i64;
    extern "C" {
        fn dlopen(path: *const c_char, mode: i32) -> *mut c_void;
        fn dlsym(handle: *mut c_void, name: *const c_char) -> *mut c_void;
        fn dlclose(handle: *mut c_void) -> i32;
    }
    type Dsyevd = unsafe extern "C" fn(
        *const u8,
        *const u8,
        *const i64,
        *mut f64,
        *const i64,
        *mut f64,
        *mut f64,
        *const i64,
        *mut i64,
        *const i64,
        *mut i64,
    );
    // SAFETY: resolve only the system's ILP64 symbol. Older macOS versions
    // may not export it. All matrix and scratch lengths above follow DSYEVD
    // JOBZ=V, with n limited before sizing. No buffers alias or escape.
    unsafe {
        let lib = dlopen(
            c"/System/Library/Frameworks/Accelerate.framework/Accelerate".as_ptr(),
            1,
        );
        if lib.is_null() {
            return None;
        }
        let symbol = dlsym(lib, c"dsyevd$NEWLAPACK$ILP64".as_ptr());
        if !symbol.is_null() {
            let solve = std::mem::transmute::<*mut c_void, Dsyevd>(symbol);
            solve(
                &b'V',
                &b'L',
                &size,
                matrix.as_mut_ptr(),
                &size,
                values.as_mut_ptr(),
                work.as_mut_ptr(),
                &(work.len() as i64),
                iwork.as_mut_ptr(),
                &(iwork.len() as i64),
                &mut info,
            );
        }
        dlclose(lib);
        if symbol.is_null() || info != 0 {
            return None;
        }
    }
    Some(Spectrum {
        eigenvalues: values,
        eigenvectors: matrix.chunks_exact(n).map(<[f64]>::to_vec).collect(),
    })
}
