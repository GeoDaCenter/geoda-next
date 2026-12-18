//! Read a portable desktop project and inspect the active layer. No GUI required.
use geoda_plot_core::{
    model::Data,
    spatial::diagnostics,
    weights::{Contiguity, Weights},
};
use std::{env, fs};
fn main() -> Result<(), String> {
    let mut args = env::args_os().skip(1);
    let path = args.next().ok_or("Expected a .gdan file and field")?;
    let field = args
        .next()
        .and_then(|s| s.into_string().ok())
        .ok_or("Expected a numeric field")?;
    let data = Data::from_project(&fs::read(path).map_err(|e| e.to_string())?)?;
    let ds = data.table.dataset();
    let mut out = serde_json::Map::new();
    for (name, kind) in [("queen", Contiguity::Queen), ("rook", Contiguity::Rook)] {
        let w = Weights::build(ds, kind)?;
        let gal = w.to_gal("layer", "__key__")?;
        let restored = Weights::from_gal(ds, gal.as_bytes())?;
        if restored.to_gal("layer", "__key__")? != gal {
            return Err("GAL round trip failed".into());
        }
        out.insert(name.to_string(), diagnostics(ds, &field, kind)?);
    }
    println!("{}", serde_json::Value::Object(out));
    Ok(())
}
