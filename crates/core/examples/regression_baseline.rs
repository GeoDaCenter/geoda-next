//! Emits three current regression estimates as machine-readable JSON.
use geoda_plot_core::{
    dataset::Dataset,
    study::Spec,
    weights::{Contiguity, Weights},
};
use serde_json::json;
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut args: Vec<String> = std::env::args().skip(1).collect();
    let sparse = args.last().is_some_and(|v| v == "--lu");
    if sparse {
        args.pop();
    }
    let (sample, y, x) = match args.as_slice() {
        [] => (
            "Chicago".to_string(),
            "medinc".to_string(),
            vec!["unemprt".to_string(), "lt_high".to_string()],
        ),
        [y, x1, x2] => (
            "Chicago".to_string(),
            y.clone(),
            vec![x1.clone(), x2.clone()],
        ),
        [sample, y, x1, x2] => (sample.clone(), y.clone(), vec![x1.clone(), x2.clone()]),
        _ => return Err("Expected SAMPLE Y X1 X2, Y X1 X2, or no arguments".into()),
    };
    let bytes: &[u8] = match sample.as_str() {
        "Chicago" => include_bytes!("../../../assets/demo/Chicago.geojson"),
        "Guerry" => include_bytes!("../../../assets/demo/Guerry.geojson"),
        _ => return Err("Unknown baseline sample".into()),
    };
    let ds = Dataset::from_geojson(bytes)?;
    let w = Weights::build(&ds, Contiguity::Queen)?;
    let mut results = serde_json::Map::new();
    for model in ["ols", "lag", "error"] {
        let mut spec = json!({"model":model,"y":y,"x":x,"weights":"active"});
        if sparse && model != "ols" {
            spec["options"] = json!({"method":"LU","spat_impacts":"none"});
        }
        results.insert(model.to_string(), Spec::parse(spec)?.run(&ds, Some(&w))?);
    }
    println!(
        "{}",
        json!({"engine":"geoda-next","keys":ds.keys, "neighbors":w.neighbors(), "models":results})
    );
    Ok(())
}
