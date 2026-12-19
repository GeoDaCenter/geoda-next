//! Shared command boundary for the model dialog and independent plot windows.
//! Numeric columns are sent once on opening a view. Brush messages carry slots only.
use crate::{
    dataset::{Dataset, Geometry},
    model::Data,
    weights::{Contiguity, Weights},
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
pub struct Spec {
    pub model: String,
    #[serde(default)]
    x: Vec<String>,
    method: Option<String>,
    #[serde(default)]
    options: Value,
    y: Option<String>,
    weights: Option<String>,
    span: Option<f64>,
    delta: Option<f64>,
    iterations: Option<usize>,
    k: Option<usize>,
    seed: Option<u64>,
    #[serde(default)]
    geometry: bool,
}

impl Spec {
    pub fn parse(v: Value) -> Result<Self, String> {
        serde_json::from_value(v).map_err(|e| e.to_string())
    }
    pub fn run(&self, ds: &Dataset, active: Option<&Weights>) -> Result<Value, String> {
        let model = self.model.as_str();
        match model {
            "weights22" => crate::weights22::Manager::default().run(ds,&self.options),
            "pairs" => crate::pairs23::run(ds, self.method.as_deref().unwrap_or(""), &self.x, &self.options),
            "multivariate" => crate::multivariate20::run(ds, self.method.as_deref().unwrap_or(""), &self.x, &self.options,active),
            "time_table" => crate::time20::export(ds, active, &self.options),
            "matrix" => crate::matrix19::run(ds, &self.x, &self.options),
            "averages" => crate::averages20::run(ds, &self.x, &self.options),
            "scatter" => crate::scatter19::run(ds, &self.x, &self.options),
            "distribution" => crate::distribution19::run(ds, &self.options),
            "category_preview" => crate::category18::preview(ds, &self.options),
            "category_sources" => Ok(crate::category18::sources(ds)),
            "spatial_tool" | "cluster_tool" => {
                let method = self.method.as_deref().ok_or("Select an analysis")?;
                if !self.options.is_object()
                    || self.x.iter().any(|name| !ds.numeric_names().contains(name))
                {
                    return Err("Invalid settings or unknown numeric field".into());
                }
                if model == "spatial_tool" {
                    crate::lesson_spatial::run(ds, method, &self.x, &self.options)
                } else {
                    match method {
                        "tsne" => crate::tsne::run(ds, &self.x, &self.options),
                        "density30" => crate::cluster::density30::run(ds,&self.x,&self.options),
                        "validity22" => crate::cluster::validity22::run(ds,&self.x,&self.options,active),
                        "regional21" => crate::cluster::regional21::run(ds,&self.x,&self.options,active),
                        "spatial21" => crate::cluster::spatial21::run(ds,&self.x,&self.options,active),
                        "spectral" => crate::spectral::run(ds, &self.x, &self.options),
                        "azp" => crate::azp::run(ds, &self.x, &self.options),
                        _ => crate::lesson_cluster::run(ds, method, &self.x, &self.options),
                    }
                }
            }
            "statmap" => crate::dataset::statmaps19::run(
                ds,
                self.method.as_deref().ok_or("Choose a statistical map")?,
                &self.x,
                &self.options,
            ),
            "geometry" => crate::dataset::geometry18::preview(
                ds,
                self.method.as_deref().ok_or("Choose geometry operation")?,
                &self.options,
            ),
            "data" => {
                let columns = ds
                    .numeric_names()
                    .into_iter()
                    .map(|name| {
                        let data = json!(ds.numeric(&name));
                        (name, data)
                    })
                    .collect::<serde_json::Map<_, _>>();
                let geometry = if self.geometry {
                    ds.geometries
                        .iter()
                        .map(|g| match g {
                            Geometry::Point(xy) => json!({"type":"Point","coordinates":xy}),
                            Geometry::Polygons(ps) => {
                                json!({"type":"MultiPolygon","coordinates":ps})
                            }
                            Geometry::Empty => Value::Null,
                        })
                        .collect::<Vec<_>>()
                } else {
                    Vec::new()
                };
                Ok(json!({"keys":ds.keys,"columns":columns,"geometry":geometry,"epsg":ds.epsg,"fields":ds.columns}))
            }
            "lowess" => Ok(json!(crate::lowess::fit(
                ds,
                &self.x,
                self.span.unwrap_or(0.2),
                self.iterations.unwrap_or(5),
                self.delta.unwrap_or(0.02)
            )?)),
            "kmedians" | "kmeans" if !self.options.is_null() => crate::cluster::partition::run(
                ds, &self.x, self.k.ok_or("Specify the number of clusters")?, self.seed.unwrap_or(1), &self.options, model=="kmedians",
            ),
            "ward" if !self.options.is_null() => crate::cluster::hierarchy::run(
                ds,
                &self.x,
                self.k.ok_or("Specify the number of clusters")?,
                &self.options,
            ),
            "kmeans" | "ward" => crate::cluster::fit(
                ds,
                model,
                &self.x,
                self.k.ok_or("Specify the number of clusters")?,
                self.seed.unwrap_or(12345),
            ),
            "ols" | "lag" | "error" => {
                let w;
                let weights = match self.weights.as_deref().unwrap_or("none") {
                    "none" => None,
                    "active" => Some(active.ok_or("No active weights on this layer")?),
                    kind @ ("queen" | "rook") => {
                        w = Weights::build(
                            ds,
                            if kind == "queen" {
                                Contiguity::Queen
                            } else {
                                Contiguity::Rook
                            },
                        )?;
                        Some(&w)
                    }
                    _ => return Err("Unknown weights".into()),
                };
                crate::regression::fit(
                    ds,
                    weights,
                    model,
                    self.y.as_deref().ok_or("Choose a dependent variable")?,
                    &self.x,
                )
            }
            _ => Err("Unknown statistical command".into()),
        }
    }
}
impl Data {
    pub fn study(&self, spec: Value) -> Result<Value, String> {
        let ds=self.table.dataset();
        if spec["model"]=="map_image" {return Ok(self.image_snapshot())}
        if spec["model"]=="weights22" {return self.weights22.run(ds,&spec["options"])}
        let spec=Spec::parse(spec)?;
        if spec.weights.as_deref()==Some("active") {
            if let Some(entry)=self.weights22.current(){
                if spec.model=="time_table"{
                    return crate::time20::export_with_id(ds,Some(&entry.topology(ds)),&spec.options,Some(&entry.id))
                }
                // Connectivity, GAL and the legacy binary statistics use the graph support.
                return spec.run(ds,Some(&entry.topology(ds)));
            }
        }
        let active=if spec.weights.as_deref()==Some("active"){self.analysis.as_ref().map(|a|&a.weights)}else{None};
        spec.run(ds,active)
    }
}
