mod scene;
pub use geoda_plot_core::model::*;
pub use scene::Scene;
use std::{fs, io::Read, path::Path};
fn bytes(path: &Path) -> Result<Vec<u8>, String> {
    let limit = if path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("gdan"))
    {
        geoda_plot_core::project::MAX_BYTES as u64
    } else {
        64 * 1024 * 1024
    };
    bounded_bytes(path, limit)
}
fn bounded_bytes(path: &Path, limit: u64) -> Result<Vec<u8>, String> {
    let file = fs::File::open(path).map_err(|e| e.to_string())?;
    if !file.metadata().map_err(|e| e.to_string())?.is_file() {
        return Err("Choose a regular data file".into());
    }
    let mut bytes = Vec::new();
    file.take(limit + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() as u64 > limit {
        return Err(format!("File exceeds {} MiB", limit / (1024 * 1024)));
    }

    Ok(bytes)
}

pub fn load(path: &Path) -> Result<Data, String> {
    load_options(path, None, None)
}
pub fn load_options(
    path: &Path,
    options: Option<geoda_plot_core::csv::Options>,
    fields: Option<geoda_plot_core::shapefile::FieldMap>,
) -> Result<Data, String> {
    let data = bytes(path)?;
    let ext = path.extension().unwrap_or_default();
    if ext.eq_ignore_ascii_case("gdan") {
        return Data::from_project(&data);
    }
    let csv = ext.eq_ignore_ascii_case("csv") || ext.eq_ignore_ascii_case("tsv");
    let ds = if ext.eq_ignore_ascii_case("arrow") {
        geoda_plot_core::dataset::geoarrow::read(&data)?
    } else if csv {
        geoda_plot_core::csv::read(&data, &options.ok_or("Choose CSV fields")?)?
    } else if path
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
        geoda_plot_core::shapefile::read_mapped(
            &data,
            &dbf,
            companion("prj")?.as_deref(),
            companion("cpg")?.as_deref(),
            fields,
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

// Write beside the destination. Only replace it after re-reading and
// validating the entire project through the production decoder.
pub fn save(data: &Data, path: &Path) -> Result<(), String> {
    if !path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("gdan"))
    {
        return Err("Choose a .gdan project file".into());
    }
    let payload = data.save()?;
    let tmp = path.with_extension(format!("gdan.{}.tmp", std::process::id()));
    let mut f = fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&tmp)
        .map_err(|e| e.to_string())?;
    let write = || -> Result<(), String> {
        use std::io::Write;
        f.write_all(&payload)
            .and_then(|_| f.sync_all())
            .map_err(|e| e.to_string())?;
        drop(f);
        let restored = Data::from_project(&bounded_bytes(
            &tmp,
            geoda_plot_core::project::MAX_BYTES as u64,
        )?)?;
        if restored.save()? != payload {
            return Err("Project round trip changed data".into());
        }
        fs::rename(&tmp, path).map_err(|e| e.to_string())
    };
    let result = write();
    if result.is_err() {
        let _ = fs::remove_file(tmp);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn atomic_project_save_preserves_existing_data_on_failures() {
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let pid = std::process::id();
        let dir = std::env::temp_dir().join(format!("geoda-save-{pid}-{nonce}"));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("Guerry.gdan");
        let tmp = path.with_extension(format!("gdan.{pid}.tmp"));
        let mut data =
            load(&Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo/Guerry.geojson"))
                .unwrap();

        save(&data, &path).unwrap();
        let original = fs::read(&path).unwrap();
        assert_eq!(original, data.save().unwrap());
        assert!(!tmp.exists());

        // A staging file from another writer must remain untouched.
        data.camera = [0.4, 0.5, 2.];
        fs::write(&tmp, b"occupied").unwrap();
        assert!(save(&data, &path).is_err());
        assert_eq!(fs::read(&tmp).unwrap(), b"occupied");
        assert_eq!(fs::read(&path).unwrap(), original);
        fs::remove_file(&tmp).unwrap();

        // Invalid in-memory state must fail production readback before rename.
        data.camera[2] = -1.;
        assert!(save(&data, &path).is_err());
        assert!(!tmp.exists());
        assert_eq!(fs::read(&path).unwrap(), original);
        data.camera[2] = 2.;
        let wrong = dir.join("source.csv");
        fs::write(&wrong, b"source").unwrap();
        assert!(save(&data, &wrong).is_err());
        assert_eq!(fs::read(&wrong).unwrap(), b"source");

        // A failed rename must also release its staging file.
        let blocked = dir.join("blocked.gdan");
        fs::create_dir(&blocked).unwrap();
        assert!(save(&data, &blocked).is_err());
        assert!(blocked.is_dir());
        assert!(!blocked.with_extension(format!("gdan.{pid}.tmp")).exists());

        save(&data, &path).unwrap();
        assert_ne!(fs::read(&path).unwrap(), original);
        assert_eq!(load(&path).unwrap().save().unwrap(), data.save().unwrap());
        assert!(!tmp.exists());
        fs::remove_dir_all(dir).unwrap();
    }
}
