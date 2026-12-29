//! Report metadata is independent of the estimation design and project fields.
use super::*;
use serde::Deserialize;
#[derive(Deserialize, Default)]
#[serde(default, deny_unknown_fields)]
pub(super) struct Options {
    pub(super) vm: bool,
    latex: bool,
    name_ds: Option<String>,
    name_w: Option<String>,
    name_y: Option<String>,
    name_x: Option<Vec<String>>,
    name_coords: Option<[String; 2]>,
}

impl Options {
    pub(super) fn extract(
        model: &str,
        o: &mut serde_json::Map<String, Value>,
        width: usize,
    ) -> Result<Option<Self>, String> {
        if o.contains_key("regimes")
            || !matches!(
                model,
                "ols"
                    | "slx"
                    | "lag"
                    | "sdm"
                    | "error"
                    | "sdem"
                    | "tsls"
                    | "gm_lag"
                    | "gm_sdm"
                    | "probit"
                    | "nslx"
            )
        {
            return Ok(None);
        }
        let mut values = serde_json::Map::new();
        for key in [
            "name_y",
            "name_x",
            "name_ds",
            "name_w",
            "name_coords",
            "vm",
            "latex",
        ] {
            if let Some(v) = o.remove(key) {
                values.insert(key.into(), v);
            }
        }
        if values.is_empty() {
            return Ok(None);
        }
        let names: Self =
            serde_json::from_value(Value::Object(values)).map_err(|e| e.to_string())?;
        if names.name_x.as_ref().is_some_and(|v| v.len() != width)
            || (names.name_coords.is_some() && model != "nslx")
            || (names.name_w.is_some() && model == "nslx")
        {
            return Err("Incompatible report names or predictor count".into());
        }
        if names
            .name_x
            .iter()
            .flatten()
            .chain(names.name_y.iter())
            .chain(names.name_w.iter())
            .chain(names.name_ds.iter())
            .chain(names.name_coords.iter().flatten())
            .any(|v| v.trim().is_empty() || v.chars().any(char::is_control))
        {
            return Err("Report labels must be nonempty single lines".into());
        }
        Ok(Some(names))
    }
    pub(super) fn attach(
        self,
        out: &mut Value,
        model: &str,
        y: &str,
        x: &[String],
    ) -> Result<(), String> {
        let beta: Vec<f64> =
            serde_json::from_value(out["beta"].clone()).map_err(|e| e.to_string())?;
        let se: Vec<f64> = serde_json::from_value(out["se"].clone()).map_err(|e| e.to_string())?;
        let mut labels: Vec<String> =
            serde_json::from_value(out["names"].clone()).map_err(|e| e.to_string())?;
        if labels.len() != beta.len() || se.len() != beta.len() || labels.len() <= x.len() {
            return Err("Inconsistent coefficient table dimensions".into());
        }
        let response = self.name_y.unwrap_or_else(|| "dep_var".into());
        let vars = self
            .name_x
            .unwrap_or_else(|| (1..=x.len()).map(|i| format!("var_{i}")).collect());
        labels[1..=x.len()].clone_from_slice(&vars);
        // Retain prefixes for higher-order and nonlinear lags. Endogenous
        // variables keep their own names. Never rename dataset columns.
        for name in labels.iter_mut().skip(x.len() + 1) {
            if let Some((prefix, field)) = name.split_once('_') {
                if prefix == "W" && field == y {
                    *name = format!("W_{response}");
                } else if prefix.starts_with('W') {
                    if let Some(i) = x.iter().position(|v| v == field) {
                        *name = format!("{prefix}_{}", vars[i]);
                    }
                }
            }
        }
        let mut report = json!({"name_y":response,"name_x":labels});
        if let Some(v) = self.name_ds {
            report["name_ds"] = json!(v);
        }
        if let Some(v) = self.name_w {
            report["name_w"] = json!(v);
        }
        if let Some(v) = self.name_coords {
            report["name_coords"] = json!(v);
        }
        let covariance: Option<Matrix> = if self.vm {
            let vm: Matrix = serde_json::from_value(out["vm"].clone())
                .map_err(|_| "Missing coefficient covariance")?;
            if vm.len() != beta.len() || vm.iter().any(|row| row.len() != beta.len()) {
                return Err("Invalid covariance dimensions".into());
            }
            report["vm"] = json!(vm);
            Some(vm)
        } else {
            None
        };
        if self.latex {
            let title = if model == "probit" {
                "Probit".into()
            } else {
                model.to_uppercase()
            };
            report["latex"] = json!(table_tex(
                &title,
                &response,
                &labels,
                &beta,
                &se,
                covariance.as_ref()
            ));
        }
        out["report"] = report;
        Ok(())
    }
}

fn table_tex(
    title: &str,
    y: &str,
    labels: &[String],
    beta: &[f64],
    se: &[f64],
    vm: Option<&Matrix>,
) -> String {
    use std::fmt::Write;
    let escape = |s: &str| {
        let mut out = String::new();
        for c in s.chars() {
            match c {
                '\\' => out.push_str(r"\textbackslash{}"),
                '~' => out.push_str(r"\textasciitilde{}"),
                '^' => out.push_str(r"\textasciicircum{}"),
                '&' | '%' | '$' | '#' | '_' | '{' | '}' => {
                    out.push('\\');
                    out.push(c);
                }
                _ => out.push(c),
            }
        }
        out
    };
    let mut text = format!("{} ({})\n", escape(title), escape(y));
    text.push_str(
        r"\begin{tabular}{lrr}
Variable & Coefficient & Std. Error \\
",
    );
    for (i, name) in labels.iter().enumerate() {
        writeln!(text, r"{} & {:.7} & {:.7} \\", escape(name), beta[i], se[i]).unwrap();
    }
    text.push_str(r"\end{tabular}");
    if let Some(vm) = vm {
        writeln!(
            text,
            "\nVariance-covariance matrix\n\\begin{{tabular}}{{l{}}}",
            "r".repeat(labels.len())
        )
        .unwrap();
        for (name, row) in labels.iter().zip(vm) {
            text.push_str(&escape(name));
            for v in row {
                write!(text, " & {v:.7}").unwrap();
            }
            text.push_str("\\\\\n");
        }
        text.push_str(r"\end{tabular}");
    }
    text
}
