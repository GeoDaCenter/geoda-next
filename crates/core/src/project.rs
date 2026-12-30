//! Portable projects. The active layer lives directly in Data so render and
//! selection paths never duplicate it. Inactive layers own independent tables.
use crate::{
    dataset::Dataset,
    model::{Data, Layer},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

// Portable files also contain the originating datasets, themes and selections.
pub const MAX_BYTES: usize = 384 * 1024 * 1024;
pub const MAX_LAYER_BYTES: usize = 256 * 1024 * 1024;
const LIMIT: usize = 20;
const FIT: [f32; 3] = [0.5, 0.5, 1.];

#[derive(Deserialize)]
pub struct Edit {
    pub action: String,
    #[serde(default)]
    pub index: usize,
    #[serde(default)]
    pub value: Value,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Project {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    map_tool: Option<crate::map_navigation::MapTool>,
    format: String,
    version: u32,
    active: usize,
    background: bool,
    #[serde(default,skip_serializing_if="Option::is_none")]
    base_style: Option<crate::tiles::BaseStyle>,
    camera: [f32; 3],
    layers: Vec<Saved>,
    #[serde(default, skip_serializing_if="Vec::is_empty")]
    associations: Vec<crate::layer_associations::Config>,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Saved {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    table_view: Option<crate::table::View>,
    #[serde(rename = "weights22", default, skip_serializing_if = "crate::weights_manager::Manager::empty")]
    weights_manager: crate::weights_manager::Manager,
    #[serde(default, skip_serializing_if="Option::is_none")]
    neighbors: Option<crate::neighbor_highlight::NeighborStyle>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    analysis: Option<crate::analysis::Config>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    appearance: Option<crate::layer_associations::Appearance>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    mean_centers: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    map_style: Option<crate::theme::MapStyle>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    legend_position: Option<[f64; 2]>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    legend_width: Option<u16>,
    name: String,
    visible: bool,
    opacity: f32,
    dataset: Value,
    crc32: u32,
    selected: Vec<String>,
    x: String,
    y: String,
    field: String,
    method: String,
    k: usize,
    breaks: Vec<f64>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    profiles: Vec<crate::classification_profiles::Definition>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    time: Option<crate::time_groups::Config>,
}
// Logical pixels. Zero restores automatic sizing without storing a window size.
fn checked_width(width: Option<u16>) -> Result<Option<u16>, String> {
    match width {
        None | Some(0) => Ok(None),
        Some(140..=480) => Ok(width),
        _ => Err("Legend width must be 140–480 pixels or 0 for automatic.".into()),
    }
}

fn checked_position(value: Option<[f64; 2]>) -> Result<Option<[f64; 2]>, String> {
    if value.iter().flatten().all(|v| (0.0..=1.0).contains(v)) {
        Ok(value)
    } else {
        Err("Legend position must be inside the map.".into())
    }
}

fn valid_name(name: &str) -> bool {
    !name.is_empty() && name.len() <= 1024 && !name.chars().any(char::is_control)
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MergedField {
    pub field: String,
    pub values: Vec<Value>,
}

/// A preview is committed to a specific dataset epoch by the host. The shared
/// implementation validates every source key before changing either view.
#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
pub enum DataEdit {
    History { history: crate::dataset::history::Direction },
    Weights {
        #[serde(rename = "weights22")]
        edit: crate::weights_manager::Edit,
    },
    Categories {
        categories: crate::classification_profiles::Save,
    },
    Variable {
        variable: crate::dataset::column_edits::Edit,
    },
    Shape {
        name: String,
        shape: crate::dataset::shape_tools::Shape,
    },
    Components {
        components: Vec<String>,
        x: Vec<String>,
        options: Value,
    },
    Fields {
        keys: Vec<String>,
        fields: Vec<MergedField>,
        series: Option<crate::time_groups::Series>,
    },
    Field {
        field: String,
        keys: Vec<String>,
        values: Vec<Value>,
    },
    Layer {
        name: String,
        geojson: String,
        #[serde(default)]
        linked: bool,
        #[serde(default)]
        members: Option<Vec<Vec<String>>>,
    },
    Manage {
        action: String,
        index: usize,
        #[serde(default)]
        value: Value,
    },
}

impl Data {
    fn validate_new_layer(&self, name: &str) -> Result<(), String> {
        if !valid_name(name) || name.trim().is_empty() {
            return Err("Choose a valid layer name".into());
        }
        if self.layers.iter().any(|l| {
            l.data
                .as_deref()
                .unwrap_or(self)
                .name
                .eq_ignore_ascii_case(name)
        }) {
            return Err("Choose a unique layer name".into());
        }
        if self.layers.len() >= LIMIT {
            return Err("A project can have up to 20 layers".into());
        }
        Ok(())
    }

    pub fn apply_data(&mut self, edit: DataEdit) -> Result<(), String> {
        self.apply_staged(edit, &[])
    }

    pub fn apply_staged(&mut self, edit: DataEdit, raw: &[u8]) -> Result<(), String> {
        if !raw.is_empty() && !matches!(&edit,DataEdit::Layer{geojson,..} if geojson.is_empty()) {
            return Err("Unexpected layer payload".into());
        }
        if self.table.store.is_active() {
            return Err("Finish the current brush first".into());
        }
        if let Some(time)=&self.theme.time {
            let reserved=|field:&str|time.groups.iter().any(|g|g.name.eq_ignore_ascii_case(field));
            let collision=match &edit {
                DataEdit::Categories { categories }=>reserved(&categories.name),
                DataEdit::Components { components,.. }=>components.iter().any(|c|reserved(c)),
                DataEdit::Fields { fields,.. }=>fields.iter().any(|f|reserved(&f.field)),
                DataEdit::Field { field,.. }=>reserved(field),
                _=>false,
            };
            if collision { return Err("Choose a field name distinct from grouped variables".into()); }
        }
        let targets = match &edit {
            DataEdit::History { history } => {
                if self.analysis.is_some() { return Err("Close the spatial analysis before undoing table edits".into()); }
                self.table.journal.targets(*history)?
            }
            DataEdit::Variable { variable } => variable.targets(),
            _ => &[],
        };
        self.validate_associated_field(targets)?;
        if self.weights_manager.entries.iter().any(|e| targets.contains(&e.id)) {
            return Err("Remove weights that depend on this ID field before editing it".into());
        }
        match edit {
            DataEdit::History { history } => {
                let (theme, plot) = self.table.step_history(history, &self.theme)?;
                self.replace_plot(plot);
                self.theme = theme;
                Ok(())
            }
            DataEdit::Weights { edit } => self.weights_manager.apply(self.table.dataset(),edit),
            DataEdit::Categories { categories } => self.save_categories(categories),
            DataEdit::Variable { variable } => {
                let (theme, plot) =
                    self.table
                        .edit_variable(variable, &self.theme, self.analysis.is_some(), &self.weights_manager)?;
                self.replace_plot(plot);
                self.theme = theme;
                Ok(())
            }
            DataEdit::Shape { name, shape } => {
                self.validate_new_layer(&name)?;
                self.add(shape.build(self, name)?)
            }
            DataEdit::Manage {
                action,
                index,
                value,
            } => {
                if !matches!(action.as_str(), "remove" | "activate" | "rename") {
                    return Err("Unknown layer operation".into());
                }
                self.edit(Edit {
                    action,
                    index,
                    value,
                })?;
                Ok(())
            }
            DataEdit::Components {
                components,
                x,
                options,
            } => {
                if components.is_empty() || components.len() > x.len() || !options.is_object() {
                    return Err("Choose a valid number of principal components.".into());
                }
                let fit = crate::lesson_cluster::pca::fit(self.table.dataset(), &x, &options)?;
                let scores = if let Some(selection) = options.get("componentIndices") {
                    let indices: Vec<usize> = serde_json::from_value(selection.clone())
                        .map_err(|_| "Choose one-based principal component numbers.")?;
                    if indices.len() != components.len() {
                        return Err("Choose one component for each field.".into());
                    }
                    let mut columns: Vec<_> = fit.scores.into_iter().map(Some).collect();
                    indices.into_iter().map(|i| {
                        i.checked_sub(1).and_then(|k| columns.get_mut(k)).and_then(Option::take)
                            .ok_or("Choose distinct valid principal component numbers.")
                    }).collect::<Result<Vec<_>, _>>()?
                } else {
                    fit.scores
                };
                self.table.append_components(components, scores)?;
                self.theme.refresh_fields(self.table.dataset());
                Ok(())
            }
            DataEdit::Fields { keys, fields, series } => {
                let columns: Vec<_> = fields.into_iter().map(|f| (f.field, f.values)).collect();
                if let Some(series) = series {
                    let mut time = self.theme.time.clone().filter(|t| {
                        t.labels == series.before.labels && t.groups == series.before.groups
                    }).ok_or("Time groups changed. Refresh the calculator preview.")?;
                    time.groups.push(crate::time_groups::Group {
                        name: series.name,
                        fields: columns.iter().map(|(f, _)| f.clone()).collect(),
                    });
                    self.table.append_series(keys, columns, &time)?;
                    self.theme.time = Some(time);
                } else {
                    self.table.append_fields(keys, columns)?;
                }
                self.theme.refresh_fields(self.table.dataset());
                Ok(())
            }
            DataEdit::Field {
                field,
                keys,
                values,
            } => {
                self.table.append_fields(keys, vec![(field, values)])?;
                self.theme.refresh_fields(self.table.dataset());
                Ok(())
            }
            DataEdit::Layer {
                name,
                geojson,
                linked,
                members,
            } => {
                let bytes = if raw.is_empty() {
                    geojson.as_bytes()
                } else {
                    raw
                };
                self.validate_new_layer(&name)?;
                if bytes.len() > MAX_LAYER_BYTES {
                    return Err("Result larger than 256 MiB".into());
                }
                let dataset = Dataset::from_geojson(bytes)?;
                let mut next = Self::new(name, dataset)?;
                if linked || members.is_some() {
                    if members
                        .as_ref()
                        .is_some_and(|m| linked || m.len() != next.rows.len())
                    {
                        return Err("Inconsistent layer membership".into());
                    }
                    let mut slots = vec![];
                    for (i, key) in next.table.dataset().keys.iter().enumerate() {
                        let sources = members
                            .as_ref()
                            .map_or(std::slice::from_ref(key), |m| &m[i]);
                        // Validate every source, even after finding the first selected member.
                        let mut selected = false;
                        for k in sources {
                            let source =
                                self.table.dataset().index(k).ok_or("Unknown layer key")?;
                            selected |= self.table.store.bits()[source] != 0;
                        }
                        if selected {
                            slots.push(i);
                        }
                    }
                    next.table
                        .store
                        .restore(&slots)
                        .map_err(|e| e.to_string())?;
                    next.plot.set_selection(next.table.store.bits());
                }
                self.add(next)
            }
        }
    }
}

impl Data {
    pub fn active(&self) -> usize {
        self.layers
            .iter()
            .position(|l| l.data.is_none())
            .expect("active row domain")
    }
    pub fn map_selectable(&self) -> bool {
        // The current layer owns the selection even when an overlay
        // supplies the visible geometry (Vol. 1, Fig. 3.23).
        self.table.dataset().epsg != 0 && (self.map_opacity() > 0. ||
            self.layers.iter().any(|layer| {
                layer.visible && layer.data.as_ref().is_some_and(|d| {
                    d.table.dataset().epsg != 0 &&
                        (layer.opacity > 0. || d.appearance.as_ref().is_some_and(|s| s.visible))
                })
            }))
    }
    pub fn metadata(&self) -> Value {
        let layers: Vec<_> = self
            .layers
            .iter()
            .map(|l| {
                let d = l.data.as_deref().unwrap_or(self);
                let mut layer=json!({"name":d.name,"visible":l.visible,"opacity":l.opacity,"rows":d.rows.len(),
                "epsg":d.table.dataset().epsg,"active":l.data.is_none()});
                if self.layers.len()>1 {
                    layer["fields"]=json!(d.table.dataset().columns);
                    if l.data.is_some() {layer["selected"]=json!(d.table.store.count());}
                    layer["polygons"]=json!(!d.polygons.is_empty());
                }
                if d.mean_centers {layer["meanCenters"]=json!(true);}
                if let Some(style)=&d.appearance {layer["appearance"]=json!(style);}
                layer
            })
            .collect();
        let mut info=json!({"layers":layers,"background":self.background,"coverage":self.coverage(),"camera":self.camera,"cameraBounds":self.camera_bounds(),"minZoom":self.min_zoom()});
        info["legendPosition"] = json!(self.legend_position);
        info["legendWidth"] = json!(self.legend_width);
        if self.layers.len() > 1 || self.layers[0].view_id != 0 {
            info["viewIds"] = json!(self.layers.iter().map(|l| l.view_id).collect::<Vec<_>>());
        }
        if self.layers.len() > 1 {
            info["mapSelectable"] = json!(self.map_selectable());
        }
        if let Some(style)=self.base_style {
            info["baseMap"]=json!(style);
            if style.source.online() {info["mapExtent"]=json!(self.extent);}
            info["mapLibreCoverage"]=json!(crate::tiles::covers(self.extent));
            info["mapOpacity"]=json!(self.map_opacity());
        }
        if self.map_tool != crate::map_navigation::MapTool::Select { info["mapTool"]=json!(self.map_tool); }
        if self.polygons.is_empty() && self.table.dataset().epsg != 0 {
            info["pointLayer"]=json!(true);
        }
        if let Some(active)=&self.weights_manager.active {
            info["activeWeights"]=json!(active);
            if let Some(style)=self.neighbor_style() { info["neighbors"]=json!(style); }
            info["weightNames"]=json!(self.weights_manager.entries.iter().map(|e|&e.name).collect::<Vec<_>>());
        }
        if let Some(view) = &self.table.view { info["tableView"] = json!(view); }
        if self.table.dataset().source_order { info["sourceOrder"]=json!(true); }
        self.table.dataset().describe_dbf(&mut info);
        self.table.journal.describe(&mut info);
        if !self.weights_manager.entries.is_empty() {
            info["weightFields"]=json!(self.weights_manager.entries.iter().map(|e|&e.id).collect::<Vec<_>>());
        }
        if let Some(previous)=&self.table.previous { previous.describe(&mut info); }
        if !self.associations.is_empty() { info["associations"]=json!(self.association_config()); }
        info
    }

    fn switch(&mut self, index: usize) {
        let current = self.active();
        if current == index {
            return;
        }
        let mut stack = std::mem::take(&mut self.layers);
        let mut next = stack[index].data.take().unwrap();
        next.associations=std::mem::take(&mut self.associations);
        next.camera = self.camera;
        next.map_tool = Default::default();
        next.background = self.background;
        next.base_style = self.base_style;
        std::mem::swap(self, &mut next);
        stack[current].data = Some(next);
        self.layers = stack;
    }

    // Always normalize from the original f64 coordinates. Repeated layer
    // changes must not accumulate f32 reprojection error.
    fn fit(&mut self) {
        let mut lo = [f64::INFINITY; 2];
        let mut hi = [f64::NEG_INFINITY; 2];
        for l in &self.layers {
            let d = l.data.as_deref().unwrap_or(self);
            if d.table.dataset().epsg == 0 {
                continue;
            }
            for j in 0..2 {
                lo[j] = lo[j].min(d.bounds[j]);
                hi[j] = hi[j].max(d.bounds[j] + d.bounds[j + 2]);
            }
        }
        let bounds = if lo[0].is_finite() {
            [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]]
        } else {
            [-1., -1., 2., 2.]
        };
        self.reframe(bounds);
        for d in self.layers.iter_mut().filter_map(|l| l.data.as_deref_mut()) {
            d.reframe(bounds)
        }
        self.camera = FIT;
    }

    pub fn add(&mut self, data: Data) -> Result<(), String> {
        self.add_layer(data, false)
    }

    fn move_layer(&mut self, mut i: usize, dest: usize) {
        while i != dest {
            let next = if i < dest { i + 1 } else { i - 1 };
            self.layers.swap(i, next);
            for link in &mut self.associations {
                link.move_layer(i, Some(next));
            }
            i = next;
        }
    }

    /// Map > Add Map Layer keeps the active table and inserts below it.
    /// Derived data and ordinary table imports still activate their result.
    pub fn add_layer(&mut self, mut data: Data, overlay: bool) -> Result<(), String> {
        if self.table.store.is_active() {
            return Err("Finish the current brush first".into());
        }
        if self.layers.len() >= LIMIT || data.layers.len() != 1 {
            return Err("Add one dataset at a time, up to 20 layers".into());
        }
        data.layers.clear();
        let view_id = self.layers.iter().map(|l| l.view_id).max().unwrap_or(0) + 1;
        self.layers.push(Layer {
            view_id,
            data: Some(Box::new(data)),
            visible: true,
            opacity: 1.,
        });
        if overlay {
            self.move_layer(self.layers.len() - 1, self.active());
        } else {
            self.switch(self.layers.len() - 1);
        }
        self.fit();
        Ok(())
    }

    // Return true only if the table's row domain changed.
    pub fn edit(
        &mut self,
        Edit {
            action,
            index: i,
            value,
        }: Edit,
    ) -> Result<bool, String> {
        if self.table.store.is_active() {
            return Err("Finish the current brush first".into());
        }
        let n = self.layers.len();
        if i >= n {
            return Err("Unknown layer".into());
        }
        let active = self.active();
        match action.as_str() {
            "rename" => {
                let name = value.as_str().unwrap_or("").trim();
                if !valid_name(name)
                    || name.len() > 128
                    || self.layers.iter().enumerate().any(|(j, l)| {
                        j != i
                            && l.data
                                .as_deref()
                                .unwrap_or(self)
                                .name
                                .eq_ignore_ascii_case(name)
                    })
                {
                    return Err("Choose a unique layer name (1–128 bytes)".into());
                }
                if active == i {
                    self.name = name.to_owned();
                } else {
                    self.layers[i].data.as_mut().unwrap().name = name.to_owned();
                }
            }
            "neighbors" => {
                if i!=active || self.weights_manager.current().is_none(){
                    return Err("Choose active weights for this map first.".into());
                }
                self.neighbors=serde_json::from_value(value).map_err(|_|"Invalid neighbor colors.")?;
            }
            "maptool" => {
                self.map_tool=serde_json::from_value(value).map_err(|_|"Invalid map tool.")?;
            }
            "navigate" => self.navigate(serde_json::from_value(value).map_err(|_|"Invalid map gesture.")?)?,
            "mapstyle" | "legend" => {
                if i != active { return Err("Select the active map first.".into()); }
                let position = match value.get("position") {
                    Some(p) => checked_position(serde_json::from_value(p.clone())
                        .map_err(|_| "Expected two legend coordinates or null.")?)?,
                    None if action == "legend" && value.get("width").is_none() =>
                        return Err("Missing legend position or width.".into()),
                    None => self.legend_position,
                };
                let width = match value.get("width") {
                    Some(w) => checked_width(Some(serde_json::from_value(w.clone())
                        .map_err(|_| "Expected an integer legend width.")?))?,
                    None => self.legend_width,
                };
                if action == "mapstyle" {
                    self.theme.change_style(value)?;
                    self.sync_point_border();
                }
                self.legend_position = position;
                self.legend_width = width;
            }
            "fitlayer" | "fitselection" => self.fit_layer(i, action == "fitselection")?,
            "appearance" => {
                let source=self.layers[i].data.as_mut().ok_or("Style the current map through its legend.")?;
                let opacity=value.get("opacity").and_then(Value::as_f64).filter(|v|(0.0..=1.0).contains(v)).ok_or("Invalid opacity.")?;
                let style:Option<crate::layer_associations::Appearance>=serde_json::from_value(value["style"].clone()).map_err(|_|"Invalid layer style.")?;
                if let Some(s)=&style {s.validate(source)?;}
                source.set_appearance(style);
                self.layers[i].opacity=opacity as f32;
            }
            "move" => {
                let dest=value.as_u64().filter(|&j|j<n as u64).ok_or("Invalid layer position.")? as usize;
                self.move_layer(i, dest);
            }
            "associate" => self.set_association(i,value)?,
            "clear_association" => self.clear_association(i)?,
            "select_unmatched" => self.select_unmatched(i)?,
            "select_associated" => {
                self.select_associated(i)?;
                self.switch(i);
                return Ok(true);
            }
            "activate" => {
                self.switch(i);
                return Ok(i != active);
            }
            "remove" if n > 1 => {
                if active == i {
                    self.switch(if i == 0 { 1 } else { i - 1 })
                }
                self.remove_associated_layer(i);
                self.layers.remove(i);
                self.fit();
                return Ok(i == active);
            }
            "up" | "down" => {
                let j=if action=="up" {i+1} else {i.wrapping_sub(1)};
                if j>=n {return Err("Layer is already at the edge".into());}
                self.layers.swap(i,j);
                for relation in &mut self.associations {relation.move_layer(i,Some(j));}
            }
            "visible" => self.layers[i].visible = value.as_bool().ok_or("Expected visibility")?,
            "opacity" => {
                self.layers[i].opacity = value
                    .as_f64()
                    .filter(|v| (0.0..=1.0).contains(v))
                    .ok_or("Invalid opacity")? as f32
            }
            "refresh" if value.is_null() => {}
            "transparency" => {
                let percent = serde_json::from_value(value).map_err(|_| "Invalid map transparency.")?;
                self.set_map_transparency(percent)?;
            }
            "basemap" => {
                let style: crate::tiles::BaseStyle = serde_json::from_value(value).map_err(|_|"Invalid base map style")?;
                if style.source==crate::tiles::Source::MapLibre && !crate::tiles::covers(self.extent){
                    return Err("Outside the offline MapLibre tiles. Select Natural Earth.".into());
                }
                self.base_style=Some(style.validate()?);
                self.background=true;
            }
            "background" => self.background = value.as_bool().ok_or("Expected basemap toggle")?,
            "camera" => {
                let camera = serde_json::from_value(value).map_err(|_| "Invalid camera")?;
                if !self.valid_camera(camera) {
                    return Err("Invalid camera".into());
                }
                self.camera = camera;
            }
            _ => return Err("Invalid layer action".into()),
        }
        Ok(false)
    }

    /// File → Save As creates a new, independent layer. Do not copy graph
    /// indices, fitted results, hidden layers or brush state into the subset.
    pub fn export_project(
        &self,
        name: String,
        selected_only: bool,
        epsg: u32,
    ) -> Result<Vec<u8>, String> {
        if self.table.store.is_active() || !valid_name(&name) || name.trim().is_empty() {
            return Err("Finish selecting features and enter a layer name".into());
        }
        let ds = self.table.dataset();
        let records = ds.keys.iter().enumerate()
            .filter(|(i, _)| !selected_only || self.table.store.bits()[*i] != 0)
            .map(|(i, key)| {
                let row = (0..ds.columns.len()).map(|j| ds.cell(i, j)).collect();
                Ok((key.clone(), ds.geometries[i].clone(), row))
            });
        // Core geometry is already WGS84. Only the source CRS metadata changes.
        let mut layer = Dataset::from_rows(epsg, ds.columns.clone(), records)?;
        layer.source_order = ds.source_order;
        layer.copy_formats(ds)?;
        let bytes = Self::new(name, layer)?.save()?;
        if bytes.len() > 96 * 1024 * 1024 {
            return Err("Export a smaller project or select fewer features".into());
        }
        Ok(bytes)
    }

    pub fn save(&self) -> Result<Vec<u8>, String> {
        if self.table.store.is_active() {
            return Err("Finish the current brush before saving".into());
        }
        let mut layers = Vec::new();
        let mut bytes = 0;
        for l in &self.layers {
            let d = l.data.as_deref().unwrap_or(self);
            if !valid_name(&d.name) {
                return Err("Invalid layer name".into());
            }
            let t = &d.theme;
            let dataset = d.table.dataset().snapshot();
            let raw = serde_json::to_vec(&dataset).map_err(|e| e.to_string())?;
            bytes += raw.len();
            if bytes > MAX_BYTES {
                return Err("Project exceeds 384 MiB".into());
            }
            let selected = d
                .table
                .dataset()
                .keys
                .iter()
                .zip(d.table.store.bits())
                .filter(|(_, b)| **b != 0)
                .map(|(k, _)| k.clone())
                .collect();
            layers.push(Saved {
                table_view: d.table.view.clone(),
                weights_manager: d.weights_manager.clone(),
                neighbors: d.neighbor_style(),
                analysis: d.analysis.as_ref().map(|a| a.config.clone()),
                appearance: d.appearance.clone(),
                mean_centers: d.mean_centers,
                map_style: d.theme.style.clone(),
                legend_position: d.legend_position,
                legend_width: d.legend_width,
                name: d.name.clone(),
                visible: l.visible,
                opacity: l.opacity,
                dataset,
                crc32: crc32fast::hash(&raw),
                selected,
                x: t.x.clone(),
                y: t.y.clone(),
                field: t.field.clone(),
                method: t.method.clone(),
                k: t.k,
                breaks: t.breaks.clone(),
                profiles: t.profiles.clone(),
                time: t.time.clone(),
            });
        }
        let project = Project {
            map_tool: (self.map_tool != crate::map_navigation::MapTool::Select).then_some(self.map_tool),
            format: "GeoDa Next".into(),
            version: if layers.iter().any(|l| l.analysis.is_some()) {
                2
            } else {
                1
            },
            active: self.active(),
            associations: self.association_config(),
            camera: self.camera,
            background: self.background,
            base_style: self.base_style,
            layers,
        };
        let bytes = serde_json::to_vec(&project).map_err(|e| e.to_string())?;
        if bytes.len() > MAX_BYTES {
            return Err("Project exceeds 384 MiB".into());
        }
        Ok(bytes)
    }

    pub fn from_project(bytes: &[u8]) -> Result<Self, String> {
        if bytes.len() > MAX_BYTES {
            return Err("Project exceeds 384 MiB".into());
        }
        let p: Project =
            serde_json::from_slice(bytes).map_err(|e| format!("Invalid project: {e}"))?;
        if p.format != "GeoDa Next"
            || p.version
                != if p.layers.iter().any(|l| l.analysis.is_some()) {
                    2
                } else {
                    1
                }
            || p.active >= p.layers.len()
            || p.layers.len() > LIMIT
        {
            return Err("Invalid or unsupported project version, layers or camera".into());
        }
        let mut layers = Vec::new();
        for l in p.layers {
            if !valid_name(&l.name) || !(0.0..=1.0).contains(&l.opacity) {
                return Err("Invalid layer settings".into());
            }
            if crc32fast::hash(&serde_json::to_vec(&l.dataset).map_err(|e| e.to_string())?)
                != l.crc32
            {
                return Err(format!("Dataset checksum mismatch: {}", l.name));
            }
            let mut d = Self::new(l.name, Dataset::from_snapshot(l.dataset)?)?;
            d.layers.clear();
            if let Some(s)=&l.appearance {s.validate(&d)?;}
            d.appearance=l.appearance;
            d.mean_centers=l.mean_centers;
            if d.mean_centers && !d.polygons.is_empty() {
                return Err("Expected point geometry for Mean Centers.".into());
            }
            d.weights_manager=l.weights_manager;
            d.weights_manager.validate(d.table.dataset())?;
            d.neighbors=l.neighbors;
            if d.neighbors.is_some() && d.weights_manager.current().is_none(){
                return Err("Neighbor display requires active weights.".into());
            }
            if let Some(config) = l.analysis {
                d.analyze(config)?;
            }
            if let Some(time) = l.time {
                time.validate(d.table.dataset())?;
                d.theme.time = Some(time);
            }
            if let Some(view) = l.table_view {
                d.table.set_view(view, d.analysis.is_some())?;
            }
            d.theme.profiles = l.profiles;
            d.set_theme(&l.x, &l.y, &l.field, &l.method, l.k)?;
            d.theme.apply_style(l.map_style)?;
            d.restore_point_border();
            d.legend_position = checked_position(l.legend_position)?;
            d.legend_width = checked_width(l.legend_width)?;
            if d.theme.breaks != l.breaks {
                return Err("Classification changed on restore".into());
            }
            let mut ids = l
                .selected
                .iter()
                .map(|k| d.table.dataset().index(k).ok_or("Missing selected row key"))
                .collect::<Result<Vec<_>, _>>()?;
            ids.sort_unstable();
            d.table.store.restore(&ids).map_err(|e| e.to_string())?;
            d.plot.set_selection(d.table.store.bits());
            layers.push(Layer {
                view_id: layers.len() as u64,
                data: Some(Box::new(d)),
                visible: l.visible,
                opacity: l.opacity,
            });
        }
        let mut d = *layers[p.active].data.take().unwrap();
        d.layers = layers;
        if d.layers.len() > 1 {
            d.fit()
        }
        for config in p.associations {d.install_association(config,false)?;}
        d.background = p.background;
        d.base_style = p.base_style.map(crate::tiles::BaseStyle::validate).transpose()?;
        if !d.valid_camera(p.camera) {
            return Err("Invalid camera".into());
        }
        d.camera = p.camera;
        d.map_tool = p.map_tool.unwrap_or_default();
        Ok(d)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::csv;
    fn sample(name: &str) -> Data {
        let opts = csv::Options {
            id: Some("id".into()),
            ..Default::default()
        };
        let ds = csv::read(b"id,x,y\n01,1,23\n02,4,\n03,5,29\n", &opts).unwrap();
        Data::new(name.to_string(), ds).unwrap()
    }
    fn edit(action: &str, index: usize, value: Value) -> Edit {
        Edit {
            action: action.into(),
            index,
            value,
        }
    }
    #[test]
    fn legend_placement_is_validated_and_layer_local() {
        let mut d = sample("a");
        let old = d.save().unwrap();
        assert_eq!(Data::from_project(&old).unwrap().legend_position, None);
        d.edit(edit("legend", 0, json!({"position":[0.75,0.25]}))).unwrap();
        d.edit(edit("legend", 0, json!({"width":284}))).unwrap();
        for width in [json!(139), json!(481), json!(177.5), json!("300")] {
            assert!(d.edit(edit("legend", 0, json!({"width":width,"position":null}))).is_err());
        }
        for position in [json!([2,0]), json!([0]), json!(["0",1])] {
            assert!(d.edit(edit("legend", 0, json!({"position":position}))).is_err());
        }
        d.add(sample("b")).unwrap();
        let mut restored = Data::from_project(&d.save().unwrap()).unwrap();
        restored.edit(edit("activate", 0, Value::Null)).unwrap();
        assert_eq!(restored.legend_position, Some([0.75,0.25]));
        assert_eq!(restored.legend_width, Some(284));
        restored.edit(edit("legend", 0, json!({"width":0}))).unwrap();
        assert_eq!(restored.legend_width, None);
        restored.edit(edit("activate", 1, Value::Null)).unwrap();
        assert_eq!(restored.legend_position, None);
        assert_eq!(restored.legend_width, None);
    }
    #[test]
    fn invalid_project_never_partially_loads() {
        let mut data = sample("a");
        data.table.rows("0", "replace", &["01".into()]).unwrap();
        let bytes = data.save().unwrap();
        assert_eq!(Data::from_project(&bytes).unwrap().save().unwrap(), bytes);
        for (pointer, invalid) in [
            ("/version", json!(2)),
            ("/active", json!(1)),
            ("/camera", json!([0., 0., 27.])),
            ("/layers/0/dataset/rows/0/1", json!(8)),
            ("/layers/0/selected", json!(["01", "01"])),
            ("/layers/0/selected", json!(["99"])),
            ("/layers/0/breaks", json!([99.])),
            ("/layers/0/opacity", json!(-1.)),
        ] {
            let mut obj: Value = serde_json::from_slice(&bytes).unwrap();
            *obj.pointer_mut(pointer).unwrap() = invalid;
            assert!(
                Data::from_project(&serde_json::to_vec(&obj).unwrap()).is_err(),
                "{}",
                pointer
            );
        }
        assert!(Data::from_project(&bytes[..bytes.len() / 2]).is_err());
    }

    #[test]
    fn add_map_layer_preserves_domain_selection_and_stack() {
        let mut d = sample("a");
        d.table.rows("0", "replace", &["02".into()]).unwrap();
        d.add_layer(sample("b"), true).unwrap();
        d.add_layer(sample("c"), true).unwrap();
        assert_eq!(d.metadata()["viewIds"], json!([1, 2, 0]));
        let mut d = Data::from_project(&d.save().unwrap()).unwrap();
        assert_eq!((d.active(), d.name.as_str()), (2, "a"));
        assert_eq!(d.table.store.bits(), &[0, 1, 0]);
        assert_eq!(d.metadata()["layers"][0]["name"], "b");
        d.add(sample("result")).unwrap();
        assert_eq!((d.active(), d.name.as_str()), (3, "result"));
    }

    #[test]
    fn overlay_keeps_the_current_map_selectable() {
        let map = || {
            let ds = crate::dataset::Dataset::from_geojson(
                include_bytes!("../../../assets/demo/ChicagoCCA.geojson")
            ).unwrap();
            Data::new("ChicagoCCA".into(), ds).unwrap()
        };
        let mut d = map();
        d.add_layer(sample("no geometry"), true).unwrap();
        d.edit(edit("visible", 1, json!(false))).unwrap();
        assert!(!d.map_selectable());
        d.add_layer(map(), true).unwrap();
        assert_eq!(d.map_opacity(), 0.);
        assert!(d.map_selectable());
        assert_eq!(d.metadata()["mapSelectable"], true);
        d.edit(edit("visible", 1, json!(false))).unwrap();
        assert!(!d.map_selectable());
    }

    #[test]
    fn overlapping_keys_are_local_to_the_layer() {
        let mut d = sample("a");
        d.table.rows("0", "replace", &["02".into()]).unwrap();
        d.add(sample("b")).unwrap();
        d.table.rows("0", "replace", &["03".into()]).unwrap();
        d.add(sample("c")).unwrap();
        d.edit(edit("down", 2, Value::Null)).unwrap();
        let mut d = Data::from_project(&d.save().unwrap()).unwrap();
        assert_eq!(d.active(), 1);
        assert_eq!(d.table.store.count(), 0);
        assert!(d.edit(edit("remove", 1, Value::Null)).unwrap());
        assert_eq!(d.name, "a");
        assert_eq!(d.table.store.bits(), &[0, 1, 0]);
        assert!(d.edit(edit("activate", 1, Value::Null)).unwrap());
        assert_eq!(d.table.store.bits(), &[0, 0, 1]);
        let before = d.save().unwrap();
        for invalid in [
            edit("up", 1, Value::Null),
            edit("opacity", 0, json!(1.5)),
            edit("remove", 2, Value::Null),
        ] {
            assert!(d.edit(invalid).is_err());
            assert_eq!(d.save().unwrap(), before);
        }
        let revision = d.table.store.revision();
        d.table
            .store
            .begin(revision, crate::selection::Mode::Replace)
            .unwrap();
        assert!(d.save().is_err());
        assert!(d.add(sample("d")).is_err());
        assert!(d.edit(edit("activate", 0, Value::Null)).is_err());
        d.table.store.cancel().unwrap();
        assert_eq!(d.save().unwrap(), before);
    }
}
