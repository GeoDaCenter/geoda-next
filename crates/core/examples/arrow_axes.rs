//! Compare borrowing axes and materializing the same columns, before IPC encoding.
use geoda_plot_core::{dataset::Dataset, model::Data};
use std::{env, fs, hint::black_box, time::Instant};
fn main() -> Result<(), String> {
    let mut args = env::args().skip(1);
    let file = args
        .next()
        .ok_or("Provide a GeoJSON file and optional IPC destination")?;
    let ds = Dataset::from_geojson(&fs::read(&file).map_err(|e| e.to_string())?)?;
    let data = Data::new(file, ds)?;
    let ds = data.table.dataset();
    let mut report = data.arrow_profile();
    assert_eq!(report["columns"], report["sharedSlices"]);
    assert_eq!(report["sharedAxes"], 2);
    assert_eq!(report["checkedBuffers"], report["sharedBuffers"]);
    let axes = [&ds.x_name, &ds.y_name];
    const REPEATS: u32 = 256;
    let mut measure = |key: &str, copy: bool| {
        let mut samples = vec![];
        for _ in 0..REPEATS {
            let start = Instant::now();
            if copy {
                black_box(axes.map(|k| ds.numeric(k)));
            } else {
                black_box(axes.map(|k| ds.numeric_buffer(k).unwrap()));
            }
            samples.push(start.elapsed().as_nanos() as u64);
        }
        samples.sort_unstable();
        report[key] = serde_json::json!(samples[samples.len() / 2]);
    };
    measure("sharedAxesMedianNs", false);
    measure("copiedAxesMedianNs", true);
    report["iterations"] = REPEATS.into();
    let start = Instant::now();
    let ipc = ds.arrow_ipc()?;
    report["ipcEncodeUs"] = serde_json::json!(start.elapsed().as_micros() as u64);
    report["ipcBytes"] = ipc.len().into();
    if let Some(path) = args.next() {
        fs::write(path, ipc).map_err(|e| e.to_string())?;
    }
    println!("{report}");
    Ok(())
}
