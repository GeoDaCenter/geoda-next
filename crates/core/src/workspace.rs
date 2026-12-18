//! Single-session Wasm adapter. Only Rust allocates buffers. Commands and
//! replies are JSON except for the hot selection path, which exposes a
//! borrowed u32 slot buffer. File bytes follow the header without base64.
use crate::{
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
    Rows {
        base: String,
        mode: String,
        keys: Vec<String>,
    },
    Begin {
        mode: String,
    },
    Preview {
        view: usize,
        size: [f32; 2],
        a: [f32; 2],
        b: [f32; 2],
    },
    Finish {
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
}
thread_local! {static WORK:RefCell<Workspace>=RefCell::default();}

fn import(name: String, format: &str, sizes: [usize; 4], bytes: &[u8]) -> Result<Data, String> {
    let mut rest = bytes;
    let mut pieces = [&[][..]; 4];
    for (i, n) in sizes.into_iter().enumerate() {
        if n > 64 * 1024 * 1024 || n > rest.len() {
            return Err("Invalid file length".into());
        }
        (pieces[i], rest) = rest.split_at(n);
    }
    let [main, dbf, prj, cpg] = pieces;
    let ds = match format {
        "geojson" => Dataset::from_geojson(main)?,
        "shp" => crate::shapefile::read(
            main,
            dbf,
            (!prj.is_empty()).then_some(prj),
            (!cpg.is_empty()).then_some(cpg),
        )?,
        _ => return Err("Unsupported format".into()),
    };
    Data::new(name, ds)
}

impl Workspace {
    fn run(&mut self, header: usize) -> Result<Value, String> {
        let msg = self.input.get(..header).ok_or("Invalid command")?;
        let cmd: Request = serde_json::from_slice(msg).map_err(|e| e.to_string())?;
        let mut changed_scene = false;
        if let Request::Open {
            name,
            format,
            sizes,
        } = cmd
        {
            let next = import(name, &format, sizes, &self.input[header..])?;
            self.epoch += 1;
            self.data = Some(next);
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
                    request,
                } => {
                    let items = d.table.page(start, limit, sort, desc)?;
                    return Ok(
                        json!({"epoch":epoch,"rev":rev.to_string(),"request":request,
                        "start":start,"columns":d.table.dataset().columns,"items":items}),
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
                Request::Preview { view, size, a, b }
                | Request::Finish {
                    view, size, a, b, ..
                } => {
                    let kind = *[Kind::Map, Kind::Scatter, Kind::Histogram]
                        .get(view)
                        .ok_or("Invalid view")?;
                    if !size.iter().all(|v| v.is_finite() && *v > 0.) {
                        return Err("Invalid viewport".into());
                    }
                    let layout = Layout {
                        size,
                        origin: [0.; 2],
                        scale: size,
                    };
                    let click = matches!(cmd, Request::Finish { click: true, .. });
                    let hits = d.hits(kind, layout, a, b, click);
                    if matches!(cmd, Request::Finish { .. }) {
                        d.table.store.finish(&hits)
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
        self.selected.clear();
        self.selected.extend(
            store
                .bits()
                .iter()
                .enumerate()
                .filter_map(|(i, &b)| (b != 0).then_some(i as u32)),
        );
        debug_assert_eq!(self.selected.len(), store.count());
        let mut reply = json!({"epoch":self.epoch.to_string(),"rev":store.revision().to_string(),
            "selectedCount":self.selected.len(),"undo":store.can_undo(),"statistics":d.plot.statistics(),"bins":d.plot.counts().1});
        if changed_scene {
            let polygons: Vec<_> = d
                .polygons
                .iter()
                .map(|p| json!({"slot":p.slot,"rings":p.rings}))
                .collect();
            reply["scene"] = json!({"name":d.name,"theme":d.theme.metadata(),"rows":d.rows,
                "polygons":polygons,"colors":d.theme.colors,"total":d.plot.counts().0,
                "extent":d.extent,"keys":d.table.dataset().keys});
        }
        Ok(reply)
    }
}

#[no_mangle]
pub extern "C" fn prepare_command(n: usize) -> usize {
    if n > 128 * 1024 * 1024 {
        return 0;
    }
    WORK.with(|w| {
        let mut w = w.borrow_mut();
        w.input.resize(n, 0);
        w.input.as_mut_ptr() as usize
    })
}
#[no_mangle]
pub extern "C" fn dispatch(header: usize) -> usize {
    WORK.with(|w| {
        let mut w = w.borrow_mut();
        let response = w.run(header).unwrap_or_else(|e| json!({"error":e}));
        w.output = serde_json::to_vec(&response).unwrap();
        w.output.as_ptr() as usize
    })
}
#[no_mangle]
pub extern "C" fn reply_len() -> usize {
    WORK.with(|w| w.borrow().output.len())
}

// Copy before the next dispatch. The Worker transfers its copy to the UI,
// never the underlying Wasm memory. Only selection replies carry the count.
#[no_mangle]
pub extern "C" fn selected_slots_ptr() -> usize {
    WORK.with(|w| w.borrow().selected.as_ptr() as usize)
}

#[no_mangle]
pub extern "C" fn selected_slots_len() -> usize {
    WORK.with(|w| w.borrow().selected.len())
}
