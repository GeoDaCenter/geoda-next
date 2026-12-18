pub use geoda_plot_core::model::*;
use std::{fs, io::Read, path::Path};
fn bytes(path: &Path) -> Result<Vec<u8>, String> {
    const MAX_BYTES: u64 = 64 * 1024 * 1024;
    let file = fs::File::open(path).map_err(|e| e.to_string())?;
    if !file.metadata().map_err(|e| e.to_string())?.is_file() {
        return Err("Choose a regular GeoJSON file".into());
    }
    let mut bytes = Vec::new();
    file.take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err("File exceeds 64 MiB".into());
    }

    Ok(bytes)
}

pub fn load(path: &Path) -> Result<Data, String> {
    let data = bytes(path)?;
    let ds = if path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("shp"))
    {
        let companion = |ext: &str| -> Result<Option<Vec<u8>>, String> {
            let lower = path.with_extension(ext);
            let upper = path.with_extension(ext.to_ascii_uppercase());
            let p = if lower.try_exists().map_err(|e| e.to_string())? {
                lower
            } else {
                upper
            };
            if !p.try_exists().map_err(|e| e.to_string())? {
                return Ok(None);
            }
            bytes(&p).map(Some)
        };
        let dbf = companion("dbf")?.ok_or("Missing .dbf attributes beside .shp")?;
        geoda_plot_core::shapefile::read(
            &data,
            &dbf,
            companion("prj")?.as_deref(),
            companion("cpg")?.as_deref(),
        )?
    } else {
        geoda_plot_core::dataset::Dataset::from_geojson(&data)?
    };
    Data::new(
        path.file_stem()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        ds,
    )
}
