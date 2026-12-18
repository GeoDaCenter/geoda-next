use super::{App, Base, Data, Event};
use serde::Deserialize;
use serde_json::json;
use std::path::PathBuf;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "lowercase")]
pub enum Command {
    Page {
        epoch: String,
        request: u64,
        start: usize,
        limit: usize,
        sort: Option<usize>,
        desc: bool,
    },
    Flags {
        epoch: String,
        request: u64,
        start: usize,
        keys: Vec<String>,
    },
    Rows {
        epoch: String,
        base: String,
        mode: String,
        keys: Vec<String>,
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
        match cmd {
            Command::Page {
                epoch,
                request,
                start,
                limit,
                sort,
                desc,
            } => {
                check_epoch(self.epoch, &epoch)?;
                let items = self.data.table.page(start, limit, sort, desc)?;
                self.page_keys = items
                    .iter()
                    .map(|r| r["key"].as_str().unwrap().to_owned())
                    .collect();
                let page = json!({"epoch":epoch,"request":request,"rev":self.data.table.store.revision().to_string(),
                    "start":start,"columns":self.data.table.dataset().columns,"items":items});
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
            Command::Rows {
                epoch,
                base,
                mode,
                keys,
            } => {
                check_epoch(self.epoch, &epoch)?;
                self.data.table.rows(&base, &mode, &keys)?;
                self.link();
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
                self.link();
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
                self.gpu.reload(&self.data);
                for v in &mut self.views {
                    v.configure(&self.gpu, &self.data, &self.base);
                }
                self.link();
            }
            Command::Open { path } => {
                if self.loading {
                    return Err("Busy".into());
                }
                self.loading = true;
                let proxy = self.proxy.clone();
                let dir = self.dir.clone();
                std::thread::spawn(move || {
                    let result = crate::model::load(&path).map(|d| {
                        let base = Base::load(&dir, d.extent);
                        Box::new((d, base))
                    });
                    let _ = proxy.send_event(Event::Loaded(result));
                });
            }
        }
        Ok(())
    }
    pub fn install(&mut self, data: Data, base: Base) {
        self.page_keys.clear();
        self.epoch += 1;
        self.data = data;
        self.base = base;
        self.gpu.reload(&self.data);
        for (i, v) in self.views.iter_mut().enumerate() {
            v.anchor = None;
            v.camera = [0., 0., 1.];
            v.layer = self.data.basemap();
            v.window.set_title(&self.data.title(v.kind, i));
            v.configure(&self.gpu, &self.data, &self.base);
        }
        self.link();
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
