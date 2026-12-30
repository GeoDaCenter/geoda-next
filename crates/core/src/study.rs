//! Shared command boundary for the model dialog and independent plot windows.
//! Numeric columns are sent once on opening a view. Brush messages carry slots only.
mod calculator;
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
    csr: Option<GraphInput>,
    weights_transform: Option<String>,
    span: Option<f64>,
    delta: Option<f64>,
    iterations: Option<usize>,
    k: Option<usize>,
    seed: Option<u64>,
    #[serde(default)]
    geometry: bool,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct GraphInput {
    indptr: Vec<usize>,
    indices: Vec<usize>,
    data: Vec<f64>,
}
impl GraphInput {
    fn build(&self, n: usize) -> Result<crate::regression::csr::CsrWeights, String> {
        crate::regression::csr::CsrWeights::new(
            n,
            self.indptr.clone(),
            self.indices.clone(),
            self.data.clone(),
        )
    }
}

fn post_estimation(model: &str) -> bool {
    matches!(
        model,
        "i_multipliers"
            | "likelihood_ratio"
            | "diagnostics"
            | "spmultiplier"
            | "ak_test"
            | "wald_test"
    )
}

fn regression_command(model: &str) -> bool {
    matches!(model, "ols" | "lag" | "error" | "dgp" | "monte_carlo")
        || post_estimation(model)
        || crate::regression::extended(model)
}

impl Spec {
    fn allows_zero_rows(&self) -> bool {
        if self.model == "ols" && self.options["classic_report"] == true {
            return self.weights_transform.as_deref().unwrap_or("row") == "row";
        }
        matches!(self.model.as_str(), "lag" | "error")
            && self.options.get("regimes").is_none()
            && self.options["method"].as_str().is_some_and(|m| {
                matches!(m.to_ascii_uppercase().as_str(), "FULL" | "LU" | "ORD")
            })
    }
    fn raw_multipliers(&self) -> bool {
        self.model == "i_multipliers"
            && matches!(self.options["model"].as_str(), Some("kernel" | "power" | "exponential"))
    }

    // Native workers snapshot weights before parsing the full request.
    pub fn cluster_uses_active_weights(v: &Value) -> bool {
        v["model"] == "cluster_tool"
            && matches!(
                v["method"].as_str(),
                Some("spatial21" | "regional21" | "azp" | "maxp" | "match22" | "validity22")
            )
            && v["options"]["weights"] == "active"
    }

    pub fn parse(mut v: Value) -> Result<Self, String> {
        // The retired RE error class uses its own spectral estimator.
        let alias = match v["model"].as_str() {
            Some("Panel_FE_Lag") => Some("panel_lag_fe"),
            Some("Panel_FE_Error") => Some("panel_error_fe"),
            Some("Panel_RE_Lag") => Some("panel_lag_re"),
            Some("GM_KKP") => Some("panel_gm_error_re"),
            Some("Panel_RE_Error") => Some("panel_error_re_legacy"),
            _ => None,
        };
        if let Some(name) = alias {
            v["model"] = json!(name);
        }
        if Self::cluster_uses_active_weights(&v) {
            if !v["weights"].is_null() && v["weights"] != "active" {
                return Err("Conflicting spatial weights settings".into());
            }
            v["weights"] = json!("active");
        }
        let simulation = matches!(v["model"].as_str(), Some("dgp" | "monte_carlo"));
        if simulation && v.get("y").is_some() {
            return Err("Simulations generate their own dependent variable".into());
        }
        if (v["weights"] == "csr") != v.get("csr").is_some()
            || v.get("csr").is_some_and(Value::is_null)
        {
            return Err("Specify weights=csr and an inline CSR matrix together".into());
        }
        if v["model"].as_str().is_some_and(regression_command) {
            if let Some(key) = v.as_object().unwrap().keys().find(|k| {
                !matches!(
                    k.as_str(),
                    "model" | "x" | "y" | "weights" | "options" | "csr" | "weights_transform"
                )
            }) {
                return Err(format!(
                    "Unknown regression field {key}. Put model settings under options"
                ));
            }
        }
        serde_json::from_value(v).map_err(|e| e.to_string())
    }
    /// Native study workers keep a snapshot of the named weights for all
    /// periods, including when the matrix is not the active one.
    pub fn calculate_with_weights(ds: &Dataset, options: &Value, manager: &crate::weights_manager::Manager) -> Result<Value, String> {
        calculator::calculate(ds, options, Some(manager))
    }

    /// Resolve a project's active matrix identically in WebAssembly and
    /// native workers. Topology alone discards the values in a GWT file.
    pub fn run_with_entry(
        &self,
        ds: &Dataset,
        entry: &crate::weights_manager::Entry,
    ) -> Result<Value, String> {
        if self.raw_multipliers() {
            let raw = crate::regression::csr::CsrWeights::try_from(&entry.matrix)?;
            return crate::regression::individual_multipliers(ds, &raw, &self.options);
        }
        // SKATER uses binary support, including isolated components.
        if regression_command(&self.model)
            && self.model != "skater_reg"
            && entry.matrix.values.is_some()
        {
            let graph = crate::regression::csr::CsrWeights::try_from(&entry.matrix)?.for_model(
                ds,
                self.weights_transform.as_deref().unwrap_or("row"),
                self.allows_zero_rows(),
            )?;
            return self.run(ds, Some(&graph));
        }
        let graph = entry.topology(ds);
        if self.model == "time_table" {
            return crate::time_groups::export_with_id(ds, Some(&graph), &self.options, Some(&entry.id));
        }
        self.run(ds, Some(&graph))
    }

    pub fn run(&self, ds: &Dataset, active: Option<&Weights>) -> Result<Value, String> {
        let model = self.model.as_str();
        match model {
            "calculator" => calculator::calculate(ds, &self.options, None),
            "weights22" => crate::weights_manager::Manager::default().run(ds,&self.options),
            "pairs" => crate::distance_pairs::run(ds, self.method.as_deref().unwrap_or(""), &self.x, &self.options),
            "multivariate" => crate::multivariate_plots::run(ds, self.method.as_deref().unwrap_or(""), &self.x, &self.options,active),
            "time_table" => crate::time_groups::export(ds, active, &self.options),
            "matrix" => crate::scatter_matrix::run(ds, &self.x, &self.options),
            "averages" => crate::mean_comparison::run(ds, &self.x, &self.options),
            "scatter" => crate::scatter_plot::run(ds, &self.x, &self.options),
            "distribution" => crate::distributions::run(ds, &self.options),
            "lisa_text_axis" => crate::multivariate_plots::lisa_text_axis(
                ds,
                self.options["field"].as_str().ok_or("Choose a text condition.")?,
            ),
            "category_preview" => crate::classification_profiles::preview(ds, &self.options),
            "category_sources" => Ok(crate::classification_profiles::sources(ds)),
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
                        "density30" => crate::cluster::density::run(ds,&self.x,&self.options),
                        "match22" => crate::cluster::partition_validation::matching(ds,&self.x,&self.options,active),
                        "validity22" => crate::cluster::partition_validation::run(ds,&self.x,&self.options,active),
                        "regional21" => crate::cluster::regionalization::run(ds,&self.x,&self.options,active),
                        "spatial21" => crate::cluster::spatial_clustering::run(ds,&self.x,&self.options,active),
                        "spectral" => crate::spectral::run(ds, &self.x, &self.options),
                        "maxp" => crate::azp::maxp_with_weights(ds, &self.x, &self.options, active),
                        "azp" => crate::azp::run_with_weights(ds, &self.x, &self.options, active),
                        _ => crate::lesson_cluster::run(ds, method, &self.x, &self.options),
                    }
                }
            }
            "text_column" if self.x.len() == 1 => ds.text_column(&self.x[0]),
            "conversion_preview" => ds.conversion_preview(self.options.clone()),
            "statmap" => crate::dataset::statistical_maps::run(
                ds,
                self.method.as_deref().ok_or("Choose a statistical map")?,
                &self.x,
                &self.options,
            ),
            "geometry" => crate::dataset::planar_geometry::preview(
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
                let mut data = json!({"keys":ds.keys,"columns":columns,"geometry":geometry,"epsg":ds.epsg,"fields":ds.columns});
                if matches!(self.method.as_deref(), Some("conditional" | "HISTOGRAM")) {
                    data["textConditions"] = ds.text_conditions();
                }
                Ok(data)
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
            m if regression_command(m) => {
                let w;
                let transform = self.weights_transform.as_deref().unwrap_or("row");
                if self.weights_transform.is_some()
                    && (!matches!(transform, "row" | "binary" | "original")
                        || matches!(self.weights.as_deref(), None | Some("none"))
                        || model == "skater_reg"
                        || self.raw_multipliers())
                {
                    return Err("Check the regression weights transform".into());
                }
                if transform != "row"
                    && (!matches!(
                        model,
                        "slx"
                            | "ols"
                            | "lag"
                            | "error"
                            | "sdm"
                            | "sdem"
                            | "tsls"
                            | "gm_lag"
                            | "gm_sdm"
                            | "gm_error"
                    ) || (self.options.get("regimes").is_some() && !matches!(model, "ols" | "slx")))
                {
                    return Err(
                        "Unsupported weight scale for this model or regime layout"
                            .into(),
                    );
                }
                let weights = match self.weights.as_deref().unwrap_or("none") {
                    "none" => None,
                    "csr" => {
                        let csr = self
                            .csr
                            .as_ref()
                            .ok_or("Missing CSR matrix")?
                            .build(ds.keys.len())?;
                        if self.raw_multipliers() {
                            return crate::regression::individual_multipliers(
                                ds,
                                &csr,
                                &self.options,
                            );
                        }
                        w = if model == "skater_reg" {
                            csr.skater_graph(ds)?
                        } else {
                            csr.for_model(ds, transform, self.allows_zero_rows())?
                        };
                        Some(&w)
                    }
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
                let binary;
                let weights = if transform != "row" && weights.is_some_and(|g| g.numeric.is_none())
                {
                    binary = crate::regression::csr::CsrWeights::from_rows(
                        &weights.unwrap().neighbors,
                        None,
                    )?
                    .transformed(ds, transform)?;
                    Some(&binary)
                } else {
                    weights
                };
                if matches!(model, "dgp" | "monte_carlo") {
                    return crate::regression::simulation::run(
                        ds,
                        weights,
                        model,
                        &self.x,
                        &self.options,
                    );
                }
                if post_estimation(model) {
                    return crate::regression::post_estimation(
                        ds,
                        weights,
                        model,
                        self.y.as_deref(),
                        &self.x,
                        &self.options,
                    );
                }
                crate::regression::fit_with_options(
                    ds,
                    weights,
                    model,
                    self.y.as_deref().ok_or("Choose a dependent variable")?,
                    &self.x,
                    &self.options,
                )
            }
            _ => Err("Unknown statistical command".into()),
        }
    }
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase", deny_unknown_fields)]
struct WorkspaceQuery {
    #[serde(rename = "model")]
    _model: String,
    #[serde(default)]
    fields: Vec<String>,
    key: Option<String>,
    #[serde(default)]
    offset: usize,
    #[serde(default)]
    limit: usize,
    #[serde(default)]
    selected_only: bool,
}

impl Data {
    // Read source keys in source order independently of table sort or page.
    // Only explicitly requested cells leave the numeric core.
    fn workspace_rows(&self, request: Value) -> Result<Value, String> {
        let q: WorkspaceQuery = serde_json::from_value(request).map_err(|e| e.to_string())?;
        if q.fields.len() > 32 || q.limit > 200 ||
            (q.key.is_some() && (q.offset != 0 || q.selected_only)) {
            return Err("Use a single key or a page of up to 200 rows and 32 columns".into());
        }
        let ds = self.table.dataset();
        let store = &self.table.store;
        let indices = q.fields.iter().map(|f|
            ds.columns.iter().position(|s|s==f).ok_or("Unknown table field")
        ).collect::<Result<Vec<_>,_>>()?;
        let selection = store.bits();
        let row = |slot:usize| json!({"key":ds.keys[slot],"selected":selection[slot]!=0,
            "values":indices.iter().map(|&i|ds.cell(slot,i)).collect::<Vec<_>>()});
        let rows = if let Some(key) = q.key {
            vec![row(ds.index(&key).ok_or("Unknown source row")?)]
        } else {
            (0..ds.keys.len()).filter(|&i|!q.selected_only || selection[i]!=0)
                .skip(q.offset).take(q.limit).map(row).collect()
        };
        let mut result = json!({"rows":rows,"fields":q.fields,"offset":q.offset,
            "rowCount":ds.keys.len(),"selectedCount":store.count(),"revision":store.revision().to_string()});
        if q.limit==0 && q.fields.is_empty() {
            result["columns"] = json!(ds.columns);
            result["numeric"] = json!(ds.numeric_names());
            result["selectedKeys"] = json!(ds.keys.iter().zip(selection)
                .filter(|(_,v)|**v!=0).take(200).map(|(k,_)|k).collect::<Vec<_>>());
        }
        Ok(result)
    }

    /// Compute the geographic extent on demand from source features, never
    /// from the camera, background layers or the padded render bounds.
    fn project_information(&self, source_bounds: bool) -> Value {
        let ds = self.table.dataset();
        fn extend(bounds: &mut Option<[f64; 4]>, [x, y]: [f64; 2]) {
            let b = bounds.get_or_insert([x, y, x, y]);
            b[0] = b[0].min(x);
            b[1] = b[1].min(y);
            b[2] = b[2].max(x);
            b[3] = b[3].max(y);
        }
        let mut bounds = None;
        let mut source = None;
        let mut valid = source_bounds;
        // For projected layers, extrema need not be the projections of
        // the corners of the geographic bounding box. Visit every vertex.
        let mut include = |p: &[f64; 2]| {
            extend(&mut bounds, *p);
            if valid {
                match crate::projection::working_xy(ds.epsg, *p, true) {
                    Ok(xy) => extend(&mut source, xy),
                    Err(_) => valid = false,
                }
            }
        };
        if ds.epsg != 0 {
            for geometry in &ds.geometries {
                match geometry {
                    Geometry::Empty => (),
                    Geometry::Point(p) => include(p),
                    Geometry::Polygons(parts) => parts.iter().flatten().flatten().for_each(&mut include),
                }
            }
        }
        let fields = ds.columns.len();
        let groups = self.theme.time.as_ref().map(|t| t.groups.as_slice()).unwrap_or_default();
        let grouped = groups.iter().map(|g| g.fields.iter().filter(|f|!f.is_empty()).count().saturating_sub(1)).sum::<usize>();
        json!({"layer":self.name,"layerCount":self.layers.len(),"records":ds.keys.len(),
            "fields":fields,"tableColumns":fields.saturating_sub(grouped),"tableGroups":groups.len(),
            "sourceEpsg":(ds.epsg!=0).then_some(ds.epsg),"boundsWgs84":bounds,
            "boundsSource":if valid { source } else { None },
            "selected":self.table.store.count(),"activeWeights":self.weights_manager.active})
    }

    pub fn study(&self, spec: Value) -> Result<Value, String> {
        let ds=self.table.dataset();
        if spec["model"] == "time_page" {
            let position = |key:&str| spec[key].as_u64().and_then(|v|usize::try_from(v).ok())
                .ok_or_else(||format!("Invalid space-time {key}"));
            return self.time_page(position("start")?,position("limit")?);
        }
        if spec["model"] == "shape_output" {
            let shape: crate::dataset::shape_tools::Shape = serde_json::from_value(spec["shape"].clone())
                .map_err(|e| e.to_string())?;
            let epsg = serde_json::from_value(spec["epsg"].clone()).map_err(|_| "Invalid EPSG")?;
            return shape.output(self, epsg);
        }
        if spec["model"] == "export_project" {
            let name = spec["name"].as_str().ok_or("Missing layer name")?;
            let subset = spec["selectedOnly"].as_bool().ok_or("Specify the export scope")?;
            let epsg = serde_json::from_value(spec["epsg"].clone()).map_err(|_| "Invalid EPSG")?;
            let bytes = if let Some(plan) = spec.get("shape") {
                let shape: crate::dataset::shape_tools::Shape = serde_json::from_value(plan.clone())
                    .map_err(|e| e.to_string())?;
                if subset || !crate::projection::supported(epsg) {
                    return Err("Expected a complete layer and a supported output CRS".into());
                }
                shape.build(self, name.into())?.export_project(name.into(), false, epsg)?
            } else {
                self.export_project(name.into(), subset, epsg)?
            };
            return String::from_utf8(bytes).map(Value::String).map_err(|e| e.to_string());
        }
        if spec["model"]=="project_info" {return Ok(self.project_information(spec["sourceBounds"] == true))}
        if spec["model"]=="field_info" {
            let i=ds.columns.iter().position(|f|spec["field"]==f.as_str()).ok_or("Unknown table field")?;
            return Ok(ds.variable_info().swap_remove(i));
        }
        if spec["model"]=="workspace" {return self.workspace_rows(spec)}
        if spec["model"]=="map_image" {return Ok(self.image_snapshot())}
        if spec["model"]=="weights22" && spec["options"]["action"]=="selectionCount" {
            let store = &self.table.store;
            if store.is_active() || spec["options"]["base"] != store.revision().to_string() {
                return Err("Selection changed. Review the current counts and retry.".into());
            }
            let source = serde_json::from_value(spec["options"]["name"].clone())
                .map_err(|_| "No active weights")?;
            let mask = self.weights_manager.save_mask(store.bits(), &source)?;
            return Ok(json!({"included":mask.iter().filter(|&&v|v!=0).count()}));
        }
        if spec["model"]=="calculator" {
            return calculator::calculate(ds, &spec["options"], Some(&self.weights_manager));
        }
        if spec["model"]=="weights22" {return self.weights_manager.run(ds,&spec["options"])}
        let spec=Spec::parse(spec)?;
        if spec.weights.as_deref()==Some("active") {
            if let Some(entry)=self.weights_manager.current(){
                return spec.run_with_entry(ds, entry);
            }
        }
        let active=if spec.weights.as_deref()==Some("active"){self.analysis.as_ref().map(|a|&a.weights)}else{None};
        spec.run(ds,active)
    }
}
