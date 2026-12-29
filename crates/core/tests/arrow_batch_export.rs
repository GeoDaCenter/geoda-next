//! Variable-width, nullable fields must round-trip when a byte budget
//! forces non-aligned offsets well before the nominal row limit.
use arrow_ipc::reader::StreamReader;
use geoda_plot_core::dataset::Dataset;
use serde_json::json;

#[test]
fn bounded_mixed_width_pages() {
    let n = 2053;
    let keys: Vec<_> = (0..n).map(|i| format!("{i:04}")).collect();
    let rows: Vec<_> = (0..n)
        .map(|i| {
            json!([
                i,
                (i % 3 != 0).then_some(i * i),
                (i % 5 != 0).then_some(i % 7 == 0),
                (i % 11 != 0).then(|| "区".repeat(1100)),
                null
            ])
        })
        .collect();
    let data = Dataset::from_snapshot(json!({
        "epsg":0,"keys":keys,"columns":["x","y","flag","name","empty"],
        "types":["number","number","bool","text","unknown"],"rows":rows,
        "geometries":vec!["Empty";n]
    }))
    .unwrap();
    let mut bytes = vec![];
    let count = data.write_arrow_batches(&mut bytes).unwrap();
    assert!(count > 1);
    let mut offset = 0;
    for batch in StreamReader::try_new(bytes.as_slice(), None).unwrap() {
        let batch = batch.unwrap();
        let page = data.arrow_ipc_page(offset).unwrap();
        assert!(page.len() < 2 * 1024 * 1024 + 4096);
        assert_eq!(batch, data.arrow_batch().slice(offset, batch.num_rows()));
        let mut page = StreamReader::try_new(&page[4..], None).unwrap();
        assert_eq!(batch, page.next().unwrap().unwrap());
        assert!(page.next().is_none());
        offset += batch.num_rows();
    }
    assert_eq!(offset, n);
    assert!(data.arrow_ipc_page(n).is_err());
    assert!(data.arrow_ipc_page(usize::MAX).is_err());
}
