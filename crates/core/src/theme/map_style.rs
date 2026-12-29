//! Vol I §4.5.1. Only appearance changes. Breaks, class keys, and the
//! selection are owned by the existing classification and selection store.
use super::Theme;
use crate::classification_profiles::rgb;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct MapStyle {
    colors: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    order: Option<Vec<usize>>,
    #[serde(
        default,
        rename = "categoryOutlines",
        skip_serializing_if = "Vec::is_empty"
    )]
    category_outlines: Vec<String>,
    outline: String,
    outlines: bool,
    #[serde(default)]
    boundary: bool,
    #[serde(default)]
    map_background: Option<String>,
    #[serde(default)]
    hide_status: bool,
    // In classic GeoDa these are the two 8-bit map selection sliders.
    #[serde(
        default,
        rename = "selectionAlpha",
        skip_serializing_if = "Option::is_none"
    )]
    selection_alpha: Option<[u8; 2]>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    background: Option<String>,
    precision: Option<u8>,
    scientific: bool,
}

impl Theme {
    pub fn selection_alpha(&self) -> [f32; 2] {
        self.selection_alpha_or([255, 80])
    }

    /// Resolve the profile at draw time. Never persist it as a layer override.
    pub fn selection_alpha_or(&self, fallback: [u8; 2]) -> [f32; 2] {
        self.style
            .as_ref()
            .and_then(|s| s.selection_alpha)
            .unwrap_or(fallback)
            .map(|v| f32::from(v) / 255.)
    }

    pub fn show_status(&self) -> bool {
        !self.style.as_ref().is_some_and(|s| s.hide_status)
    }

    pub fn map_background(&self) -> [u8; 3] {
        self.map_background_or([255; 3])
    }

    pub fn map_background_or(&self, paper: [u8; 3]) -> [u8; 3] {
        self.style
            .as_ref()
            .and_then(|s| s.map_background.as_deref())
            .and_then(|s| rgb(s).ok())
            .unwrap_or(paper)
    }

    pub fn has_class_edges(&self) -> bool {
        self.style
            .as_ref()
            .is_some_and(|s| s.outlines && s.category_outlines.iter().any(|v| !v.is_empty()))
    }

    // An optional GPU suffix, indexed by slot. Transparent means inherit
    // the global outline. Equal fills need not have equal outlines.
    pub fn class_edges(&self) -> Option<Vec<u32>> {
        if !self.has_class_edges() {
            return None;
        }
        let palette: Vec<_> = self
            .style
            .as_ref()?
            .category_outlines
            .iter()
            .map(|v| {
                if v.is_empty() {
                    return 0;
                }
                let [r, g, b] = rgb(v).expect("validated category outline");
                u32::from_le_bytes([r, g, b, 255])
            })
            .collect();
        Some(
            self.assignments()
                .iter()
                .map(|&i| palette.get(i as usize).copied().unwrap_or(0))
                .collect(),
        )
    }

    pub fn outline_uniform(&self) -> [f32; 4] {
        match &self.style {
            None => [0.97, 0.98, 1., 0.8],
            Some(style) => {
                let [r, g, b] = rgb(&style.outline)
                    .expect("validated map color")
                    .map(|v| v as f32 / 255.);
                [
                    r,
                    g,
                    b,
                    if style.boundary {
                        -0.8
                    } else if style.outlines {
                        0.8
                    } else {
                        0.
                    },
                ]
            }
        }
    }

    pub(crate) fn change_style(&mut self, v: Value) -> Result<(), String> {
        if v["field"] != self.field
            || v["method"] != self.method
            || v["k"] != self.k
            || v.get("style").is_none()
        {
            return Err("The classification has changed. Reopen Legend Options.".into());
        }
        let style =
            serde_json::from_value(v["style"].clone()).map_err(|_| "Invalid map options.")?;
        self.apply_style(style)
    }

    pub(crate) fn apply_style(&mut self, style: Option<MapStyle>) -> Result<(), String> {
        if self.style.is_none() && style.is_none() {
            return Ok(());
        }
        let palette = if let Some(s) = &style {
            if s.colors.len() != self.legend.len() || s.precision.is_some_and(|n| n > 15) {
                return Err("Check the number of classes and display precision.".into());
            }
            if let Some(order) = &s.order {
                let mut indices = order.clone();
                indices.sort_unstable();
                if self.method != "unique" || indices.iter().copied().ne(0..self.legend.len()) {
                    return Err(
                        "Category order must include each unique value exactly once.".into(),
                    );
                }
            }
            if s.outlines && s.boundary {
                return Err("Turn off individual outlines before showing the map boundary.".into());
            }
            if let Some(color) = &s.map_background {
                rgb(color)?;
            }
            rgb(&s.outline)?;
            if s.category_outlines.len() > self.legend.len() {
                return Err("More outlines than map categories.".into());
            }
            for edge in s.category_outlines.iter().filter(|v| !v.is_empty()) {
                rgb(edge)?;
            }
            if let Some(color) = &s.background {
                rgb(color)?;
            }
            s.colors
                .iter()
                .map(|s| rgb(s))
                .collect::<Result<Vec<_>, _>>()?
        } else {
            self.default_colors.clone()
        };
        for (label, color) in self.legend.iter_mut().zip(&palette) {
            label["color"] = json!(super::hex(*color));
        }
        for (color, &class) in self.colors.iter_mut().zip(&self.classes) {
            *color = palette[class as usize];
        }
        self.style = style;
        Ok(())
    }
}

// Export snapshots are generated on demand. Keep project geometry in f32
// normalized map space so both hosts use the same camera and polygon holes.
impl crate::model::Data {
    // The current map uses Legend Options. A background layer uses Appearance.
    // Only Mean Centers share a border between these two editors.
    pub(crate) fn set_appearance(&mut self, style: Option<crate::layer_associations::Appearance>) {
        self.appearance = style;
        self.restore_point_border();
    }

    pub fn point_border(&self) -> Option<[u8; 3]> {
        self.appearance
            .as_ref()
            .filter(|s| self.mean_centers && s.visible)
            .map(|s| s.outline)
    }

    pub(crate) fn restore_point_border(&mut self) {
        if !self.mean_centers {
            return;
        }
        let a = self
            .appearance
            .get_or_insert(crate::layer_associations::Appearance {
                fill: None,
                outline: [255; 3],
                visible: true,
                boundary: false,
                radius: None,
            });
        let theme = &mut self.theme;
        let s = theme.style.get_or_insert_with(|| MapStyle {
            colors: theme
                .default_colors
                .iter()
                .copied()
                .map(super::hex)
                .collect(),
            order: None,
            category_outlines: vec![],
            outline: String::new(),
            outlines: false,
            boundary: false,
            map_background: None,
            hide_status: false,
            selection_alpha: None,
            background: None,
            precision: None,
            scientific: false,
        });
        s.outline = super::hex(a.outline);
        s.outlines = a.visible;
        s.boundary = false;
    }

    pub(crate) fn sync_point_border(&mut self) {
        if !self.mean_centers {
            return;
        }
        if let Some(a) = &mut self.appearance {
            if let Some(s) = &self.theme.style {
                a.outline = rgb(&s.outline).expect("validated outline");
                a.visible = s.outlines;
            } else {
                a.outline = [255; 3];
                a.visible = true;
                self.restore_point_border();
            }
        }
    }

    pub fn image_snapshot(&self) -> Value {
        let project = self.metadata();
        let layers = self
            .layers
            .iter()
            .map(|l| {
                let d = l.data.as_deref().unwrap_or(self);
                let polygons = d
                    .polygons
                    .iter()
                    .map(|p| json!([p.slot, p.rings]))
                    .collect::<Vec<_>>();
                let points = d
                    .rows
                    .iter()
                    .enumerate()
                    .filter(|(_, p)| p[0] >= 0. && p[1] >= 0.)
                    .map(|(slot, p)| json!([slot, p[0], p[1]]))
                    .collect::<Vec<_>>();
                json!({"polygons":polygons,"points":points,"colors":d.theme.colors,
                    "edgeClasses":d.theme.has_class_edges().then(|| d.theme.assignments())})
            })
            .collect::<Vec<_>>();
        let selected = self
            .table
            .store
            .bits()
            .iter()
            .enumerate()
            .filter_map(|(i, &flag)| (flag != 0).then_some(i))
            .collect::<Vec<_>>();
        let tiles = self.basemap().then(|| self.tiles());
        json!({"name":self.name,"project":project,"theme":self.theme.metadata(),"extent":self.extent,
        "layers":layers,"selected":selected,"tiles":tiles,"links":self.association_segments()})
    }
}

#[cfg(test)]
mod tests {
    use crate::{dataset::Dataset, model::Data, project::Edit};
    use serde_json::json;

    #[test]
    fn map_selection_alpha_roundtrip_and_invalid_edits() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/Ceara.geojson")).unwrap();
        let mut d = Data::new("Ceara".into(), ds).unwrap();
        d.set_theme("housing", "sanitation", "zika_d", "unique", 5)
            .unwrap();
        assert_eq!(d.theme.selection_alpha(), [1., 80. / 255.]);
        assert_eq!(d.theme.selection_alpha_or([204, 51]), [0.8, 0.2]);
        let mut edit = json!({"field":"zika_d","method":"unique","k":5,"style":{
            "colors":["#227733","#990077"],"outline":"#abc123","outlines":true,
            "selectionAlpha":[128,0],"scientific":false}});
        d.theme.change_style(edit.clone()).unwrap();
        let copy = Data::from_project(&d.save().unwrap()).unwrap();
        assert_eq!(copy.theme.selection_alpha(), [128. / 255., 0.]);
        assert_eq!(copy.theme.selection_alpha_or([204, 51]), [128. / 255., 0.]);
        for invalid in [json!([0]), json!([256, 1]), json!([1, -1]), json!([2, 1.5])] {
            edit["style"]["selectionAlpha"] = invalid;
            assert!(d.theme.change_style(edit.clone()).is_err());
            assert_eq!(d.theme.metadata(), copy.theme.metadata());
        }
    }

    #[test]
    fn zika_legend_swap_keeps_integer_keys_and_counts() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/Ceara.geojson")).unwrap();
        let mut d = Data::new("Ceara".into(), ds).unwrap();
        d.set_theme("housing", "sanitation", "zika_d", "unique", 5)
            .unwrap();
        let categories = d.theme.assignments().to_vec();
        let legend = d.theme.metadata()["legend"].clone();
        assert_eq!(legend[1]["count"], 32);
        let change = |order| Edit {
            action: "mapstyle".into(),
            index: 0,
            value: json!({"field":"zika_d","method":"unique","k":5,"style":{
            "order":order,"colors":[legend[1]["color"],legend[0]["color"]],
            "outline":"#fffafa","outlines":true,"background":"#effbfc","precision":null,"scientific":false}}),
        };
        for bad in [vec![0, 0], vec![1, 2], vec![1], vec![0, 1, 2]] {
            assert!(d.edit(change(bad)).is_err());
        }
        d.edit(change(vec![1, 0])).unwrap();
        d.select_legend("0", "zika_d", "unique", 5, 1).unwrap();
        let r = Data::from_project(&d.save().unwrap()).unwrap();
        assert_eq!(r.table.store.count(), 32);
        assert_eq!(r.theme.assignments(), categories);
        assert_eq!(r.theme.metadata()["mapStyle"]["order"], json!([1, 0]));
        assert_eq!(r.theme.metadata()["legend"][1]["color"], legend[0]["color"]);
        assert_eq!(r.table.store.bits(), categories);
    }

    #[test]
    fn category_edges_by_class_survive_project_and_keep_identical_fills_distinct() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/Ceara.geojson")).unwrap();
        let mut d = Data::new("Ceara".into(), ds).unwrap();
        d.set_theme("housing", "sanitation", "zika_d", "unique", 5)
            .unwrap();
        let mut edit = json!({"field":"zika_d","method":"unique","k":5,"style":{
            "colors":["#227733","#227733"],"order":[1,0],"outline":"#abc123",
            "categoryOutlines":["","#1234ab"],"outlines":true,"scientific":false}});
        d.theme.change_style(edit.clone()).unwrap();
        let copy = Data::from_project(&d.save().unwrap()).unwrap();
        let packed = copy.theme.class_edges().unwrap();
        assert_eq!(packed.iter().filter(|&&e| e != 0).count(), 32);
        for (&class, edge) in copy.theme.assignments().iter().zip(packed) {
            assert_eq!(edge, if class == 1 { 0xffab3412 } else { 0 });
        }
        for bad in [json!(["red"]), json!(["", "", ""])] {
            edit["style"]["categoryOutlines"] = bad;
            assert!(d.theme.change_style(edit.clone()).is_err());
            assert_eq!(d.theme.metadata(), copy.theme.metadata());
        }
        edit["style"]["categoryOutlines"] = json!(["#1234ab"]);
        edit["style"]["outlines"] = json!(false);
        d.theme.change_style(edit).unwrap();
        assert!(d.theme.class_edges().is_none());
    }

    #[test]
    fn legacy_and_styled_projects_keep_class_keys() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/Ceara.geojson")).unwrap();
        let mut d = Data::new("Ceara".into(), ds).unwrap();
        let legacy = d.save().unwrap();
        assert_eq!(Data::from_project(&legacy).unwrap().save().unwrap(), legacy);
        let t = &d.theme;
        let colors = t.colors.clone();
        let classes = t.assignments().to_vec();
        let meta = t.metadata();
        let mut palette: Vec<_> = meta["legend"]
            .as_array()
            .unwrap()
            .iter()
            .map(|c| c["color"].clone())
            .collect();
        // The default palette can have empty classes. Recolor an occupied one.
        let target = classes[0];
        palette[target as usize] = json!("#cc3145");
        let edit = |value| Edit {
            action: "mapstyle".into(),
            index: 0,
            value,
        };
        let mut patch = json!({"field":t.field,"method":t.method,"k":t.k,"style":{"colors":palette,
            "outline":"#dacabc","outlines":false,"background":"#efeefe","scientific":true,"precision":3}});
        d.edit(edit(patch.clone())).unwrap();
        assert_eq!(d.theme.assignments(), classes);
        assert_eq!(d.theme.outline_uniform()[3], 0.);
        assert_ne!(d.theme.colors, colors);
        for (i, &class) in classes.iter().enumerate() {
            assert_eq!(
                d.theme.colors[i],
                if class == target {
                    [204, 49, 69]
                } else {
                    colors[i]
                }
            );
        }
        let styled = d.save().unwrap();
        let mut copy = Data::from_project(&styled).unwrap();
        assert_eq!(copy.theme.metadata(), d.theme.metadata());
        assert_eq!(copy.theme.colors, d.theme.colors);
        for (k, value) in [
            ("outline", json!("red")),
            ("colors", json!([])),
            ("precision", json!(99)),
        ] {
            let mut bad = patch.clone();
            bad["style"][k] = value;
            assert!(copy.edit(edit(bad)).is_err());
            assert_eq!(copy.save().unwrap(), styled);
        }
        patch["style"] = serde_json::Value::Null;
        copy.edit(edit(patch)).unwrap();
        assert_eq!(copy.save().unwrap(), legacy);
    }
}
