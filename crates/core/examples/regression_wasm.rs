//! Build the native numerical gate as a standalone WebAssembly module.
use geoda_plot_core::{dataset, study, weights};
#[path = "../src/regression/baseline.rs"]
mod baseline;

#[no_mangle]
pub extern "C" fn regression_baseline() -> u32 {
    assert_eq!(baseline::phase2(), 14);
    assert_eq!(baseline::gmm(), 26);
    assert_eq!(baseline::phase5(), 33);
    assert_eq!(baseline::extended(), 143);
    baseline::parity();
    baseline::simulation();
    baseline::completion();
    baseline::check_panel_repeats();
    baseline::check_multimodal();
    baseline::run()
}
