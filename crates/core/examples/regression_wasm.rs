//! Build the native numerical gate as a standalone WebAssembly module.
use geoda_plot_core::{dataset, study, weights};
#[path = "../src/regression/baseline.rs"]
mod baseline;

#[no_mangle]
pub extern "C" fn regression_baseline() -> u32 {
    assert_eq!(baseline::spatial_estimators(), 14);
    assert_eq!(baseline::gmm(), 26);
    assert_eq!(baseline::regimes_and_panels(), 33);
    assert_eq!(baseline::extended(), 143);
    baseline::parity();
    baseline::simulation();
    baseline::completion();
    baseline::check_panel_repeats();
    baseline::check_multimodal();
    baseline::run()
}
