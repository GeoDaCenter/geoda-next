//! Headless classroom data adapter. Keep graph construction, thematic classification,
//! LISA and clustering on the application code path. Read only the three fixtures.
use geoda_plot_core::{
    dataset::Dataset,
    model::Data,
    spatial::diagnostics,
    theme::Theme,
    weights::{Contiguity, Weights},
};
use serde_json::{json, Value};
use std::fs;

fn file(name: &str) -> Result<Vec<u8>, String> {
    fs::read(name).map_err(|e| format!("{name}: {e}"))
}

fn analyze(data: &mut Data, method: &str) -> Result<Value, String> {
    data.analyze(
        serde_json::from_value(json!({
            "field":"Litercy","method":method,"permutations":999,
            "seed":12345,"alpha":0.05,"k":4
        }))
        .map_err(|e| e.to_string())?,
    )?;
    Ok(data.analysis.as_ref().unwrap().summary())
}

fn main() -> Result<(), String> {
    let mut g = Data::new(
        "Guerry".into(),
        Dataset::from_geojson(&file("assets/demo/Guerry.geojson")?)?,
    )?;
    let queen = analyze(&mut g, "queen")?;
    let knn = analyze(&mut g, "knn")?;
    let mut raw: Value = serde_json::from_slice(&file("tests/lessons/data/sids.geojson")?)
        .map_err(|e| e.to_string())?;
    for feature in raw["features"].as_array_mut().unwrap() {
        let p = &mut feature["properties"];
        for year in ["74", "79"] {
            let births = p[format!("bir{year}")].as_f64().unwrap();
            if births <= 0. {
                return Err("Positive denominator required".into());
            }
            p[format!("rate{year}")] =
                json!(1000. * p[format!("sid{year}")].as_f64().unwrap() / births);
        }
    }
    let sids = Dataset::from_geojson(&serde_json::to_vec(&raw).unwrap())?;
    let theme = Theme::new(&sids, "rate74", "rate79", "rate74", "quantile", 4)?;
    let c = Dataset::from_geojson(&file("assets/demo/Chicago.geojson")?)?;
    let chicago = diagnostics(&c, "medinc", Contiguity::Queen)?;
    let ward =
        geoda_plot_core::cluster::fit(&c, "ward", &["unemprt".into(), "lt_high".into()], 3, 12345)?;
    let means = geoda_plot_core::cluster::fit(
        &c,
        "kmeans",
        &["unemprt".into(), "lt_high".into()],
        3,
        12345,
    )?;
    let ds = g.table.dataset();
    let result = json!({
       "knn":knn, "queen":queen, "guerry":diagnostics(ds,"Litercy",Contiguity::Queen)?,
       "crimeLag":Weights::build(ds,Contiguity::Queen)?.lag(ds,"Crm_prs")?,
       "chicago":chicago,"keys":c.keys,"ward":ward,"means":means,
       "rates":{"keys":sids.keys, "a":sids.numeric("rate74"), "b":sids.numeric("rate79"),
           "theme":theme.metadata()}
    });
    println!("{result}");
    Ok(())
}
