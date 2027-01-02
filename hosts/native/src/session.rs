use super::{App, Data, Event};
use serde::Deserialize;
use serde_json::json;
use std::path::PathBuf;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "lowercase")]
pub enum Command {
    Maplanguage { zh: bool, labels: Option<crate::base::MapLabels> },
    Appearance { dark: bool },
    Mapalpha { value: [u8; 2] },
    Selectionshape {
        epoch: String,
        window: String,
        shape: geoda_plot_core::brushing::BrushShape,
    },
    Applydata {
        epoch: String,
        edit: geoda_plot_core::project::DataEdit,
        source: Option<PathBuf>,
    },
    Mapedit {
        request:u64, epoch:String, edit:geoda_plot_core::project::Edit,
    },
    Mapframe {
        epoch: String, source:geoda_plot_core::tiles::Source,
        camera:[f32;3], bounds:[f32;4], png:String,
    },
    Sqlsubscribe {
        enabled: bool,
    },
    Snapshot {
        request: u64,
        epoch: String,
        directory: PathBuf,
    },
    Study {
        epoch: String,
        request: u64,
        spec: serde_json::Value,
    },
    Subscribe {
        enabled: bool,
    },
    Brush {
        epoch: String,
        brush: geoda_plot_core::selection::Brush,
    },
    Analyze {
        epoch: String,
        config: geoda_plot_core::analysis::Config,
    },
    #[serde(rename = "clear_analysis")]
    ClearAnalysis {
        epoch: String,
    },
    Page {
        epoch: String,
        request: u64,
        start: usize,
        limit: usize,
        sort: Option<usize>,
        desc: bool,
        front: Option<String>,
    },
    Flags {
        epoch: String,
        request: u64,
        start: usize,
        keys: Vec<String>,
    },
    Selectionfilter {
        request: u64,
        epoch: String,
        base: String,
        options: serde_json::Value,
    },
    Rows {
        request: Option<u64>,
        epoch: String,
        base: String,
        mode: String,
        keys: Vec<String>,
    },
    Legend {
        epoch: String,
        base: String,
        field: String,
        method: String,
        k: usize,
        index: usize,
    },
    #[serde(rename = "weights22")]
    EditWeights {
        epoch: String,
        request: u64,
        edit: serde_json::Value,
    },
    Time {
        epoch: String,
        request: u64,
        edit: serde_json::Value,
    },
    Categories {
        epoch: String,
        request: u64,
        edit: serde_json::Value,
    },
    Theme {
        epoch: String,
        x: String,
        y: String,
        field: String,
        method: String,
        k: usize,
    },
    Open {
        path: PathBuf,
        options: Option<geoda_plot_core::csv::Options>,
        fields: Option<geoda_plot_core::shapefile::FieldMap>,
        classic: Option<geoda_plot_core::classification_profiles::Classic>,
        #[serde(default)]
        add: bool,
        #[serde(default)]
        overlay: bool,
    },
    Tableview { epoch: String, view: geoda_plot_core::TableView },
    Save {
        epoch: String,
        path: PathBuf,
    },
    Layer {
        epoch: String,
        edit: geoda_plot_core::project::Edit,
    },
    Action {
        epoch: String,
        base: String,
        action: String,
    },
}

fn check_epoch(actual: u64, expected: &str) -> Result<(), String> {
    if actual.to_string() != expected {
        return Err("StaleEpoch".into());
    }
    Ok(())
}
impl App {
    pub fn command(&mut self, cmd: Command) -> Result<(), String> {
        if self.analysis_job.is_some()
            && matches!(
                &cmd,
                Command::Save { .. }
                    | Command::Open { .. }
                    | Command::Layer { .. }
                    | Command::ClearAnalysis { .. }
            )
        {
            return Err("Wait for the analysis or cancel it".into());
        }
        match cmd {
            Command::Maplanguage { zh, labels } => {
                if self.base.zh != zh || self.base.labels != labels {
                    self.base.labels = labels;
                    self.base.zh = zh;
                    for v in self.views.iter_mut().filter(|v| v.kind.is_map()) {
                        v.repaint_legend(&self.gpu, &self.data, &self.base);
                        v.window.request_redraw();
                    }
                }
            }
            Command::Mapalpha { value } => {
                if self.base.map_alpha != value {
                    self.base.map_alpha = value;
                    for v in self.views.iter_mut().filter(|v| v.kind.is_map()) {
                        v.window.request_redraw();
                    }
                    self.notify();
                }
            }
            Command::Appearance { dark } => {
                if self.base.dark != dark {
                    self.base.dark = dark;
                    // Presentation only. Preserve selection, camera, epoch and project state.
                    for v in &mut self.views {
                        v.window.set_theme(self.base.window_theme());
                        v.preview_pan(&self.gpu, &self.data, &self.base);
                        v.window.request_redraw();
                    }
                }
            }
            Command::Selectionshape { epoch, window, shape } => {
                check_epoch(self.epoch, &epoch)?;
                self.set_brush_shape(&window, shape)?;
            }
            Command::Applydata {
                epoch,
                edit,
                source,
            } => {
                check_epoch(self.epoch, &epoch)?;
                if self.loading || self.analysis_job.is_some() {
                    return Err("Wait for the active operation".into());
                }
                if let Some(path) = source {
                    use std::io::Read;
                    let mut payload = Vec::new();
                    std::fs::File::open(path)
                        .and_then(|file| {
                            file.take(geoda_plot_core::project::MAX_LAYER_BYTES as u64 + 1)
                                .read_to_end(&mut payload)
                        })
                        .map_err(|e| e.to_string())?;
                    if payload.is_empty() {
                        return Err("Empty staged layer".into());
                    }
                    self.data.apply_staged(edit, &payload)?;
                } else {
                    self.data.apply_data(edit)?;
                }
                self.refresh(true);
                println!("GEODA_APPLIED");
            }
            Command::Mapedit {request,epoch,edit} => {
                let error=self.command(Command::Layer{epoch,edit}).err();
                println!("GEODA_MAP_REPLY {}",json!({"request":request,"error":error}));
            }
            Command::Mapframe {epoch,source,camera,bounds,png} => {
                if check_epoch(self.epoch,&epoch).is_ok() && self.data.camera==camera &&
                    self.data.basemap() && source.online() && self.data.base_style.is_some_and(|s|s.source==source) {
                    self.base.frame(camera,bounds,&png)?;
                    self.refresh_maps();
                }
            }
            Command::Sqlsubscribe { enabled } => {
                self.sql_view = enabled;
                if enabled {
                    self.notify();
                }
            }
            Command::Snapshot {
                request,
                epoch,
                directory,
            } => {
                if check_epoch(self.epoch, &epoch).is_err() || self.loading {
                    println!(
                        "GEODA_ARROW {}",
                        json!({"request":request,"error":"Stale or loading dataset"})
                    );
                    return Ok(());
                }
                // Hold the original immutable Arrow arrays, even if the user
                // switches projects while the background writer is running.
                let mut datasets = vec![self.data.table.share()];
                for layer in &self.data.layers {
                    if let Some(d) = layer.data.as_ref() {
                        datasets.push(d.table.share());
                    }
                }
                std::thread::spawn(move || {
                    let export = || -> Result<Vec<usize>, String> {
                        let mut batches = Vec::new();
                        for (i, ds) in datasets.iter().enumerate() {
                            let file =
                                std::fs::File::create_new(directory.join(format!("{i}.arrow")))
                                    .map_err(|e| e.to_string())?;
                            batches.push(ds.write_arrow_batches(file)?);
                        }
                        Ok(batches)
                    };
                    let response = match export() {
                        Ok(batches) => {
                            json!({"request":request,"epoch":epoch,"keys":datasets[0].keys,"layers":datasets.len(),"batches":batches})
                        }
                        Err(error) => json!({"request":request,"error":error}),
                    };
                    println!("GEODA_ARROW {response}");
                });
            }
            Command::Subscribe { enabled } => {
                self.study_views = enabled;
                if enabled {
                    self.notify();
                }
            }
            Command::Brush { epoch, brush } => {
                check_epoch(self.epoch, &epoch)?;
                self.data.table.store.brush(brush)?;
                self.link();
            }
            Command::Study {
                epoch,
                request,
                spec,
            } => {
                if check_epoch(self.epoch, &epoch).is_err() {
                    println!(
                        "GEODA_STUDY {}",
                        json!({"request":request,"error":"StaleEpoch"})
                    );
                    return Ok(());
                }
                // These reads need the active selection and project state.
                if (spec["model"]=="weights22" && spec["options"]["action"]=="selectionCount")
                    || matches!(spec["model"].as_str(),Some("map_image"|"workspace"|"project_info"|"field_info"|"export_project"|"shape_output"|"time_page")) {
                    let msg = match self.data.study(spec) {
                        Ok(result) => json!({"request":request,"epoch":epoch,"result":result}),
                        Err(error) => json!({"request":request,"epoch":epoch,"error":error}),
                    };
                    println!("GEODA_STUDY {msg}");
                    return Ok(());
                }
                let ds = self.data.table.share();
                let jobs = (spec["model"] == "cluster_tool" && spec["method"] == "tsne"
                    && spec.get("job").is_some()).then(|| self.data.tsne_jobs.clone());
                let weighted_calculator = spec["model"] == "calculator"
                    && spec["options"]["steps"].as_array().is_some_and(|steps|
                        steps.iter().any(|step| step["model"] == "weights22"));
                let manager=(spec["model"]=="weights22" || weighted_calculator).then(||self.data.weights_manager.clone());
                let needs_weights = spec["weights"] == "active"
                    || geoda_plot_core::study::Spec::cluster_uses_active_weights(&spec);
                let entry = needs_weights.then(|| self.data.weights_manager.current()).flatten().cloned();
                let fallback = if needs_weights && entry.is_none() {
                    self.data.analysis.as_ref().map(|a| a.weights.clone())
                } else {
                    None
                };
                std::thread::spawn(move || {
                    let answer = if let Some(jobs) = jobs {
                        jobs.command(&ds, &epoch, &spec)
                    } else if let Some(manager)=manager{
                        if weighted_calculator {
                            geoda_plot_core::study::Spec::calculate_with_weights(&ds, &spec["options"], &manager)
                        } else {
                            manager.run(&ds,&spec["options"])
                        }
                    } else {
                        geoda_plot_core::study::Spec::parse(spec).and_then(|query| match entry {
                            Some(matrix) => query.run_with_entry(&ds, &matrix),
                            None => query.run(&ds, fallback.as_ref()),
                        })
                    };
                    let msg = match answer {
                        Ok(result) => json!({"request":request,"result":result,"epoch":epoch}),
                        Err(e) => json!({"request":request,"error":e,"epoch":epoch}),
                    };
                    println!("GEODA_STUDY {msg}");
                });
            }
            Command::Analyze { epoch, config } => {
                check_epoch(self.epoch, &epoch)?;
                if self.loading || self.analysis_job.is_some() || self.data.table.store.is_active()
                {
                    return Err("Busy".into());
                }
                let epoch = self.epoch;
                let ds = self.data.table.share();
                let rows = self.data.rows.clone();
                let cancel = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
                self.analysis_job = Some(cancel.clone());
                let proxy = self.proxy.clone();
                std::thread::spawn(move || {
                    let mut shown = 0;
                    let result = geoda_plot_core::analysis::ResultSet::compute(
                        &ds,
                        &rows,
                        config,
                        |done, total| {
                            let percent = done * 100 / total;
                            if percent > shown {
                                shown = percent;
                                println!("GEODA_PROGRESS {shown}");
                            }
                            !cancel.load(std::sync::atomic::Ordering::Relaxed)
                        },
                    )
                    .map(Box::new);
                    let _ = proxy.send_event(Event::Analyzed(epoch, result));
                });
            }
            Command::ClearAnalysis { epoch } => {
                check_epoch(self.epoch, &epoch)?;
                if self.data.table.store.is_active() {
                    return Err("Finish the current brush first".into());
                }
                self.data.analysis = None;
                self.data.table.view = None;
                self.refresh(false);
            }
            Command::Page {
                epoch,
                request,
                start,
                limit,
                sort,
                desc,
                front,
            } => {
                check_epoch(self.epoch, &epoch)?;
                let (columns, items) = self.data.table.ordered_page(
                    self.data.analysis.as_ref(),
                    start,
                    limit,
                    sort,
                    desc,
                    front.as_deref(),
                )?;
                self.page_keys = items
                    .iter()
                    .map(|r| r["key"].as_str().unwrap().to_owned())
                    .collect();
                let page = json!({"epoch":epoch,"request":request,"rev":self.data.table.store.revision().to_string(),
                    "start":start,"columns":columns,"sourceColumns":self.data.table.dataset().columns.len(),"variables":self.data.table.dataset().variable_info(),"items":items});
                println!("GEODA_PAGE {page}");
            }
            Command::Flags {
                epoch,
                request,
                start,
                keys,
            } => {
                check_epoch(self.epoch, &epoch)?;
                let flags = self.data.table.flags(&keys)?;
                let page = json!({"epoch":epoch,"request":request,"rev":self.data.table.store.revision().to_string(),
                    "start":start,"flags":flags});
                println!("GEODA_PAGE {page}");
            }
            Command::Selectionfilter { request, epoch, base, options } => {
                let msg = match check_epoch(self.epoch, &epoch)
                    .and_then(|_| self.data.selection_filter(&base, options))
                {
                    Ok(result) => {
                        self.link();
                        json!({"request":request,"epoch":epoch,"result":result})
                    }
                    Err(error) => json!({"request":request,"epoch":epoch,"error":error}),
                };
                println!("GEODA_STUDY {msg}");
            }
            Command::Rows { request, epoch, base, mode, keys } => {
                let result = check_epoch(self.epoch, &epoch)
                    .and_then(|_| self.data.table.rows(&base, &mode, &keys));
                if result.is_ok() {
                    self.link();
                }
                if let Some(request) = request {
                    let msg = match result {
                        Ok(()) => json!({"request":request,"epoch":epoch,"result":true}),
                        Err(error) => json!({"request":request,"epoch":epoch,"error":error}),
                    };
                    println!("GEODA_STUDY {msg}");
                } else {
                    result?;
                }
            }
            Command::Action {
                epoch,
                base,
                action,
            } => {
                check_epoch(self.epoch, &epoch)?;
                let rev = base.parse().map_err(|_| "Invalid revision")?;
                let s = &mut self.data.table.store;
                match action.as_str() {
                    "CLEAR" => s.clear(rev),
                    "INVERT" => s.invert(rev),
                    "UNDO" => s.undo(rev),
                    _ => return Err("Unknown action".into()),
                }
                .map_err(|e| e.to_string())?;
                if action == "CLEAR" {
                    self.reset_brushes();
                }
                self.link();
            }
            Command::Legend {
                epoch,
                base,
                field,
                method,
                k,
                index,
            } => {
                check_epoch(self.epoch, &epoch)?;
                self.data.select_legend(&base, &field, &method, k, index)?;
                self.link();
            }
            Command::EditWeights {epoch,request,edit} => {
                let result=check_epoch(self.epoch,&epoch)
                    .and_then(|_|serde_json::from_value(edit).map_err(|e|e.to_string()))
                    .and_then(|edit|self.data.weights_manager.apply(self.data.table.dataset(),edit));
                let message=match result{
                    Ok(())=>{
                        self.link();
                        json!({"request":request,"epoch":epoch,"result":true})
                    }
                    Err(error)=>json!({"request":request,"epoch":epoch,"error":error}),
                };
                println!("GEODA_STUDY {message}");
            }
            command @ (Command::Categories { .. } | Command::Time { .. }) => {
                let (epoch, request, result) = match command {
                    Command::Categories { epoch, request, edit } => {
                        let result = check_epoch(self.epoch, &epoch)
                            .and_then(|_| serde_json::from_value(edit).map_err(|e| e.to_string()))
                            .and_then(|edit| self.data.edit_categories(edit));
                        (epoch,request,result)
                    }
                    Command::Time { epoch, request, edit } => {
                        let result = check_epoch(self.epoch, &epoch)
                            .and_then(|_| serde_json::from_value(edit).map_err(|e| e.to_string()))
                            .and_then(|edit| self.data.edit_time(edit));
                        (epoch,request,result)
                    }
                    _ => unreachable!(),
                };
                let message = match result {
                    Ok(()) => {
                        self.gpu.reload(&self.data);
                        for v in &mut self.views {
                            v.configure(&self.gpu, &self.data, &self.base);
                        }
                        self.link();
                        json!({"request":request,"epoch":epoch,"result":self.data.theme.metadata()})
                    }
                    Err(error) => json!({"request":request,"epoch":epoch,"error":error}),
                };
                println!("GEODA_STUDY {message}");
            }
            Command::Theme {
                epoch,
                x,
                y,
                field,
                method,
                k,
            } => {
                check_epoch(self.epoch, &epoch)?;
                self.data.set_theme(&x, &y, &field, &method, k)?;
                self.reset_brushes();
                self.gpu.reload(&self.data);
                for v in &mut self.views {
                    v.configure(&self.gpu, &self.data, &self.base);
                }
                self.link();
            }
            Command::Tableview { epoch, view } => {
                check_epoch(self.epoch, &epoch)?;
                self.data.table.set_view(view, self.data.analysis.is_some())?;
            }
            Command::Save { epoch, path } => {
                check_epoch(self.epoch, &epoch)?;
                if self.loading {
                    return Err("Busy".into());
                }
                crate::model::save(&self.data, &path)?;
                println!("GEODA_SAVED {}", json!({"ok":true}));
            }
            Command::Layer { epoch, edit } => {
                check_epoch(self.epoch, &epoch)?;
                if self.loading {
                    return Err("Busy".into());
                }
                let settings = matches!(
                    edit.action.as_str(),
                    "camera" | "background" | "transparency" | "refresh" | "opacity" | "visible" | "maptool" | "navigate" | "neighbors" | "fitlayer" | "fitselection"
                );
                let previous = self.data.camera;
                let previous_tool = self.data.map_tool;
                let domain = self.data.edit(edit)?;
                if previous != self.data.camera || previous_tool != self.data.map_tool {
                    self.reset_brushes();
                }
                if settings {
                    self.refresh_maps();
                } else {
                    self.refresh(domain);
                }
            }
            Command::Open { path, options, fields, add, overlay, classic } => {
                let add = add || overlay;
                if add
                    && path
                        .extension()
                        .is_some_and(|e| e.eq_ignore_ascii_case("gdan"))
                {
                    return Err("Open projects separately".into());
                }
                if self.loading {
                    return Err("Busy".into());
                }
                self.loading = true;
                let proxy = self.proxy.clone();
                std::thread::spawn(move || {
                    let geojson = path.extension().is_some_and(|e| e.eq_ignore_ascii_case("geojson"));
                    let result = crate::model::load_options(&path, options, fields)
                        .and_then(|d| d.with_classic(classic, geojson && !add))
                        .map(|d| Box::new((d, add, overlay)));
                    let _ = proxy.send_event(Event::Loaded(result));
                });
            }
        }
        Ok(())
    }
    pub fn finish_analysis(&mut self, epoch: u64, result: super::AnalysisResult) {
        let cancelled = self
            .analysis_job
            .take()
            .is_none_or(|c| c.load(std::sync::atomic::Ordering::Relaxed));
        let result = if cancelled {
            Err("Cancelled".into())
        } else if epoch != self.epoch || self.data.table.store.is_active() {
            Err("Workspace changed during analysis".into())
        } else {
            result
        };
        match result {
            Ok(a) => {
                self.data.analysis = Some(*a);
                self.data.table.view = None;
                self.refresh(false);
                println!("GEODA_SPATIAL_READY");
            }
            Err(error) => println!("GEODA_ERROR {}", json!({"op":"analyze","error":error})),
        }
    }
    pub fn install(&mut self, data: Data, add: bool, overlay: bool) -> Result<(), String> {
        if add {
            self.data.add_layer(data, overlay)?
        } else {
            self.data = data;
        }
        self.refresh(true);
        Ok(())
    }
    pub fn refresh_maps(&mut self) {
        for v in &mut self.views {
            if v.kind.is_map() {
                v.layer = self.data.basemap();
                v.configure(&self.gpu, &self.data, &self.base);
            }
        }
        self.link();
    }
    pub(super) fn refresh(&mut self, domain: bool) {
        if domain {
            self.page_keys.clear();
            self.base.clear_frame();
            self.epoch += 1;
        }
        if self.data.analysis.is_none() {
            self.views.retain(|v| !v.kind.is_spatial());
        }
        self.base.set_map(self.data.extent, self.data.base_style);
        self.gpu.reload(&self.data);
        for (i, v) in self.views.iter_mut().enumerate() {
            v.brush = Default::default();
            v.layer = self.data.basemap();
            v.window.set_title(&self.data.title(v.kind, i));
            v.configure(&self.gpu, &self.data, &self.base);
        }
        self.link();
        if domain && self.data.analysis.is_some() {
            println!("GEODA_SPATIAL_READY");
        }
    }
}
#[test]
fn sorted_page_keys_and_atomic_failures() {
    let mut d = crate::model::load(
        &std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo/Guerry.geojson"),
    )
    .unwrap();
    let col = d
        .table
        .dataset()
        .columns
        .iter()
        .position(|n| n == "Litercy");
    assert_eq!(d.table.page(0, 1, col, false).unwrap()[0]["key"], "19");
    d.table.rows("0", "replace", &["19".into()]).unwrap();
    assert!(d.table.rows("0", "toggle", &["19".into()]).is_err());
    assert!(d
        .table
        .rows("1", "replace", &["01".into(), "bad".into()])
        .is_err());
    assert!(check_epoch(2, "1").is_err());
    assert_eq!(d.table.store.revision(), 1);
    assert_eq!(
        d.table.flags(&["19".into(), "01".into()]).unwrap(),
        [true, false]
    );
    assert!(d.table.flags(&["bad".into()]).is_err());
    let items = d.table.page(0, 85, col, true).unwrap();
    assert_eq!(items[0]["key"], "55");
    assert_eq!(items[84]["key"], "19");
    assert_eq!(items[84]["selected"], true);
    assert!(d.table.page(0, 101, None, false).is_err());
}
