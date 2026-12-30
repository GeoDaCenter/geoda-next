//! Single-session Wasm adapter. Only Rust allocates buffers. Commands and
//! replies are JSON except for the hot selection path, which exposes a
//! borrowed u32 slot buffer. File bytes follow the header without base64.
use crate::{
    brushing::BrushShape,
    dataset::Dataset,
    model::{Data, Kind, Layout},
    selection::Mode,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::cell::RefCell;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "lowercase")]
enum Request {
    Open {
        name: String,
        format: String,
        sizes: [usize; 4],
        options: Option<crate::csv::Options>,
        fields: Option<crate::shapefile::FieldMap>,
        classic: Option<crate::classification_profiles::Classic>,
        #[serde(default)]
        add: bool,
        #[serde(default)]
        overlay: bool,
    },
    Applydata {
        edit: crate::project::DataEdit,
    },
    Ols {
        y: String,
        x: Vec<String>,
    },
    Study {
        spec: Value,
    },
    Brush {
        brush: crate::selection::Brush,
    },
    Tableview { view: crate::TableView },
    Save,
    Analyze {
        config: crate::analysis::Config,
    },
    #[serde(rename = "clear_analysis")]
    ClearAnalysis,
    Weights {
        kind: String,
        field: String,
    },
    Layer {
        edit: crate::project::Edit,
    },
    Recover {
        slots: Vec<usize>,
    },
    Legend {
        base: String,
        field: String,
        method: String,
        k: usize,
        index: usize,
    },
    #[serde(rename = "weights22")]
    EditWeights {edit: crate::weights_manager::Edit},
    Time {
        edit: crate::time_groups::Edit,
    },
    Categories {
        edit: crate::classification_profiles::Edit,
    },
    Theme {
        x: String,
        y: String,
        field: String,
        method: String,
        k: usize,
    },
    Page {
        start: usize,
        limit: usize,
        sort: Option<usize>,
        desc: bool,
        front: Option<String>,
        request: u64,
    },
    Flags {
        start: usize,
        keys: Vec<String>,
        request: u64,
    },
    Restore {
        slots: Vec<usize>,
    },
    Selectionfilter { base: String, options: Value },
    Rows {
        base: String,
        mode: String,
        keys: Vec<String>,
    },
    Begin {
        mode: String,
    },
    Preview {
        #[serde(default)]
        shape: BrushShape,
        view: usize,
        size: [f32; 2],
        a: [f32; 2],
        b: [f32; 2],
    },
    Finish {
        #[serde(default)]
        shape: BrushShape,
        view: usize,
        size: [f32; 2],
        a: [f32; 2],
        b: [f32; 2],
        click: bool,
    },
    Cancel,
    Undo,
    Clear,
    Invert,
}

#[derive(Default)]
struct Workspace {
    epoch: u64,
    data: Option<Data>,
    input: Vec<u8>,
    output: Vec<u8>,
    selected: Vec<u32>,
    association: Vec<[f32;8]>,
}
thread_local! {static WORK:RefCell<Workspace>=RefCell::default();}

fn import(
    name: String,
    format: &str,
    sizes: [usize; 4],
    opts: Option<crate::csv::Options>,
    fields: Option<crate::shapefile::FieldMap>,
    bytes: &[u8],
) -> Result<Data, String> {
    let mut rest = bytes;
    let mut pieces = [&[][..]; 4];
    for (i, n) in sizes.into_iter().enumerate() {
        let limit = if format == "project" && i == 0 {
            crate::project::MAX_BYTES
        } else {
            64 * 1024 * 1024
        };
        if n > limit || n > rest.len() {
            return Err("Invalid file length".into());
        }
        (pieces[i], rest) = rest.split_at(n);
    }
    let [main, dbf, prj, cpg] = pieces;
    let ds = match format {
        "project" => return Data::from_project(main),
        "csv" => crate::csv::read(main, &opts.ok_or("Choose CSV fields")?)?,
        "geojson" => Dataset::from_geojson(main)?,
        "arrow" => crate::dataset::geoarrow::read(main)?,
        "shp" => crate::shapefile::read_mapped(
            main,
            dbf,
            (!prj.is_empty()).then_some(prj),
            (!cpg.is_empty()).then_some(cpg),
            fields,
        )?,
        _ => return Err("Unsupported format".into()),
    };
    Data::new(name, ds)
}

impl Workspace {
    fn run(&mut self, header: usize) -> Result<Value, String> {
        let msg = self.input.get(..header).ok_or("Invalid command")?;
        let cmd: Request = serde_json::from_slice(msg).map_err(|e| e.to_string())?;
        if let Request::Study { ref spec } = cmd {
            if spec["model"] == "standalone_grid" {
                let result = crate::dataset::shape_tools::standalone_grid(spec.clone())?;
                return Ok(json!({"result":result}));
            }
        }
        let mut changed_scene = false;
        let mut settings = false;
        let mut update_tiles = false;
        let mut selection_summary = None;
        if let Request::Open {
            name,
            format,
            sizes,
            options,
            fields,
            classic,
            add,
            overlay,
        } = cmd
        {
            let add = add || overlay;
            if add && format == "project" {
                return Err("Open projects separately".into());
            }
            let next = import(name, &format, sizes, options, fields, &self.input[header..])?
                .with_classic(classic, format == "geojson" && !add)?;
            if add {
                self.data.as_mut().ok_or("No open dataset")?.add_layer(next, overlay)?;
            } else {
                self.data = Some(next);
            }
            self.epoch += 1;
            changed_scene = true;
        } else {
            let value: Value = serde_json::from_slice(msg).map_err(|e| e.to_string())?;
            let epoch = self.epoch.to_string();
            if value["epoch"] != epoch {
                return Err("StaleEpoch".into());
            }
            let d = self.data.as_mut().ok_or("No open dataset")?;
            let rev = d.table.store.revision();
            match cmd {
                Request::Open { .. } => unreachable!(),
                Request::Applydata { edit } => {
                    d.apply_staged(edit, &self.input[header..])?;
                    self.epoch += 1;
                    changed_scene = true;
                }
                Request::Analyze { config } => {
                    d.analyze(config)?;
                    changed_scene = true;
                }
                Request::ClearAnalysis => {
                    if d.table.store.is_active() {
                        return Err("Finish the current brush first".into());
                    }
                    d.analysis = None;
                    d.table.view = None;
                    changed_scene = true;
                }
                Request::Weights { kind, field } => {
                    use crate::weights::Contiguity;
                    let kind = match kind.as_str() {
                        "queen" => Contiguity::Queen,
                        "rook" => Contiguity::Rook,
                        _ => return Err("Unsupported contiguity".into()),
                    };
                    let result = crate::spatial::diagnostics(d.table.dataset(), &field, kind)?;
                    return Ok(json!({"epoch":epoch,"result":result}));
                }
                Request::Ols { y, x } => {
                    let result = crate::ols::fit(d.table.dataset(), &y, &x)?;
                    return Ok(json!({"epoch":epoch,"result":result}));
                }
                Request::Study { spec } => {
                    if spec["model"] == "cluster_tool" && spec["method"] == "tsne" && spec.get("job").is_some() {
                        let result = d.tsne_jobs.command(d.table.dataset(), &epoch, &spec)?;
                        return Ok(json!({"epoch":epoch,"result":result}));
                    }
                    return Ok(json!({"epoch":epoch,"result":d.study(spec)?}))
                }
                Request::Brush { brush } => d.table.store.brush(brush)?,
                Request::Tableview { view } => {
                    d.table.set_view(view, d.analysis.is_some())?;
                    return Ok(json!({"epoch":epoch}));
                }
                Request::Save => {
                    return Ok(json!({"epoch":epoch,"text":String::from_utf8(d.save()?).unwrap()}))
                }
                Request::Layer { edit } => {
                    settings = matches!(
                        edit.action.as_str(),
                        "camera" | "background" | "transparency" | "refresh" | "opacity" | "visible" | "maptool" | "navigate" | "neighbors" | "fitlayer" | "fitselection"
                    );
                    let before = d.tile_view();
                    if d.edit(edit)? {
                        self.epoch += 1;
                    }
                    update_tiles = settings && before != d.tile_view();
                    changed_scene = !settings;
                }
                Request::Recover { slots } => {
                    let mut store = crate::selection::SelectionStore::new(d.rows.len());
                    store.restore(&slots).map_err(|e| e.to_string())?;
                    d.table.store = store;
                }
                Request::Legend {
                    base,
                    field,
                    method,
                    k,
                    index,
                } => d.select_legend(&base, &field, &method, k, index)?,
                Request::EditWeights { edit } => {
                    d.weights_manager.apply(d.table.dataset(),edit)?;
                    changed_scene = true;
                }
                Request::Time { edit } => {
                    d.edit_time(edit)?;
                    changed_scene = true;
                }
                Request::Categories { edit } => {
                    d.edit_categories(edit)?;
                    changed_scene = true;
                }
                Request::Theme {
                    x,
                    y,
                    field,
                    method,
                    k,
                } => {
                    d.set_theme(&x, &y, &field, &method, k)?;
                    changed_scene = true;
                }
                Request::Page {
                    start,
                    limit,
                    sort,
                    desc,
                    front,
                    request,
                } => {
                    let (columns, items) = d.table.ordered_page(
                        d.analysis.as_ref(),
                        start,
                        limit,
                        sort,
                        desc,
                        front.as_deref(),
                    )?;
                    return Ok(
                        json!({"epoch":epoch,"rev":rev.to_string(),"request":request,
                        "start":start,"columns":columns,"sourceColumns":d.table.dataset().columns.len(),"variables":d.table.dataset().variable_info(),"items":items}),
                    );
                }
                Request::Flags {
                    start,
                    keys,
                    request,
                } => {
                    return Ok(
                        json!({"epoch":epoch,"rev":rev.to_string(),"request":request,
                        "start":start,"flags":d.table.flags(&keys)?}),
                    )
                }
                Request::Restore { slots } => {
                    d.table.store.restore(&slots).map_err(|e| e.to_string())?
                }
                Request::Selectionfilter { base, options } => {
                    selection_summary = Some(d.selection_filter(&base, options)?);
                }
                Request::Rows { base, mode, keys } => d.table.rows(&base, &mode, &keys)?,
                Request::Begin { mode } => {
                    let mode = match mode.as_str() {
                        "replace" => Mode::Replace,
                        "add" => Mode::Add,
                        "toggle" => Mode::Toggle,
                        "subtract" => Mode::Subtract,
                        _ => return Err("Invalid mode".into()),
                    };
                    d.table.store.begin(rev, mode).map_err(|e| e.to_string())?;
                    return Ok(Value::Null);
                }
                Request::Preview { view, size, a, b, shape }
                | Request::Finish {
                    view, size, a, b, shape, ..
                } => {
                    let kind = *[
                        Kind::Map,
                        Kind::Scatter,
                        Kind::Histogram,
                        Kind::Moran,
                        Kind::Cluster,
                        Kind::Significance,
                    ]
                    .get(view)
                    .ok_or("Invalid view")?;
                    if !size.iter().all(|v| v.is_finite() && *v > 0.)
                        || !a.iter().chain(&b).all(|v| v.is_finite())
                        || (kind == Kind::Histogram && shape != BrushShape::Rectangle)
                    {
                        let _ = d.table.store.cancel();
                        return Err("Invalid viewport".into());
                    }
                    if (kind.is_spatial() && d.analysis.is_none())
                        || (kind.is_map() && !d.map_selectable())
                    {
                        let _ = d.table.store.cancel();
                        return Err("Select a visible spatial layer".into());
                    }
                    let [x, y, z] = if kind.is_map() {
                        d.camera
                    } else {
                        [0.5, 0.5, 1.]
                    };
                    let layout = Layout {
                        size,
                        origin: [size[0] * (0.5 - x * z), size[1] * (0.5 - y * z)],
                        scale: [size[0] * z, size[1] * z],
                    };
                    let click = matches!(cmd, Request::Finish { click: true, .. });
                    let hits = d.shape_hits(kind, layout, a, b, click, shape);
                    if matches!(cmd, Request::Finish { .. }) {
                        if kind.is_map() {
                            d.table.store.finish_map(&hits, click)
                        } else {
                            d.table.store.finish(&hits)
                        }
                    } else {
                        d.table.store.preview(&hits)
                    }
                    .map_err(|e| e.to_string())?;
                }
                Request::Undo | Request::Cancel | Request::Invert | Request::Clear => {
                    let s = &mut d.table.store;
                    match cmd {
                        Request::Undo => s.undo(rev),
                        Request::Cancel => s.cancel(),
                        Request::Invert => s.invert(rev),
                        _ => s.clear(rev),
                    }
                    .map_err(|e| e.to_string())?;
                }
            }
        }
        let d = self.data.as_mut().unwrap();
        let store = &d.table.store;
        d.plot.set_selection(store.bits());
        // Pack the sorted slots directly into the buffer transferred to
        // the browser. The extra element absorbs misses past the last hit.
        self.selected.resize(store.count() + 1, 0);
        let mut used = 0;
        for (i, &b) in store.bits().iter().enumerate() {
            self.selected[used] = i as u32;
            used += usize::from(b != 0);
        }
        assert_eq!(used, store.count());
        self.selected.truncate(used);
        let mut reply = json!({"epoch":self.epoch.to_string(),"rev":store.revision().to_string(),
            "selectedCount":self.selected.len(),"undo":store.can_undo(),"statistics":d.plot.statistics(),"bins":d.plot.counts().1});
        if let Some(summary) = selection_summary {
            reply["result"] = summary;
        }
        if let Some(slots) = d.neighbor_slots() {
            reply["neighbors"]=json!(slots);
        }
        if let Some(counts) = d.theme.box_counts(store.bits()) {
            reply["legendCounts"] = json!(counts);
        }
        if !d.associations.is_empty() {
            self.association=d.association_segments();
            reply["associationLength"]=json!(self.association.len()*8);
            reply["associationCounts"]=d.association_counts();
        } else if !self.association.is_empty() {
            self.association=Vec::new();
        }
        if settings {
            reply["project"] = d.metadata();
            if update_tiles {
                reply["tiles"] = json!(d.tiles());
            }
        }
        if changed_scene {
            let polygons = |data: &Data| {
                data.polygons
                    .iter()
                    .map(|p| json!({"slot":p.slot,"rings":p.rings}))
                    .collect::<Vec<_>>()
            };
            let overlays: Vec<_> = d
                .layers
                .iter()
                .map(|l| {
                    l.data.as_deref().map(|layer|
                json!({"rows":layer.rows,"polygons":polygons(layer),"colors":layer.theme.colors}))
                })
                .collect();
            let tiles = d.tiles();
            reply["scene"] = json!({"analysis":d.analysis.as_ref().map(|a|a.scene()),"name":d.name,"theme":d.theme.metadata(),"rows":d.rows,
                "polygons":polygons(d),"colors":d.theme.colors,"classEdges":d.theme.class_edges(),"total":d.plot.counts().0,
                "extent":d.extent,"keys":d.table.dataset().keys,"project":d.metadata(),"overlays":overlays,"tiles":tiles});
        }
        Ok(reply)
    }
}

#[no_mangle]
pub extern "C" fn prepare_command(n: usize) -> usize {
    if n > crate::project::MAX_BYTES + 1024 * 1024 {
        return 0;
    }
    WORK.with(|w| {
        let mut w = w.borrow_mut();
        let extra = n.saturating_sub(w.input.len());
        if w.input.try_reserve_exact(extra).is_err() {
            return 0;
        }
        w.input.resize(n, 0);
        w.input.as_mut_ptr() as usize
    })
}
#[no_mangle]
pub extern "C" fn dispatch(header: usize) -> usize {
    WORK.with(|w| {
        let mut w = w.borrow_mut();
        let response = w.run(header).unwrap_or_else(|e| json!({"error":e}));
        if w.input.capacity() > 8 * 1024 * 1024 {
            w.input = Vec::new();
        }
        w.output = serde_json::to_vec(&response).unwrap();
        w.output.as_ptr() as usize
    })
}
// Keep large project snapshots out of JSON envelopes and JS string escaping.
#[no_mangle]
pub extern "C" fn project_bytes() -> usize {
    WORK.with(|w| {
        let mut w = w.borrow_mut();
        match w
            .data
            .as_ref()
            .ok_or_else(|| "No open dataset".to_owned())
            .and_then(Data::save)
        {
            Ok(bytes) => {
                w.output = bytes;
                w.output.as_ptr() as usize
            }
            Err(e) => {
                w.output = serde_json::to_vec(&json!({"error":e})).unwrap();
                0
            }
        }
    })
}

#[no_mangle]
pub extern "C" fn reply_len() -> usize {
    WORK.with(|w| w.borrow().output.len())
}

// Copy before the next dispatch. The Worker transfers its copy to the UI,
// never the underlying Wasm memory. Only selection replies carry the count.
#[no_mangle]
pub extern "C" fn association_ptr() -> usize {
    WORK.with(|w| w.borrow().association.as_ptr() as usize)
}
#[no_mangle]
pub extern "C" fn selected_slots_ptr() -> usize {
    WORK.with(|w| w.borrow().selected.as_ptr() as usize)
}

#[no_mangle]
pub extern "C" fn selected_slots_len() -> usize {
    WORK.with(|w| w.borrow().selected.len())
}

/// Arrow IPC stream, borrowed until the next dispatch or export. Passing
/// -1 selects the active dataset. Otherwise the index is in scene.project.layers.
#[no_mangle]
pub extern "C" fn arrow_ipc(layer: i32) -> usize {
    export_arrow(layer, None)
}

#[no_mangle]
pub extern "C" fn arrow_ipc_page(layer: i32, offset: usize) -> usize {
    export_arrow(layer, Some(offset))
}

fn export_arrow(layer: i32, offset: Option<usize>) -> usize {
    WORK.with(|w| {
        let mut w = w.borrow_mut();
        let stream = (|| -> Result<Vec<u8>, String> {
            let d = w.data.as_ref().ok_or("No open dataset")?;
            let source = if layer == -1 {
                d
            } else {
                d.layers
                    .get(layer as usize)
                    .ok_or("Unknown layer")?
                    .data
                    .as_deref()
                    .unwrap_or(d)
            };
            let ds = source.table.dataset();
            match offset {
                Some(start) => ds.arrow_ipc_page(start),
                None => ds.arrow_ipc(),
            }
        })();
        match stream {
            Ok(bytes) => {
                w.output = bytes;
                w.output.as_ptr() as usize
            }
            Err(e) => {
                w.output = serde_json::to_vec(&json!({"error":e})).unwrap();
                0
            }
        }
    })
}

#[no_mangle]
pub extern "C" fn reply_ptr() -> usize {
    WORK.with(|w| w.borrow().output.as_ptr() as usize)
}

#[no_mangle]
pub extern "C" fn arrow_profile() -> usize {
    WORK.with(|w| {
        let mut w = w.borrow_mut();
        let result = w
            .data
            .as_ref()
            .map(Data::arrow_profile)
            .unwrap_or_else(|| json!({"error":"No open dataset"}));
        w.output = serde_json::to_vec(&result).unwrap();
        w.output.as_ptr() as usize
    })
}
