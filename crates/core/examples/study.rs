//! Reproduce a saved set of classroom analyses using the same study commands
//! as the desktop windows and Web Worker. Keep the input files read-only.
use geoda_plot_core::{dataset::Dataset, model::Data};
use serde_json::{Map, Value};
use std::{env, fs, path::PathBuf};

fn main() -> Result<(), String> {
    let mut args = env::args_os().skip(1);
    let file = PathBuf::from(args.next().ok_or("Expected a .gdan or .geojson path")?);
    let recipe = args
        .next()
        .ok_or("Expected a JSON file of named analyses")?;
    let bytes = fs::read(&file).map_err(|e| e.to_string())?;
    let data = match file.extension().and_then(|s| s.to_str()) {
        Some("gdan") => Data::from_project(&bytes)?,
        Some("geojson") | Some("json") => Data::new(
            file.file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            Dataset::from_geojson(&bytes)?,
        )?,
        _ => return Err("Expected a .gdan or .geojson file".into()),
    };
    let commands: Map<String, Value> =
        serde_json::from_slice(&fs::read(recipe).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
    let mut results = Map::new();
    for (name, spec) in commands {
        let result = data.study(spec).map_err(|e| format!("{name}: {e}"))?;
        results.insert(name, result);
    }
    println!("{}", Value::Object(results));
    Ok(())
}
