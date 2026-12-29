//! Variable operations are staged against a single immutable revision. Only
//! the affected Arrow column is rebuilt. Row keys and geometry never change.
use super::{identifier, Column, Dataset, MAX_COLUMNS};
use crate::{theme::Theme, Plot};
use arrow_array::{ArrayRef, RecordBatch, StringArray};
use arrow_schema::{Field, Schema};
use chrono::{Datelike, NaiveDate, NaiveDateTime, NaiveTime};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::HashMap, sync::Arc};

const ISO: &str = "%Y-%m-%d %H:%M:%S";

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
enum Kind {
    Number,
    Integer,
    Text,
    Date,
    Time,
    Datetime,
    Bool,
    Unknown,
}
impl Kind {
    fn temporal(self) -> bool {
        matches!(self, Self::Date | Self::Time | Self::Datetime)
    }

    fn pattern(self) -> &'static str {
        match self {
            Self::Date => "%Y-%m-%d",
            Self::Time => "%H:%M:%S",
            _ => ISO,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone, Copy, Default)]
#[serde(rename_all = "lowercase")]
enum Style {
    #[default]
    Plain,
    Comma,
    Dot,
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone, Copy)]
#[serde(deny_unknown_fields)]
struct Dbf {
    width: u8,
    decimals: u8,
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone, Copy)]
#[serde(deny_unknown_fields)]
pub struct Format {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    dbf: Option<Dbf>,
    kind: Kind,
    #[serde(default)]
    digits: Option<u8>,
    #[serde(default)]
    style: Style,
}

impl Format {
    fn check(self) -> Result<(), String> {
        if let Some(Dbf { width, decimals }) = self.dbf {
            let valid = match self.kind {
                Kind::Number => {
                    (1..=15).contains(&decimals) && (decimals + 2..=35).contains(&width)
                }
                Kind::Integer => decimals == 0 && (1..=20).contains(&width),
                Kind::Text => decimals == 0 && (1..=254).contains(&width),
                _ => false,
            };
            if !valid {
                return Err("Check DBF field width and decimal places.".into());
            }
        }
        if self
            .digits
            .is_some_and(|d| d > 15 || self.kind != Kind::Number)
            || (self.style != Style::Plain && !matches!(self.kind, Kind::Integer | Kind::Number))
        {
            return Err("Use 0–15 decimal places for real numbers only".into());
        }
        Ok(())
    }
    fn physical(self) -> &'static str {
        match self.kind {
            Kind::Number | Kind::Integer => "number",
            Kind::Text | Kind::Date | Kind::Time | Kind::Datetime => "text",
            Kind::Bool => "bool",
            Kind::Unknown => "unknown",
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Assignment {
    write: bool,
    value: Value,
}

// Session history retains only the previous Arrow columns. A project saved
// after a deletion must not persist the removed values or their history.
struct Removed {
    index: usize,
    name: String,
    schema: Arc<Field>,
    array: ArrayRef,
    format: Option<Format>,
}

pub(crate) struct Deletion {
    removed: Vec<Removed>,
    axes: [String; 3],
    fallback: [String; 3],
    method: String,
    k: usize,
    style: Option<crate::theme::MapStyle>,
    defaults: [String; 2],
}

fn axes(t: &Theme) -> [String; 3] {
    [t.x.clone(), t.y.clone(), t.field.clone()]
}

pub(crate) enum Previous {
    Assignment {
        field: String,
        data: ArrayRef,
        format: Option<Format>,
    },
    Deletion(Box<Deletion>),
}

impl Previous {
    pub(crate) fn describe(&self, info: &mut Value) {
        match self {
            Self::Assignment { field, .. } => info["undoAssignment"] = json!(field),
            Self::Deletion(d) => {
                info["undoDeletion"] = json!(d.removed.iter().map(|v| &v.name).collect::<Vec<_>>())
            }
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Sequence {
    RecordIds,
}

// A plain string retains the original Add Variable wire format.
// A calculator preview has exactly one keyed value for each source row.
#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
pub enum Initial {
    Constant(String),
    Sequence {
        sequence: Sequence,
    },
    Indicator {
        base: String,
        selected: Option<f64>,
        unselected: Option<f64>,
        #[serde(rename = "neighborWeights")]
        neighbor_weights: Option<crate::weights_manager::SelectionWeights>,
    },
    Computed {
        keys: Vec<String>,
        values: Vec<Value>,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Position {
    First,
    Last,
    Before(String),
}

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase", deny_unknown_fields)]
pub enum Edit {
    Add {
        name: String,
        format: Format,
        initial: Initial,
        position: Option<Position>,
    },
    Drop {
        field: String,
        confirm: String,
    },
    DropMany {
        fields: Vec<String>,
        confirm: String,
    },
    Undrop {
        fields: Vec<String>,
    },
    Set {
        field: String,
        name: String,
        format: Format,
        pattern: Option<String>,
        patterns: Option<Vec<String>>,
    },
    Assign {
        field: String,
        confirm: String,
        base: String,
        selected: Assignment,
        unselected: Assignment,
        #[serde(rename = "neighborWeights")]
        neighbor_weights: Option<crate::weights_manager::SelectionWeights>,
    },
    Recode {
        field: String,
        confirm: String,
        changes: Vec<(String, String, String)>,
    },
    ReplaceSeries {
        groups: Vec<crate::time_groups::Group>,
        group: String,
        confirm: String,
        labels: Vec<String>,
        fields: Vec<String>,
        keys: Vec<String>,
        values: Vec<Vec<Value>>,
        before: Vec<Vec<Value>>,
    },
    Replace {
        field: String,
        confirm: String,
        keys: Vec<String>,
        values: Vec<Value>,
        before: Vec<Value>,
    },
    Restore {
        field: String,
    },
    Cell {
        field: String,
        key: String,
        input: Option<String>,
    },
}

impl Edit {
    pub(crate) fn targets(&self) -> &[String] {
        match self {
            Self::Add { .. } | Self::Undrop { .. } => &[],
            Self::DropMany { fields, .. } | Self::ReplaceSeries { fields, .. } => fields,
            Self::Drop { field, .. }
            | Self::Set { field, .. }
            | Self::Assign { field, .. }
            | Self::Recode { field, .. }
            | Self::Replace { field, .. }
            | Self::Restore { field }
            | Self::Cell { field, .. } => std::slice::from_ref(field),
        }
    }
}

pub(crate) fn validate_calendar_pattern(pattern: &str) -> Result<(), &'static str> {
    // Accept only clock/calendar tokens. Time zone offsets or fractions
    // cannot be silently discarded when creating a second-resolution value.
    let mut tokens = pattern.chars();
    if pattern.len() > 128 {
        return Err("date/time format too long");
    }
    while let Some(c) = tokens.next() {
        if c == '%'
            && !tokens
                .next()
                .is_some_and(|token| "YymdHeIMSp%".contains(token))
        {
            return Err("unsupported date/time token");
        }
    }
    Ok(())
}

pub(crate) fn parse_calendar(s: &str, pattern: &str) -> Option<NaiveDateTime> {
    let time = if pattern.contains("%H") || pattern.contains("%I") {
        NaiveDateTime::parse_from_str(s, pattern).ok()
    } else if pattern.contains("%S") || pattern.contains("%M") || pattern.contains("%p") {
        None
    } else {
        NaiveDate::parse_from_str(s, pattern)
            .ok()
            .and_then(|d| d.and_hms_opt(0, 0, 0))
    };
    time.filter(|d| (1..=9999).contains(&d.year()))
}

// Selecting Date or Time can extract a component from a full timestamp.
// Never manufacture a date for a clock without a calendar.
fn temporal_value(s: &str, kind: Kind, pattern: &str) -> Result<String, &'static str> {
    validate_calendar_pattern(pattern)?;
    let invalid = "date/time does not match the input format";
    if kind == Kind::Time && !pattern.contains("%Y") && !pattern.contains("%y") {
        return NaiveTime::parse_from_str(s, pattern)
            .map(|t| t.format(kind.pattern()).to_string())
            .map_err(|_| invalid);
    }
    if kind == Kind::Time && !pattern.contains("%H") && !pattern.contains("%I") {
        return Err(invalid);
    }
    let dt = parse_calendar(s, pattern).ok_or(invalid)?;
    Ok(dt.format(kind.pattern()).to_string())
}

#[test]
fn civil_date_and_clock_conversions() {
    let full = "%m/%d/%Y %I:%M:%S %p";
    let leap = "02/29/2024 11:50:02 PM";
    assert_eq!(
        temporal_value(leap, Kind::Date, full).unwrap(),
        "2024-02-29"
    );
    assert_eq!(temporal_value(leap, Kind::Time, full).unwrap(), "23:50:02");
    assert_eq!(
        temporal_value("12:03 AM", Kind::Time, "%I:%M %p").unwrap(),
        "00:03:00"
    );
    for (kind, text) in [(Kind::Date, "2023-02-29"), (Kind::Time, "24:01:00")] {
        assert!(temporal_value(text, kind, kind.pattern()).is_err());
    }
    assert!(temporal_value("23:00:00", Kind::Date, Kind::Time.pattern()).is_err());
    assert!(temporal_value("2024-03-04", Kind::Time, Kind::Date.pattern()).is_err());
    assert!(temporal_value("12:00+02:00", Kind::Time, "%H:%M%z").is_err());
}

fn conversion_patterns<'a>(
    kind: Kind,
    pattern: Option<&'a str>,
    patterns: Option<&'a [String]>,
) -> Result<Vec<&'a str>, &'static str> {
    if kind == Kind::Unknown || (!kind.temporal() && (pattern.is_some() || patterns.is_some())) {
        return Err("Choose a valid target type and date format");
    }
    match (pattern, patterns) {
        (None, None) => Ok(vec![kind.pattern()]),
        (Some(single), None) => Ok(vec![single]),
        (Some(_), Some(_)) => Err("Choose either pattern or patterns."),
        (None, Some(list)) => {
            if !(1..=32).contains(&list.len()) {
                return Err("Choose 1–32 calendar or clock formats.");
            }
            for item in list {
                validate_calendar_pattern(item)?;
                if !["%Y", "%y", "%H", "%I"]
                    .iter()
                    .any(|token| item.contains(token))
                {
                    return Err("Choose a calendar or clock format.");
                }
            }
            Ok(list.iter().map(String::as_str).collect())
        }
    }
}

#[test]
fn mixed_temporal_conversion() {
    let formats = ["%d/%m/%Y", "%m/%d/%Y", "%Y-%m-%d %H:%M:%S", "%H:%M"];
    let date = |s: &str| convert_formats(json!(s), Kind::Date, &formats);
    assert_eq!(date("04/03/2024").unwrap(), "2024-03-04");
    assert_eq!(date("02/29/2024").unwrap(), "2024-02-29");
    assert!(date("02/29/2023").is_err());
    assert!(date("23:45").is_err());
    let time = |s: &str| convert_formats(json!(s), Kind::Time, &formats);
    assert_eq!(time("23:45").unwrap(), "23:45:00");
    assert_eq!(time("2024-02-29 07:12:45").unwrap(), "07:12:45");
    assert!(time("04/03/2024").is_err());
    assert_eq!(
        convert_formats(Value::Null, Kind::Date, &formats).unwrap(),
        Value::Null
    );
}

fn convert(value: Value, kind: Kind, pattern: &str) -> Result<Value, &'static str> {
    convert_formats(value, kind, &[pattern])
}

fn convert_formats(value: Value, kind: Kind, patterns: &[&str]) -> Result<Value, &'static str> {
    if value.is_null() {
        return Ok(Value::Null);
    }
    if let Some(v) = value.as_f64() {
        if kind == Kind::Number {
            return Ok(value);
        }
        if kind == Kind::Integer && (v.fract() != 0. || v.abs() >= 9007199254740992.) {
            return Err("expected an exact integer in the safe range");
        }
    }
    let raw = match value {
        Value::String(s) => s,
        Value::Number(v) => v.as_f64().ok_or("invalid number")?.to_string(),
        Value::Bool(b) => b.to_string(),
        _ => return Err("expected a scalar"),
    };
    let s = raw.trim();
    Ok(match kind {
        Kind::Number => {
            let number = s
                .parse::<f64>()
                .ok()
                .filter(|v| v.is_finite())
                .ok_or("expected a finite number")?;
            if number.abs() >= 9007199254740992.
                && s.trim_start_matches(['-', '+'])
                    .bytes()
                    .all(|c| c.is_ascii_digit())
            {
                return Err("keep large identifiers as strings");
            }
            number.into()
        }
        Kind::Integer => s
            .parse::<i64>()
            .ok()
            .filter(|v| v.unsigned_abs() < 1u64 << 53)
            .ok_or("expected an exact integer in the safe range")?
            .into(),
        Kind::Text => raw.into(),
        Kind::Date | Kind::Time | Kind::Datetime => {
            let mut reason = "date/time does not match the input format";
            for pattern in patterns {
                match temporal_value(s, kind, pattern) {
                    Ok(text) => return Ok(text.into()),
                    Err(error) => reason = error,
                }
            }
            return Err(reason);
        }
        Kind::Bool => s
            .parse::<bool>()
            .map_err(|_| "expected true or false")?
            .into(),
        Kind::Unknown => return Err("choose a type before entering a value"),
    })
}

/// The preview may suggest a type. Only explicit choices constrain the
/// import, and they use the same conversions as Edit Variable Properties.
#[derive(Clone, Debug, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Input {
    String,
    Integer,
    Real,
    Bool,
    Date,
    DateTime,
    UsDate,
    UsDateTime,
}
impl Input {
    fn kind(self) -> Kind {
        match self {
            Self::Integer => Kind::Integer,
            Self::String => Kind::Text,
            Self::Bool => Kind::Bool,
            Self::Real => Kind::Number,
            _ => Kind::Datetime,
        }
    }

    pub(crate) fn read(self, s: String) -> Result<Value, &'static str> {
        // Decimal spellings such as 21325.0 are common in exported CSV.
        // Strip zero fractions lexically so a rounded f64 cannot turn a
        // nonintegral value or a large identifier into a valid integer.
        if self == Self::Integer {
            if let Some((whole, fraction)) = s.trim().split_once('.') {
                if !fraction.is_empty() && fraction.bytes().all(|b| b == b'0') {
                    return convert(Value::String(whole.into()), Kind::Integer, ISO);
                }
            }
        }
        let pattern = match self {
            Self::Date => "%Y-%m-%d",
            Self::UsDate => "%m/%d/%Y",
            Self::UsDateTime => "%m/%d/%Y %I:%M:%S %p",
            _ => ISO,
        };
        convert(Value::String(s), self.kind(), pattern)
    }
}

impl Dataset {
    pub(crate) fn input_formats(&mut self, types: &std::collections::BTreeMap<String, Input>) {
        for (name, value) in types {
            self.formats.insert(
                name.clone(),
                Format {
                    dbf: None,
                    kind: value.kind(),
                    style: Style::Plain,
                    digits: None,
                },
            );
        }
    }

    // Both Shapefile and standalone dBASE imports use the same limits.
    // A source header is a hint. Ignore unsupported widths and never coerce
    // an explicitly retyped preview column back to its source type.
    pub(crate) fn dbf_formats<'a>(
        &mut self,
        fields: impl Iterator<Item = (&'a str, Input, u8, u8)>,
    ) {
        let types = self.types();
        for (name, input, width, decimals) in fields {
            let Some(i) = self.columns.iter().position(|s| s == name) else {
                continue;
            };
            let kind = input.kind();
            let format = Format {
                kind,
                style: Style::Plain,
                digits: (kind == Kind::Number).then_some(decimals.min(6)),
                dbf: Some(Dbf { width, decimals }),
            };
            if format.check().is_ok()
                && (types[i] == "unknown" || types[i] == format.physical())
                && self.formats.get(name).is_none_or(|f| f.kind == kind)
            {
                self.formats.insert(name.to_owned(), format);
            }
        }
    }

    fn format_at(&self, i: usize, storage: &str) -> Format {
        self.formats
            .get(&self.columns[i])
            .copied()
            .unwrap_or_else(|| Format {
                dbf: None,
                kind: match storage {
                    "number" => Kind::Number,
                    "text" => Kind::Text,
                    "bool" => Kind::Bool,
                    _ => Kind::Unknown,
                },
                style: Style::Plain,
                digits: None,
            })
    }
    fn recode_target(&self, field: &str) -> Result<usize, String> {
        let i = self
            .columns
            .iter()
            .position(|s| s == field)
            .ok_or("Unknown text field.")?;
        if self.format_at(i, self.types()[i]).kind != Kind::Text {
            return Err("Choose a text column.".into());
        }
        if self.matches_key(i) {
            return Err("Keep row identifiers unchanged.".into());
        }
        Ok(i)
    }

    // A conditional plot can group by text (including a row identifier).
    // Give the picker only the null mask, never a copy of every string.
    pub(crate) fn text_conditions(&self) -> Value {
        use arrow_array::Array;
        let mut masks = serde_json::Map::new();
        for (i, kind) in self.types().into_iter().enumerate() {
            if self.format_at(i, kind).kind == Kind::Text {
                let column = self.batch.column(i + 1);
                let missing: Vec<_> = if column.logical_null_count() == column.len() {
                    (0..column.len()).collect()
                } else if column.null_count() == 0 {
                    Vec::new()
                } else {
                    (0..column.len())
                        .filter(|&row| column.is_null(row))
                        .collect()
                };
                masks.insert(self.columns[i].clone(), json!(missing));
            }
        }
        Value::Object(masks)
    }

    pub(crate) fn text_column(&self, field: &str) -> Result<Value, String> {
        let i = self.recode_target(field)?;
        let values: Vec<_> = (0..self.keys.len()).map(|r| self.cell(r, i)).collect();
        Ok(json!({"keys":self.keys,"values":values}))
    }

    // Only explicit DBF output settings travel with project notifications.
    pub(crate) fn describe_dbf(&self, info: &mut Value) {
        let fields: serde_json::Map<_, _> = self
            .formats
            .iter()
            .filter_map(|(name, f)| {
                f.dbf.map(|d| {
                    (
                        name.clone(),
                        json!({"width":d.width, "decimals":d.decimals,
                    "numeric":matches!(f.kind, Kind::Number | Kind::Integer)}),
                    )
                })
            })
            .collect();
        if !fields.is_empty() {
            info["dbfFields"] = Value::Object(fields);
        }
    }

    pub fn variable_info(&self) -> Vec<Value> {
        self.types().into_iter().enumerate().map(|(i,t)|
            json!({"format":self.format_at(i,t),"missing":self.batch.column(i+1).logical_null_count()})).collect()
    }
    pub(super) fn validate_formats(&self) -> Result<(), String> {
        let types = self.types();
        for (name, f) in &self.formats {
            f.check()?;
            let i = self
                .columns
                .iter()
                .position(|c| c == name)
                .ok_or("Format refers to an unknown field")?;
            if types[i] != "unknown" && types[i] != f.physical() {
                return Err("Field format does not match storage".into());
            }
            if f.kind == Kind::Integer || f.kind.temporal() {
                for row in 0..self.keys.len() {
                    let value = self.cell(row, i);
                    let v = convert(value.clone(), f.kind, f.kind.pattern())?;
                    if f.kind.temporal() && v != value {
                        return Err("Noncanonical datetime".into());
                    }
                }
            }
        }
        Ok(())
    }

    // Both the read-only preview and replacement use exactly this parser
    // and these row/layer storage limits, always in source-key order.
    fn converter<'a>(
        &'a self,
        index: usize,
        kind: Kind,
        patterns: &'a [&'a str],
    ) -> impl FnMut(usize, Value) -> Result<Value, &'static str> + 'a {
        let text: Vec<_> = self
            .batch
            .columns()
            .iter()
            .enumerate()
            .filter(|(i, _)| *i != 0 && *i != index + 1)
            .filter_map(|(_, a)| a.as_any().downcast_ref::<StringArray>())
            .collect();
        let mut bytes = 0;
        move |row, input| {
            let value = convert_formats(input, kind, patterns)?;
            if let Some(s) = value.as_str() {
                if s.len() + text.iter().map(|a| a.value(row).len()).sum::<usize>() > 4096 {
                    return Err("combined text exceeds 4096 bytes");
                }
                bytes += s.len();
                if bytes > crate::project::MAX_LAYER_BYTES {
                    return Err("Text exceeds the layer budget");
                }
            }
            Ok(value)
        }
    }

    pub(crate) fn conversion_preview(&self, options: Value) -> Result<Value, String> {
        #[derive(Deserialize)]
        #[serde(deny_unknown_fields)]
        struct Request {
            field: String,
            format: Format,
            pattern: Option<String>,
            patterns: Option<Vec<String>>,
        }
        let Request {
            field,
            format,
            pattern,
            patterns,
        } = serde_json::from_value(options).map_err(|e| e.to_string())?;
        format.check()?;
        let inputs = conversion_patterns(format.kind, pattern.as_deref(), patterns.as_deref())?;
        let i = self
            .columns
            .iter()
            .position(|name| name == &field)
            .ok_or("Unknown table field")?;
        let current = self.format_at(i, self.types()[i]);
        let mut convert = self.converter(i, format.kind, &inputs);
        let (mut missing, mut invalid) = (0, 0);
        let mut examples = Vec::new();
        let mut problems = Vec::new();
        for (row, key) in self.keys.iter().enumerate() {
            let before = self.cell(row, i);
            if before.is_null() {
                missing += 1;
                continue;
            }
            let after = if current.kind == format.kind {
                Ok(before.clone())
            } else {
                convert(row, before.clone())
            };
            match after {
                Ok(value) if examples.len() < 4 => {
                    examples.push(json!({"key":key,"before":before,"after":value}));
                }
                Err(reason) => {
                    invalid += 1;
                    if problems.len() < 5 {
                        problems.push(json!({"key":key,"before":before,"reason":reason}));
                    }
                }
                _ => {}
            }
        }
        let rows = self.keys.len();
        Ok(
            json!({"field":field,"from":current,"to":format,"rows":rows,"missing":missing,
            "valid":rows-missing-invalid,"invalid":invalid,"examples":examples,"problems":problems}),
        )
    }

    fn replacement<F>(
        &self,
        index: usize,
        kind: Kind,
        patterns: &[&str],
        mut input: F,
    ) -> Result<ArrayRef, String>
    where
        F: FnMut(usize) -> Value,
    {
        let mut convert = self.converter(index, kind, patterns);
        let mut column = Column::default();
        for i in 0..self.keys.len() {
            let value =
                convert(i, input(i)).map_err(|e| format!("Record {}: {e}", self.keys[i]))?;
            column.insert(i, value)?;
        }
        column.fill_to(self.keys.len());
        column.freeze(self.keys.len())
    }

    fn matches_key(&self, i: usize) -> bool {
        self.columns[i].eq_ignore_ascii_case("CODE_DE")
            || self
                .keys
                .iter()
                .enumerate()
                .all(|(row, key)| match self.cell(row, i) {
                    Value::String(s) => s == *key,
                    Value::Number(n) => n.as_f64().is_some_and(|v| v.to_string() == *key),
                    _ => false,
                })
    }

    pub(crate) fn edit_variable(
        &mut self,
        edit: Edit,
        theme: &Theme,
        analysis: bool,
        bits: &[u8],
        previous: &mut Option<Previous>,
    ) -> Result<(Theme, Plot), String> {
        let mut names = self.columns.clone();
        let schema = self.batch.schema();
        let mut fields = schema.fields().to_vec();
        let mut arrays = self.batch.columns().to_vec();
        let mut formats = self.formats.clone();
        let lookup = |name: &String| {
            self.columns
                .iter()
                .position(|s| s == name)
                .ok_or("Select a source variable")
        };
        let check_name = |name: &String, except: Option<usize>| {
            if !identifier(name)
                || name.trim() != name
                || name.eq_ignore_ascii_case("__geoda_ids")
                || schema.fields().iter().enumerate().any(|(i, f)| {
                    Some(i) != except.map(|j| j + 1) && f.name().eq_ignore_ascii_case(name)
                })
                || self
                    .columns
                    .iter()
                    .enumerate()
                    .any(|(i, s)| Some(i) != except && s.eq_ignore_ascii_case(name))
            {
                return Err("Choose a unique non-reserved variable name");
            }
            Ok(())
        };
        let protected = || {
            if analysis {
                Err("Close the spatial analysis before changing its source data")
            } else {
                Ok(())
            }
        };
        let types = self.types();
        let mut renamed = None;
        let field_info = |name: &String, array: &ArrayRef| {
            Arc::new(
                Field::new(name, array.data_type().clone(), true)
                    .with_metadata(HashMap::from([("geoda:source".into(), name.clone())])),
            )
        };
        let keep_style = matches!(
            edit,
            Edit::Assign { .. }
                | Edit::Replace { .. }
                | Edit::ReplaceSeries { .. }
                | Edit::Restore { .. }
        ) || !edit.targets().contains(&theme.field);
        let mut backup = None;
        let mut restore = None;
        let target = |field: &String, confirm: &String| -> Result<(usize, Format), String> {
            protected()?;
            if confirm != field {
                return Err("Confirm the target variable before replacing values.".into());
            }
            let i = lookup(field)?;
            let format = self.format_at(i, types[i]);
            if !matches!(format.kind, Kind::Number | Kind::Integer) {
                return Err("Choose an existing numeric variable.".into());
            }
            // The internal key is never editable. Also protect an imported
            // ID column if it mirrors that key under a different name.
            if self.matches_key(i) {
                return Err("Keep row identifiers unchanged. Choose another variable.".into());
            }

            Ok((i, format))
        };
        let replace = |i: usize,
                       format: Format,
                       order: &[usize],
                       before: Vec<Value>,
                       values: Vec<Value>|
         -> Result<ArrayRef, String> {
            let before = self.keyed_values(Some(order), before)?;
            let mut values = self.keyed_values(Some(order), values)?;
            // Memory and project snapshots can advance while the dialog
            // is open. Commit only the values displayed for these keys.
            for (slot, old) in before.into_iter().enumerate() {
                if !(old.is_null() || old.is_number())
                    || old.as_f64() != self.cell(slot, i).as_f64()
                {
                    return Err("Target values changed. Preview again.".into());
                }
            }
            if values
                .iter()
                .any(|value| !value.is_null() && !value.is_number())
            {
                return Err("Replace numeric fields with numbers or missing values only.".into());
            }
            let array = self.replacement(i, format.kind, &[format.kind.pattern()], |slot| {
                values[slot].take()
            })?;
            Ok(array)
        };
        let mut assigned = None;
        let mut source_order = self.source_order;
        match edit {
            Edit::Add {
                name,
                format,
                initial,
                position,
            } => {
                format.check()?;
                if theme
                    .time
                    .as_ref()
                    .is_some_and(|t| t.groups.iter().any(|g| g.name.eq_ignore_ascii_case(&name)))
                {
                    return Err("Choose a field name distinct from grouped variables".into());
                }
                check_name(&name, None)?;
                if names.len() >= MAX_COLUMNS || self.keys.len() > 8_000_000 / (names.len() + 1) {
                    return Err("Field exceeds table limits".into());
                }
                source_order |= position.is_some();
                let i = match position {
                    Some(Position::First) => 0,
                    Some(Position::Before(reference)) => lookup(&reference)?,
                    Some(Position::Last) | None => names.len(),
                };
                // No existing text column is replaced. Include all of them
                // in per-record size checks, even for a first-column insert.
                let array = match initial {
                    Initial::Constant(value) => self.replacement(
                        names.len(),
                        format.kind,
                        &[format.kind.pattern()],
                        |_| Value::String(value.clone()),
                    )?,
                    Initial::Indicator {
                        selected,
                        unselected,
                        ..
                    } => {
                        if bits.len() != self.keys.len()
                            || !matches!(format.kind, Kind::Integer | Kind::Number)
                            || (selected.is_none() && unselected.is_none())
                        {
                            return Err("Choose an indicator type and at least one value.".into());
                        }
                        let yes = json!(selected);
                        let no = json!(unselected);
                        convert(yes.clone(), format.kind, format.kind.pattern())?;
                        convert(no.clone(), format.kind, format.kind.pattern())?;
                        self.replacement(
                            names.len(),
                            format.kind,
                            &[format.kind.pattern()],
                            |row| {
                                if bits[row] != 0 {
                                    yes.clone()
                                } else {
                                    no.clone()
                                }
                            },
                        )?
                    }
                    Initial::Sequence {
                        sequence: Sequence::RecordIds,
                    } => {
                        if !matches!(format.kind, Kind::Integer) {
                            return Err("Record IDs require an integer field.".into());
                        }
                        // Source order is independent of sorting and brushing.
                        self.replacement(
                            names.len(),
                            format.kind,
                            &[format.kind.pattern()],
                            |slot| json!(slot + 1),
                        )?
                    }
                    Initial::Computed { keys, values } => {
                        let order = self.result_order(&keys)?;
                        let mut values = self.keyed_values(Some(&order), values)?;
                        self.replacement(
                            names.len(),
                            format.kind,
                            &[format.kind.pattern()],
                            |slot| values[slot].take(),
                        )?
                    }
                };
                fields.insert(i + 1, field_info(&name, &array));
                arrays.insert(i + 1, array);
                formats.insert(name.clone(), format);
                names.insert(i, name);
            }
            remove @ (Edit::Drop { .. } | Edit::DropMany { .. }) => {
                protected()?;
                let targets = remove.targets();
                match &remove {
                    Edit::Drop { field, confirm } if confirm == field => {}
                    Edit::DropMany { confirm, .. }
                        if (2..=names.len()).contains(&targets.len())
                            && confirm == &format!("DELETE {}", targets.len()) => {}
                    _ => return Err("Confirm the variable selection before removing it".into()),
                }
                let mut indexes = targets.iter().map(lookup).collect::<Result<Vec<_>, _>>()?;
                indexes.sort_unstable();
                if indexes.windows(2).any(|pair| pair[0] == pair[1]) {
                    return Err("Choose distinct variables".into());
                }
                let mut removed = Vec::with_capacity(indexes.len());
                for &i in indexes.iter().rev() {
                    if self.matches_key(i) {
                        return Err(format!("Keep row identifier {}.", names[i]));
                    }
                    removed.push(Removed {
                        index: i,
                        format: formats.remove(&names[i]),
                        name: names.remove(i),
                        schema: fields.remove(i + 1),
                        array: arrays.remove(i + 1),
                    });
                }
                removed.reverse();
                backup = Some(Previous::Deletion(Box::new(Deletion {
                    removed,
                    axes: axes(theme),
                    fallback: Default::default(),
                    method: theme.method.clone(),
                    k: theme.k,
                    style: theme.style.clone(),
                    defaults: [self.x_name.clone(), self.y_name.clone()],
                })));
            }
            Edit::Undrop { fields: requested } => {
                protected()?;
                let Some(Previous::Deletion(d)) = previous.as_ref() else {
                    return Err("No deletion to undo on this layer.".into());
                };
                if !d.removed.iter().map(|v| &v.name).eq(requested.iter()) {
                    return Err("The removed variables changed. Reopen Delete Variable(s).".into());
                }
                let count = names.len() + d.removed.len();
                if count > MAX_COLUMNS || self.keys.len() > 8_000_000 / count {
                    return Err("Restoring these fields would exceed table limits.".into());
                }
                for old in &d.removed {
                    check_name(&old.name, None)?;
                    if old.index > names.len() {
                        return Err("Column order has changed.".into());
                    }
                    names.insert(old.index, old.name.clone());
                    fields.insert(old.index + 1, old.schema.clone());
                    arrays.insert(old.index + 1, old.array.clone());
                    if let Some(fmt) = old.format {
                        formats.insert(old.name.clone(), fmt);
                    }
                }
                restore = Some(d.as_ref());
            }
            Edit::Set {
                field,
                name,
                format,
                pattern,
                patterns,
            } => {
                format.check()?;
                let inputs =
                    conversion_patterns(format.kind, pattern.as_deref(), patterns.as_deref())?;
                let i = lookup(&field)?;
                let prior = self.format_at(i, types[i]);
                let old_name = fields[i + 1].name().clone();
                if name != field {
                    protected()?;
                    check_name(&name, Some(i))?;
                    names[i] = name.clone();
                    renamed = Some((field.clone(), name.clone()));
                }
                if format.kind != prior.kind {
                    protected()?;
                    arrays[i + 1] =
                        self.replacement(i, format.kind, &inputs, |row| self.cell(row, i))?;
                }
                if name != field || format.kind != prior.kind {
                    let mut f = field_info(&name, &arrays[i + 1]);
                    if name == field {
                        f = Arc::new(f.as_ref().clone().with_name(old_name));
                    }
                    fields[i + 1] = f;
                }
                formats.remove(&field);
                formats.insert(name, format);
            }
            Edit::Assign {
                field,
                confirm,
                selected,
                unselected,
                ..
            } => {
                let (i, format) = target(&field, &confirm)?;
                for side in [&selected, &unselected] {
                    if !side.value.is_null() && (!side.write || !side.value.is_number()) {
                        return Err("Enter a number or leave the value blank.".into());
                    }
                    convert(side.value.clone(), format.kind, format.kind.pattern())?;
                }
                let choice = |row: usize| {
                    if bits[row] != 0 {
                        &selected
                    } else {
                        &unselected
                    }
                };
                if bits.len() != self.keys.len() || !(0..bits.len()).any(|row| choice(row).write) {
                    return Err("Choose a group with at least one record to update.".into());
                }
                let array = self.replacement(i, format.kind, &[format.kind.pattern()], |row| {
                    let side = choice(row);
                    if side.write {
                        side.value.clone()
                    } else {
                        self.cell(row, i)
                    }
                })?;
                assigned = Some((field, i, format, array));
            }
            Edit::Recode {
                field,
                confirm,
                changes,
            } => {
                protected()?;
                let i = self.recode_target(&field)?;
                if field != confirm || changes.is_empty() || changes.len() > self.keys.len() {
                    return Err("Confirm the text column and review the changes.".into());
                }
                // Patches are keyed, never positional. Missing cells and untouched
                // strings stay exactly as they were in the preview snapshot.
                let mut patches = HashMap::with_capacity(changes.len());
                for (key, before, after) in changes {
                    let row = self.index(&key).ok_or("Unknown source row")?;
                    if self.cell(row, i).as_str() != Some(&before)
                        || before == after
                        || after.contains(['\0', '\u{fffd}'])
                        || patches.insert(row, after).is_some()
                    {
                        return Err("Text values changed or invalid. Preview again.".into());
                    }
                }
                let array = self.replacement(i, Kind::Text, &[ISO], |row| {
                    patches
                        .remove(&row)
                        .map(Value::String)
                        .unwrap_or_else(|| self.cell(row, i))
                })?;
                assigned = Some((field, i, self.format_at(i, types[i]), array));
            }
            Edit::ReplaceSeries {
                groups,
                group,
                confirm,
                labels,
                fields: targets,
                keys,
                values,
                before,
            } => {
                let time = theme
                    .time
                    .as_ref()
                    .ok_or("Time groups changed. Refresh the preview.")?;
                let members = &time
                    .groups
                    .iter()
                    .find(|g| g.name == group)
                    .ok_or("Time groups changed. Refresh the preview.")?
                    .fields;
                let available = members.iter().filter(|s| !s.is_empty()).collect::<Vec<_>>();
                if groups != time.groups
                    || labels != time.labels
                    || group != confirm
                    || targets.is_empty()
                    || !targets.iter().eq(available)
                    || targets.len() != values.len()
                    || targets.len() != before.len()
                    || self.keys.len() > 1_000_000 / targets.len()
                {
                    return Err("Time groups changed. Refresh the preview.".into());
                }
                let order = self.result_order(&keys)?;
                // Local Arrow column copies become visible together, after all
                // previous values, key protections and the new theme validate.
                for ((field, old), new) in targets.into_iter().zip(before).zip(values) {
                    let (i, format) = target(&field, &field)?;
                    let array = replace(i, format, &order, old, new)?;
                    fields[i + 1] = Arc::new(
                        fields[i + 1]
                            .as_ref()
                            .clone()
                            .with_data_type(array.data_type().clone()),
                    );
                    arrays[i + 1] = array;
                    formats.insert(field, format);
                }
            }
            Edit::Replace {
                field,
                confirm,
                keys,
                values,
                before,
            } => {
                let (i, format) = target(&field, &confirm)?;
                let order = self.result_order(&keys)?;
                let array = replace(i, format, &order, before, values)?;
                assigned = Some((field, i, format, array));
            }
            Edit::Restore { field } => {
                protected()?;
                let i = lookup(&field)?;
                let (data, format) = match previous.as_ref() {
                    Some(Previous::Assignment {
                        field: f,
                        data,
                        format,
                    }) if *f == field => (data, *format),
                    _ => return Err("No saved assignment for this variable.".into()),
                };
                arrays[i + 1] = data.clone();
                fields[i + 1] = Arc::new(
                    fields[i + 1]
                        .as_ref()
                        .clone()
                        .with_data_type(arrays[i + 1].data_type().clone()),
                );
                formats.remove(&field);
                if let Some(f) = format {
                    formats.insert(field, f);
                }
            }
            Edit::Cell { field, key, input } => {
                protected()?;
                let i = lookup(&field)?;
                let slot = self.index(&key).ok_or("Unknown source row")?;
                let format = self.format_at(i, types[i]);
                arrays[i + 1] =
                    self.replacement(i, format.kind, &[format.kind.pattern()], |row| {
                        if row == slot {
                            input.clone().map_or(Value::Null, Value::String)
                        } else {
                            self.cell(row, i)
                        }
                    })?;
                fields[i + 1] = Arc::new(
                    fields[i + 1]
                        .as_ref()
                        .clone()
                        .with_data_type(arrays[i + 1].data_type().clone()),
                );
                formats.insert(field, format);
            }
        }
        if let Some((field, i, format, array)) = assigned {
            backup = Some(Previous::Assignment {
                field: field.clone(),
                data: arrays[i + 1].clone(),
                format: formats.get(&field).copied(),
            });

            arrays[i + 1] = array;
            fields[i + 1] = Arc::new(
                fields[i + 1]
                    .as_ref()
                    .clone()
                    .with_data_type(arrays[i + 1].data_type().clone()),
            );
            formats.insert(field, format);
        }

        let batch = RecordBatch::try_new(
            Arc::new(Schema::new_with_metadata(fields, schema.metadata().clone())),
            arrays,
        )
        .map_err(|e| e.to_string())?;
        // Only temporarily exchange two shared snapshots for theme validation.
        // Even a classification failure leaves the active table unchanged.
        let old_batch = std::mem::replace(&mut self.batch, batch);
        let old_names = std::mem::replace(&mut self.columns, names);
        let result = (|| {
            let available = self.numeric_names();
            if available.is_empty() {
                return Err("Keep at least one numeric column for plots".to_string());
            }
            let resolve = |wanted: &str, fallback: usize| {
                let name = renamed
                    .as_ref()
                    .filter(|(from, _)| from == wanted)
                    .map_or(wanted, |(_, to)| to.as_str());
                available
                    .iter()
                    .find(|c| c.as_str() == name)
                    .unwrap_or(&available[fallback.min(available.len() - 1)])
                    .clone()
            };
            // Preserve changes made after deleting columns. Restore the old
            // axes and map style only when still showing their fallbacks.
            let prior = restore.filter(|d| {
                d.fallback == axes(theme) && d.method == theme.method && d.k == theme.k
            });
            let [x, y, field] = prior.map(|d| d.axes.clone()).unwrap_or_else(|| {
                [
                    resolve(&theme.x, 0),
                    resolve(&theme.y, 1),
                    resolve(&theme.field, 0),
                ]
            });
            let mut next = Theme::build(
                self,
                &x,
                &y,
                &field,
                &theme.method,
                theme.k,
                theme.profiles.clone(),
            )?;
            if let Some(d) = prior.filter(|_| next.field != theme.field && theme.style.is_none()) {
                next.apply_style(d.style.clone())?;
            } else if renamed
                .as_ref()
                .is_some_and(|(from, to)| *from == theme.field && *to == next.field)
            {
                next.apply_style(theme.style.clone())?;
            } else if keep_style && next.field == theme.field {
                next.apply_style(theme.style.clone())?;
            }
            next.time = theme
                .time
                .as_ref()
                .map(|v| v.renamed(renamed.as_ref(), self))
                .transpose()?;
            let plot = Plot::from_dataset(self, &x, &y, 8)?;
            if let Some(Previous::Deletion(d)) = backup.as_mut() {
                d.fallback = axes(&next);
            }
            [self.x_name, self.y_name] = restore
                .map(|d| d.defaults.clone())
                .unwrap_or_else(|| [resolve(&self.x_name, 0), resolve(&self.y_name, 1)]);
            self.formats = formats;
            self.source_order = source_order;
            Ok((next, plot))
        })();
        if result.is_err() {
            self.batch = old_batch;
            self.columns = old_names;
        } else {
            *previous = backup;
        }
        result
    }
}
