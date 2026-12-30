//! Native command fixture for tests/integration/map-themes.mjs. No GUI or GPU.
use geoda_plot_core::{dataset::Dataset, model::Data};
use serde_json::{json, Value};

fn main() {
    let commands: Vec<Value> = serde_json::from_reader(std::io::stdin()).unwrap();
    let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
    let mut d = Data::new("Ceara".into(), ds).unwrap();
    let mut output = Vec::new();
    for c in commands {
        let text = |name: &str| c[name].as_str().unwrap();
        let n = |name: &str| c[name].as_u64().unwrap() as usize;
        match text("op") {
            "theme" => d
                .set_theme(text("x"), text("y"), text("field"), text("method"), n("k"))
                .unwrap(),
            "legend" => d
                .select_legend(
                    &d.table.store.revision().to_string(),
                    text("field"),
                    text("method"),
                    n("k"),
                    n("index"),
                )
                .unwrap(),
            "study" => {
                output.push(d.study(c["spec"].clone()).unwrap());
                continue;
            }
            "categories" => d
                .edit_categories(serde_json::from_value(c["edit"].clone()).unwrap())
                .unwrap(),
            "applydata" => d
                .apply_data(serde_json::from_value(c["edit"].clone()).unwrap())
                .unwrap(),
            "restore" => {
                let bytes = d.save().unwrap();
                d = Data::from_project(&bytes).unwrap();
                assert!(bytes == d.save().unwrap());
            }
            _ => panic!("Unknown command"),
        }
        let ds = d.table.dataset();
        d.plot.set_selection(d.table.store.bits());
        let selected: Vec<_> = ds
            .keys
            .iter()
            .zip(d.plot.selection())
            .filter(|(_, b)| **b != 0)
            .map(|(s, _)| s)
            .collect();
        let saved = ds.columns.iter().position(|c| c == "CATEGORIES").map(|i| {
            (0..ds.keys.len())
                .map(|row| ds.cell(row, i))
                .collect::<Vec<_>>()
        });
        output.push(
            json!({"theme":d.theme.metadata(),"selected":selected,"colors":d.theme.colors,
            "bins":d.plot.counts().1,"saved":saved,"classes":d.theme.assignments()}),
        );
    }
    println!("{}", serde_json::to_string(&output).unwrap());
}
