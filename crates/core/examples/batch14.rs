//! Isolated exporter. Measure requested live heap bytes above the loaded
//! dataset, not process RSS, allocator overhead, disk cache or database cost.
use arrow_ipc::reader::StreamReader;
use geoda_plot_core::dataset::Dataset;
use serde_json::json;
use std::alloc::{GlobalAlloc, Layout, System};
use std::fs::File;
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};

struct Count;
#[global_allocator]
static HEAP: Count = Count;
static LIVE: AtomicUsize = AtomicUsize::new(0);
static PEAK: AtomicUsize = AtomicUsize::new(0);

// Safety: no allocation or panic in the counters, and ownership, alignment
// and layout are passed to the standard allocator unchanged.
unsafe impl GlobalAlloc for Count {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let ptr = unsafe { System.alloc(layout) };
        if !ptr.is_null() {
            let n = LIVE.fetch_add(layout.size(), Relaxed) + layout.size();
            PEAK.fetch_max(n, Relaxed);
        }
        ptr
    }

    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        LIVE.fetch_sub(layout.size(), Relaxed);
        unsafe { System.dealloc(ptr, layout) };
    }
}

fn measure<T>(operation: impl FnOnce() -> T) -> (T, usize) {
    let base = LIVE.load(Relaxed);
    PEAK.store(base, Relaxed);
    let result = operation();
    (result, PEAK.load(Relaxed).saturating_sub(base))
}

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().collect();
    let ds = Dataset::from_geojson(&std::fs::read(&args[1]).map_err(|e| e.to_string())?)?;
    let (full_bytes, full_peak) = measure(|| ds.arrow_ipc().unwrap().len());
    let file = File::create(&args[2]).map_err(|e| e.to_string())?;
    let (count, stream_peak) = measure(|| ds.write_arrow_batches(file).unwrap());
    let reader = StreamReader::try_new(File::open(&args[2]).unwrap(), None).unwrap();
    let (mut offset, mut pages, mut max_rows, mut largest) = (0, 0, 0, 0);
    for batch in reader {
        let batch = batch.unwrap();
        let n = batch.num_rows();
        assert_eq!(batch, ds.arrow_batch().slice(offset, n));
        let frame = ds.arrow_ipc_page(offset)?;
        assert_eq!(
            u32::from_le_bytes(frame[0..4].try_into().unwrap()) as usize,
            n
        );
        let mut stream = StreamReader::try_new(&frame[4..], None).unwrap();
        assert_eq!(stream.next().unwrap().unwrap(), batch);
        assert!(stream.next().is_none());
        largest = largest.max(frame.len() - 4);
        max_rows = max_rows.max(n);
        offset += n;
        pages += 1;
    }
    assert_eq!(offset, ds.arrow_batch().num_rows());
    assert_eq!(count, pages);
    assert!(ds.arrow_ipc_page(offset).is_err());
    if offset >= 100000 {
        assert!(pages > 1 && max_rows <= 8192);
        assert!(stream_peak < full_peak);
    }
    println!(
        "{}",
        json!({"rows":offset,"batches":pages,"maxRows":max_rows,
        "fullBytes":full_bytes,"maxPageBytes":largest,
        "fullHeapPeakBytes":full_peak,"streamHeapPeakBytes":stream_peak})
    );
    Ok(())
}
