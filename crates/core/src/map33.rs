//! Vol I §4.5.1. Only appearance changes. Breaks, class keys, and the
//! selection are owned by the existing classification and selection store.
use super::Theme;
use crate::category18::rgb;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct MapStyle {
    colors: Vec<String>,
    outline: String,
    outlines: bool,
    background: String,
    precision: Option<u8>,
    scientific: bool,
}

impl Theme {
    pub fn outline_uniform(&self) -> [f32; 4] {
        match &self.style {
            None => [0.97, 0.98, 1., 0.8],
            Some(style) => {
                let [r, g, b] = rgb(&style.outline)
                    .expect("validated map color")
                    .map(|v| v as f32 / 255.);
                [r, g, b, if style.outlines { 0.8 } else { 0. }]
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
            rgb(&s.outline)?;
            rgb(&s.background)?;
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

#[cfg(test)]
mod tests {
    use crate::{dataset::Dataset, model::Data, project::Edit};
    use serde_json::json;

    #[test]
    fn legacy_and_styled_projects_keep_class_keys() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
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
        palette[0] = json!("#cc3145");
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
                if class == 0 { [204, 49, 69] } else { colors[i] }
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
