//! Keyed calculator operations shared by the native and Wasm study adapters.
use crate::cluster::uniform;
use crate::dataset::Dataset;
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(untagged)]
enum Operand {
    Field(String),
    Constant(f64),
}

impl Operand {
    fn resolve(self, ds: &Dataset) -> Result<Vec<f64>, String> {
        match self {
            Self::Constant(c) => Ok(vec![c; ds.keys.len()]),
            Self::Field(name) => ds
                .numeric_buffer(&name)
                .map(|b| b.to_vec())
                .ok_or_else(|| "Choose a numeric variable.".into()),
        }
    }
}

#[derive(Deserialize, Copy, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Unary {
    Assign,
    Negate,
    Invert,
    Sqrt,
    Log10,
    Ln,
    Center,
    Z,
    Shuffle,
    Mad,
    Adjust,
    Range,
}

// Use the original fixed-seed Fisher–Yates sequence so existing teaching
// examples keep the same permutation across periods, including missing cells.
fn shuffle(v: &mut [f64], mut seed: u32) {
    let mut next = || {
        seed = seed.wrapping_add(0x6D2B79F5);
        let mut t = (seed ^ (seed >> 15)).wrapping_mul(seed | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        t ^ (t >> 14)
    };
    for i in (1..v.len()).rev() {
        let n = (i + 1) as u64;
        let limit = (1u64 << 32) / n * n;
        let mut draw = u64::from(next());
        while draw >= limit {
            draw = u64::from(next());
        }
        v.swap(i, (draw % n) as usize);
    }
}

fn transform(mut v: Vec<f64>, method: Unary, seed: Option<u32>) -> Result<Vec<f64>, String> {
    use Unary::*;
    if method == Shuffle {
        shuffle(&mut v, seed.ok_or("Specify a shuffle seed.")?);
        return Ok(v);
    }
    if seed.is_some() {
        return Err("Only shuffle accepts a seed.".into());
    }
    if matches!(method, Center | Z) && v.iter().any(|x| !x.is_finite()) {
        return Err("This operation requires a variable without missing values.".into());
    }
    let mut mean = 0.;
    let mut scale = 1.;
    let mut min = f64::INFINITY;
    if matches!(method, Center | Z | Mad | Adjust | Range) {
        let mut max = f64::NEG_INFINITY;
        let mut n = 0.;
        let mut m2 = 0.;
        for &x in v.iter().filter(|x| x.is_finite()) {
            min = min.min(x);
            max = max.max(x);
            n += 1.;
            let diff = x - mean;
            mean += diff / n;
            m2 += diff * (x - mean);
        }
        if method == Z && (n < 2. || m2 <= 0.) {
            return Err("Standard deviation is undefined or zero.".into());
        }
        if n == 0. || min == max && matches!(method, Mad | Adjust | Range) {
            return Ok(v);
        }
        scale = match method {
            Z => libm::sqrt(m2 / (n - 1.)),
            Mad => {
                v.iter()
                    .filter(|x| x.is_finite())
                    .map(|x| (x - mean).abs())
                    .sum::<f64>()
                    / n
            }
            Adjust | Range => max - min,
            _ => 1.,
        };
        if !scale.is_finite() || scale <= 0. {
            return Err("Result exceeds numeric range.".into());
        }
    }
    for x in &mut v {
        let a = *x;
        if !a.is_finite() {
            continue;
        }
        *x = match method {
            Assign => a,
            Negate => -a,
            Invert if a != 0. => 1. / a,
            Sqrt if a >= 0. => libm::sqrt(a),
            Log10 if a > 0. => libm::log10(a),
            Ln if a > 0. => libm::log(a),
            Center | Z | Mad => (a - mean) / scale,
            Adjust => a / scale,
            Range => (a - min) / scale,
            _ => f64::NAN,
        };
    }
    Ok(v)
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Binary {
    Add,
    Subtract,
    Multiply,
    Divide,
    Power,
}

impl Binary {
    fn apply(&self, x: f64, y: f64) -> f64 {
        if !x.is_finite() || !y.is_finite() {
            return f64::NAN;
        }
        match self {
            Self::Add => x + y,
            Self::Subtract => x - y,
            Self::Multiply => x * y,
            Self::Divide if y == 0. => f64::NAN,
            Self::Divide => x / y,
            Self::Power if (x == 0. && y < 0.) || (x < 0. && y.fract() != 0.) => f64::NAN,
            Self::Power => libm::pow(x, y),
        }
    }
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "lowercase")]
enum Stream {
    #[default]
    Classic,
    SplitMix,
}

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "lowercase", deny_unknown_fields)]
enum Operation {
    Date {
        part: Part,
        pattern: Option<String>,
        patterns: Option<Vec<String>>,
        x: Option<String>,
        constant: Option<String>,
    },
    Bivariate {
        method: Binary,
        x: Operand,
        y: Operand,
    },
    Univariate {
        method: Unary,
        x: Operand,
        seed: Option<u32>,
    },
    Normal {
        seed: u32,
        mean: f64,
        deviation: f64,
        #[serde(default)]
        stream: Stream,
        #[serde(default)]
        integer: bool,
    },
    Uniform {
        seed: u32,
        #[serde(default)]
        stream: Stream,
        #[serde(default)]
        integer: bool,
    },
    Enumerate {
        #[serde(rename = "sortField")]
        sort_field: Option<String>,
        #[serde(default)]
        descending: bool,
    },
}

#[derive(Deserialize, Copy, Clone)]
enum Part {
    Year,
    Month,
    Day,
    Hour,
    Minute,
    Second,
}

// Calendar components are local civil time, independent of the host time zone.
// A time-only field has no date (GeoDa stores zero in the high digits).
fn calendar(
    ds: &Dataset,
    part: Part,
    patterns: &[String],
    field: Option<String>,
    constant: Option<String>,
) -> Result<Vec<f64>, String> {
    use crate::dataset::column_edits::{parse_calendar, validate_calendar_pattern};
    use chrono::{Datelike, NaiveTime, Timelike};
    if !(1..=32).contains(&patterns.len()) {
        return Err("Choose 1–32 calendar or clock formats.".into());
    }
    let formats = patterns
        .iter()
        .map(|pattern| {
            validate_calendar_pattern(pattern)?;
            let clock = !pattern.contains("%Y") && !pattern.contains("%y");
            if clock && !pattern.contains("%I") && !pattern.contains("%H") {
                return Err("Choose a calendar or clock format.");
            }
            Ok((pattern.as_str(), clock))
        })
        .collect::<Result<Vec<_>, _>>()?;
    let extract = |s: &str| -> Option<f64> {
        let s = s.trim();
        let (date, time) = formats.iter().find_map(|&(pattern, clock)| {
            if clock {
                Some((None, NaiveTime::parse_from_str(s, pattern).ok()?))
            } else {
                let dt = parse_calendar(s, pattern)?;
                Some((Some(dt.date()), dt.time()))
            }
        })?;
        Some(match part {
            Part::Year => date.map_or(0, |d| d.year()) as f64,
            Part::Month => date.map_or(0, |d| d.month()) as f64,
            Part::Day => date.map_or(0, |d| d.day()) as f64,
            Part::Hour => time.hour() as f64,
            Part::Minute => time.minute() as f64,
            Part::Second => time.second() as f64,
        })
    };
    match (field, constant) {
        (Some(name), None) => {
            let col = ds
                .columns
                .iter()
                .position(|s| s == &name)
                .ok_or("Unknown date column.")?;
            Ok((0..ds.keys.len())
                .map(|row| {
                    match ds.cell(row, col) {
                        Value::String(s) => extract(&s),
                        Value::Number(v) => v.as_f64().and_then(|n| extract(&n.to_string())),
                        _ => None,
                    }
                    .unwrap_or(f64::NAN)
                })
                .collect())
        }
        (None, Some(s)) if s.len() <= 128 => {
            let value = extract(&s).ok_or("Date constant does not match the input format.")?;
            Ok(vec![value; ds.keys.len()])
        }
        _ => Err("Choose a date field or a constant.".into()),
    }
}

#[test]
fn ordered_calendar_formats_choose_first_valid_per_row() {
    let ds = crate::csv::read(
        b"stamp,id\n04/03/2024,1\n29/02/2024,2\n2024-12-31,3\n29/02/2023,4\n23:56,5\n",
        &Default::default(),
    )
    .unwrap();
    let run = |formats: Value| {
        calculate(&ds, &json!({"op":"date","x":"stamp","part":"Month","patterns":formats}), None)
    };
    let a = run(json!(["%d/%m/%Y","%m/%d/%Y","%Y-%m-%d","%H:%M"])).unwrap();
    assert_eq!(a["values"], json!([3.,2.,12.,null,0.]));
    let b = run(json!(["%m/%d/%Y","%d/%m/%Y"])).unwrap();
    assert_eq!(b["values"], json!([4.,2.,null,null,null]));
    assert!(run(json!([])).is_err());
    assert!(run(json!(vec!["%H:%M"; 33])).is_err());
    assert!(run(json!(["%Y-%m-%d", "%z"])).is_err());
    assert!(calculate(&ds, &json!({"op":"date","x":"stamp","part":"Year",
        "pattern":"%Y-%m-%d","patterns":["%Y-%m-%d"]}), None).is_err());
}

#[test]
fn date_parts_use_calendar_fields_and_checked_constants() {
    let ds = crate::csv::read(
        b"stamp,n\n2024-02-29,20201211162345\n2023-02-29,20200318000506\n",
        &Default::default(),
    )
    .unwrap();
    let run = |opts: Value| calculate(&ds, &opts, None);
    let day = run(json!({"op":"date","part":"Day","x":"stamp","pattern":"%Y-%m-%d"})).unwrap();
    assert_eq!(day["values"], json!([29., null]));
    let hour = run(json!({"op":"date","part":"Hour","x":"n","pattern":"%Y%m%d%H%M%S"})).unwrap();
    assert_eq!(hour["values"], json!([16., 0.]));
    for (s, h) in [("12:35:03 AM", 0.), ("12:35:03 PM", 12.)] {
        let v =
            run(json!({"op":"date","part":"Hour","constant":s,"pattern":"%I:%M:%S %p"})).unwrap();
        assert_eq!(v["values"], json!([h, h]));
    }
    for bad in [
        json!({"part":"Year","constant":"20230229"}),
        json!({"part":"Hour","x":"n","constant":"20241231"}),
        json!({"part":"Year","x":"absent"}),
    ] {
        let mut v = bad;
        v["pattern"] = json!("%Y%m%d");
        v["op"] = json!("date");
        assert!(run(v).is_err());
    }
}

// Group previews only accept table transforms and table rates. A period
// cannot invoke a different study or recursively issue calculator requests.
fn spatial_step(
    ds: &Dataset,
    step: &Value,
    manager: Option<&crate::weights_manager::Manager>,
) -> Result<Vec<f64>, String> {
    let options = &step["options"];
    let result = match step["model"].as_str() {
        Some("weights22") if options["action"] == "transform" => manager
            .ok_or("Choose a weights matrix.")?
            .run(ds, options)?,
        Some("spatial_tool")
            if options["table"] == true
                && matches!(
                    step["method"].as_str(),
                    Some("rate" | "eb" | "risk" | "ebstandard")
                ) =>
        {
            super::Spec::parse(step.clone())?.run(ds, None)?
        }
        _ => return Err("Choose a spatial lag or table rate.".into()),
    };
    let keys = result["keys"].as_array().ok_or("Missing result keys.")?;
    let values = result["values"]
        .as_array()
        .ok_or("Missing result values.")?;
    if keys.len() != ds.keys.len()
        || values.len() != keys.len()
        || keys
            .iter()
            .zip(&ds.keys)
            .any(|(key, name)| key.as_str() != Some(name.as_str()))
    {
        return Err("Unexpected spatial calculation order.".into());
    }
    values
        .iter()
        .map(|v| {
            if v.is_null() {
                Ok(f64::NAN)
            } else {
                v.as_f64()
                    .ok_or_else(|| "Expected a numeric result.".into())
            }
        })
        .collect()
}

pub(crate) fn calculate(
    ds: &Dataset,
    options: &Value,
    manager: Option<&crate::weights_manager::Manager>,
) -> Result<Value, String> {
    let mut input = options.clone();
    let targets = input.as_object_mut().and_then(|m| m.remove("targets"));
    let steps = input.as_object_mut().and_then(|m| m.remove("steps"));
    let fields: Vec<String> = match targets {
        None => vec![],
        Some(value) => {
            let fields: Vec<String> = serde_json::from_value(value).map_err(|e| e.to_string())?;
            if fields.is_empty() || fields.len() > 100 || ds.keys.len() > 1_000_000 / fields.len() {
                return Err("Choose at most 100 periods and one million target cells.".into());
            }
            fields
        }
    };
    // A separate operation per populated period is evaluated against the
    // same snapshot, even when the destination group is also an operand.
    let rows = ds.keys.len();
    let (values, ranks) = if let Some(steps) = steps {
        let steps = steps.as_array().ok_or("Expected a period list.")?;
        if fields.is_empty() || fields.len() != steps.len() || input != json!({}) {
            return Err("Choose one operation for each populated target period.".into());
        }
        let mut values = Vec::with_capacity(steps.len() * rows);
        for step in steps {
            if step.get("model").is_some() {
                values.extend(spatial_step(ds, step, manager)?);
                continue;
            }
            let step: Operation =
                serde_json::from_value(step.clone()).map_err(|e| e.to_string())?;
            if !matches!(
                step,
                Operation::Univariate { .. } | Operation::Bivariate { .. } | Operation::Date { .. }
            ) {
                return Err("Choose a variable operation for each period.".into());
            }
            let calendar = matches!(step, Operation::Date { .. });
            let result = evaluate(ds, step, 1, true)?;
            if calendar && result.iter().all(|v| v.is_nan()) {
                return Err("No dates recognized. Check the variable and input format.".into());
            }
            values.extend(result);
        }
        (values, false)
    } else {
        let op: Operation = serde_json::from_value(input).map_err(|e| e.to_string())?;
        if !fields.is_empty()
            && !matches!(
                op,
                Operation::Normal { .. } | Operation::Uniform { .. } | Operation::Enumerate { .. }
            )
        {
            return Err("Choose a Special operation.".into());
        }
        let ranks = matches!(op, Operation::Enumerate { .. });
        (
            evaluate(ds, op, fields.len().max(1), !fields.is_empty())?,
            ranks,
        )
    };
    if !fields.is_empty() {
        let types = ds.variable_info();
        let mut columns = Vec::new();
        for (i, field) in fields.iter().enumerate() {
            let col = ds
                .columns
                .iter()
                .position(|s| s == field)
                .ok_or("Unknown result column.")?;
            let integer = match types[col]["format"]["kind"].as_str() {
                Some("integer") => true,
                Some("number") => false,
                _ => return Err("Choose an existing numeric variable.".into()),
            };
            let start = if ranks { 0 } else { i * rows };
            let out = values[start..start + rows]
                .iter()
                .map(|&x| if integer { x.trunc() } else { x })
                .collect::<Vec<_>>();
            let before = (0..rows).map(|r| ds.cell(r, col)).collect::<Vec<_>>();
            columns.push(json!({"field":field,"before":before,"values":out,"integer":integer}));
        }
        return Ok(json!({"keys":ds.keys,"columns":columns}));
    }
    Ok(json!({"keys":ds.keys,"values":values}))
}

fn evaluate(
    ds: &Dataset,
    op: Operation,
    periods: usize,
    targeting: bool,
) -> Result<Vec<f64>, String> {
    // Draw one continuous stream in period order, as in FieldNewCalcSpecialDlg.
    // Enumeration instead repeats the same keyed ranks for every period.
    let rows = ds.keys.len();
    let ranks = matches!(op, Operation::Enumerate { .. });
    let n = if ranks { rows } else { rows * periods };
    let nullable = matches!(
        op,
        Operation::Date { .. } | Operation::Univariate { .. } | Operation::Bivariate { .. }
    );
    let integer = matches!(
        op,
        Operation::Normal { integer: true, .. } | Operation::Uniform { integer: true, .. }
    );
    if integer && targeting {
        return Err("Existing result variables already have a type.".into());
    }
    let mut values: Vec<f64> = match op {
        Operation::Date {
            part,
            pattern,
            patterns,
            x,
            constant,
        } => {
            let formats = match (pattern, patterns) {
                (Some(single), None) => vec![single],
                (None, Some(list)) => list,
                _ => return Err("Choose either pattern or patterns.".into()),
            };
            calendar(ds, part, &formats, x, constant)?
        }
        Operation::Bivariate { method, x, y } => {
            let mut values = x.resolve(ds)?;
            for (v, right) in values.iter_mut().zip(y.resolve(ds)?) {
                *v = method.apply(*v, right);
            }
            values
        }
        Operation::Univariate { method, x, seed } => transform(x.resolve(ds)?, method, seed)?,
        Operation::Normal {
            seed,
            mean,
            deviation,
            stream,
            ..
        } => {
            if deviation <= 0.0 {
                return Err("Standard deviation must be positive.".into());
            }
            match stream {
                Stream::Classic => {
                    let mut draws = geoda_statistics::classic::LegacyDraws::new(seed.into(), 1);
                    (0..n)
                        .map(|_| mean + deviation * draws.standard_normal())
                        .collect()
                }
                Stream::SplitMix => {
                    // Retain the previous preview stream for saved teaching scripts.
                    let mut state = u64::from(seed);
                    (0..n)
                        .map(|_| {
                            let r = libm::sqrt(-2.0 * libm::log(1.0 - uniform(&mut state)));
                            let z = r * libm::cos(std::f64::consts::TAU * uniform(&mut state));
                            mean + deviation * z
                        })
                        .collect()
                }
            }
        }
        Operation::Uniform { seed, stream, .. } => match stream {
            Stream::Classic => {
                let mut draws = geoda_statistics::classic::LegacyDraws::new(seed.into(), 1);
                (0..n).map(|_| draws.unit()).collect()
            }
            Stream::SplitMix => {
                let mut state = u64::from(seed);
                (0..n).map(|_| uniform(&mut state)).collect()
            }
        },
        Operation::Enumerate {
            sort_field,
            descending,
        } => {
            if let Some(field) = sort_field {
                let column = ds
                    .columns
                    .iter()
                    .position(|s| s == &field)
                    .ok_or("Unknown sort field")?;
                let mut values = vec![0.; n];
                for (i, slot) in ds.sorted(column, descending).into_iter().enumerate() {
                    values[slot] = (i + 1) as f64;
                }
                values
            } else if descending {
                return Err("Choose a sort field".into());
            } else {
                (1..=n).map(|i| i as f64).collect()
            }
        }
    };
    if values
        .iter()
        .any(|v| v.is_infinite() || (!nullable && v.is_nan()))
    {
        return Err("Result exceeds numeric range.".into());
    }
    if integer {
        values.iter_mut().for_each(|v| *v = v.trunc());
    }
    Ok(values)
}
