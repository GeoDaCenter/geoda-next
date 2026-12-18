// Test-only module for running the same native + Wasm scenario. The fixture
// is linked into this example only, never into the production libraries.
use geoda_plot_core::{dataset::Dataset, table::Table, Plot};

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn guerry() -> u32 {
    run()
}

fn run() -> u32 {
    let data =
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
    let mut plot = Plot::new(data.numeric(&data.x_name), data.numeric(&data.y_name), 8);
    let col = data.columns.iter().position(|name| name == "Litercy");
    let mut t = Table::new(data);
    let page = t.page(0, 3, col, false).unwrap();
    let keys: Vec<_> = page
        .iter()
        .map(|row| row["key"].as_str().unwrap().to_string())
        .collect();
    assert_eq!(keys, ["19", "03", "18"]);
    t.rows("0", "replace", &keys).unwrap();
    plot.set_selection(t.store.bits());
    assert_eq!(plot.counts().1, [3, 0, 0, 0, 0, 0, 0, 0]);
    // Two x values, so slope = mean(Y|13) - mean(Y|12).
    assert!((plot.statistics()[6] - 9078.5).abs() < 1e-9);
    t.store.invert(1).unwrap();
    assert_eq!(t.store.count(), 82);
    t.store.undo(2).unwrap();
    let reverse = t.page(0, 85, col, true).unwrap();
    assert_eq!(reverse.len(), 85);
    assert_eq!(reverse.last().unwrap()["key"], "19");
    assert_eq!(t.store.revision(), 3);
    reverse
        .iter()
        .filter(|item| item["selected"] == true)
        .map(|row| 1u32 << row["key"].as_str().unwrap().parse::<u32>().unwrap())
        .fold(0, |a, b| a | b)
}

#[test]
fn native_guerry() {
    assert_eq!(run(), (1 << 19) | (1 << 3) | (1 << 18));
}
