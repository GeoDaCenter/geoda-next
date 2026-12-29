//! Compare map classifications using the same reference breaks and source rows.
use super::{field, Dataset, Theme};
use serde_json::{json, Value};

pub(super) fn classify(
    ds: &Dataset,
    field: &str,
    style: &str,
    reference: &Value,
    profile: &Value,
    categories: Option<usize>,
) -> Result<Theme, String> {
    if style.starts_with("custom:") {
        let def: crate::classification_profiles::Definition =
            serde_json::from_value(profile.clone())
                .map_err(|_| "Choose an existing custom classification")?;
        if def.method() != style || !reference.is_null() {
            return Err("Custom classifications already have fixed breaks".into());
        }
        return Theme::build(
            ds,
            field,
            field,
            field,
            style,
            def.breaks.len() + 1,
            vec![def],
        );
    }
    let base = match reference {
        Value::Null => field,
        _ => reference.as_str().ok_or("Choose a reference field")?,
    };
    let (k, method) = match style {
        "unique" if reference.is_null() => (5, "unique"),
        "unique" => return Err("Unique Values uses the displayed field's own codes".into()),
        s @ ("box15" | "box30" | "stddev" | "percentile") => (6, s),
        "quartiles" => (4, "geoquantile"),
        "sextiles" => (6, "geoquantile"),
        "octiles" => (8, "geoquantile"),
        s @ ("geoquantile" | "geoequal" | "geojenks") => (categories.unwrap_or(5), s),
        _ => return Err("Choose a classification for the two maps".into()),
    };
    Theme::classify(ds, (field, field), field, base, method, k, Vec::new())
}

pub(super) fn single_theme(
    ds: &Dataset,
    name: &str,
    style: &str,
    categories: Option<usize>,
    options: &Value,
) -> Result<Theme, String> {
    if !options["naturalSeed"].is_null() {
        let seed = options["naturalSeed"]
            .as_u64()
            .filter(|_| style == "geojenks")
            .and_then(|v| u32::try_from(v).ok())
            .ok_or("Choose Natural Breaks and a 32-bit seed")?;
        let reference = match &options["reference"] {
            Value::Null => name,
            v => v.as_str().ok_or("Choose a reference field")?,
        };
        Theme::classify_with_seed(
            ds,
            (name, name),
            name,
            reference,
            style,
            categories.unwrap_or(5),
            vec![],
            Some(seed),
        )
    } else {
        classify(
            ds,
            name,
            style,
            &options["reference"],
            &options["profile"],
            categories,
        )
    }
}

pub(super) fn single(ds: &Dataset, fields: &[String], options: &Value) -> Result<Value, String> {
    let [name] = fields else {
        return Err("Choose a map variable".into());
    };
    let style = options["style"].as_str().unwrap_or("geoquantile");
    let categories = match options.get("k") {
        None => None,
        Some(v) if matches!(style, "geoquantile" | "geoequal" | "geojenks") => {
            let k = v
                .as_u64()
                .filter(|k| (2..=10).contains(k))
                .ok_or("Choose 2 to 10 categories")?;
            Some(k as usize)
        }
        Some(_) => return Err("This map uses fixed categories".into()),
    };
    if style == "themeless" {
        let n = ds.keys.len();
        return Ok(
            json!({"classes":vec![0;n],"breaks":[],"values":vec![Value::Null;n],
            "legend":[{"color":"#b5d5e7","count":n,"label":"All observations"}]}),
        );
    }
    let theme = single_theme(ds, name, style, categories, options)?;
    Ok(
        json!({"legend":theme.metadata()["legend"], "classes":theme.assignments(),"breaks":theme.breaks,
        "values":field(ds,name)?}),
    )
}

// Vol I §6.2.1. Class indices are local to each field, so a missing
// category on one axis does not shift the cut points on the other axis.
pub(super) fn compare(ds: &Dataset, fields: &[String], options: &Value) -> Result<Value, String> {
    let [x, y] = fields else {
        return Err("Choose two variables for comparison".into());
    };
    let left_style = options["style"].as_str().unwrap_or("box15");
    let right_style = match options.get("secondStyle") {
        None | Some(Value::Null) => left_style,
        Some(value) => value
            .as_str()
            .ok_or("Choose a classification for the second map")?,
    };
    let a = classify(
        ds,
        x,
        left_style,
        &options["reference"],
        &options["profile"],
        None,
    )?;
    let b = classify(
        ds,
        y,
        right_style,
        &options["secondReference"],
        &options["secondProfile"],
        None,
    )?;
    let left = a.metadata();
    let right = b.metadata();
    let rows = left["legend"].as_array().unwrap().len();
    let cols = right["legend"].as_array().unwrap().len();
    let mut cells = vec![vec![Vec::new(); cols]; rows];
    for (i, (&r, &c)) in a.assignments().iter().zip(b.assignments()).enumerate() {
        cells[r as usize][c as usize].push(i);
    }
    Ok(json!({"cells":cells,
        "left":{"legend":left["legend"],"breaks":a.breaks,"classes":a.assignments(),"values":field(ds,x)?},
        "right":{"legend":right["legend"],"breaks":b.breaks,"classes":b.assignments(),"values":field(ds,y)?}}))
}

#[test]
fn classic_natural_breaks() {
    let chicago = Dataset::from_geojson(include_bytes!(
        "../../../../../assets/demo/ChicagoCCA.geojson"
    ))
    .unwrap();
    let field = ["TOT_POP".to_string()];
    for (k, expected) in [
        (3, json!([29936, 63170])),
        (5, json!([15177, 31009, 49805, 72156])),
    ] {
        let map = single(
            &chicago,
            &field,
            &json!({"style":"geojenks","k":k,"naturalSeed":123456789}),
        )
        .unwrap();
        let cuts: Vec<f64> = serde_json::from_value(map["breaks"].clone()).unwrap();
        assert_eq!(cuts, serde_json::from_value::<Vec<f64>>(expected).unwrap());
    }
    let exact = single(&chicago, &field, &json!({"style":"geojenks","k":3})).unwrap();
    assert_eq!(exact["breaks"], json!([31009., 63170.]));
    let ceara =
        Dataset::from_geojson(include_bytes!("../../../../../assets/demo/Ceara.geojson")).unwrap();
    let map = single(
        &ceara,
        &["housing".into()],
        &json!({"style":"geojenks","k":5,"naturalSeed":123456789}),
    )
    .unwrap();
    let counts: Vec<_> = map["legend"]
        .as_array()
        .unwrap()
        .iter()
        .map(|row| row["count"].as_u64().unwrap())
        .collect();
    assert_eq!(counts, [13, 41, 69, 55, 6]);
}

#[test]
fn classic_single_maps() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../../../assets/demo/Ceara.geojson")).unwrap();
    let field = ["pop".to_string()];
    for style in ["geoquantile", "geoequal", "geojenks"] {
        for k in 2..=10 {
            let map = single(&ds, &field, &json!({"style":style,"k":k})).unwrap();
            assert_eq!(map["breaks"].as_array().unwrap().len(), k - 1);
        }
    }
    for options in [
        json!({"k":1}),
        json!({"k":11}),
        json!({"style":"box15","k":3}),
    ] {
        assert!(single(&ds, &field, &options).is_err());
    }
    let plain = single(&ds, &field, &json!({"style":"themeless"})).unwrap();
    assert_eq!(plain["legend"][0]["count"], ds.keys.len());
}

#[test]
fn fixed_time_classification() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../../../assets/demo/Ceara.geojson")).unwrap();
    let x = ["housing".to_string(), "pop".to_string()];
    for style in [
        "geoquantile",
        "geoequal",
        "geojenks",
        "stddev",
        "box15",
        "percentile",
    ] {
        let result = compare(&ds, &x, &json!({"style":style,"secondReference":"housing"})).unwrap();
        let right = &result["right"];
        assert_eq!(result["left"]["breaks"], right["breaks"]);
        let legend = right["legend"].as_array().unwrap();
        assert_eq!(
            legend
                .iter()
                .map(|v| v["count"].as_u64().unwrap())
                .sum::<u64>(),
            184
        );
        assert_eq!(legend.last().unwrap()["count"], 184, "{style}");
        assert!(legend.iter().all(|v| v.get("ranks").is_none()));
    }
    assert!(single(&ds, &x[..1], &json!({"reference":"absent"})).is_err());
    let mut saved = json!({"style":"custom:Test", "profile":{"title":"Test","breaks":[0.2,0.6],
        "colors":["#ffffd4","#fe9929","#993404"],"boundary":"mixed"}});
    let fixed = single(&ds, &x[..1], &saved).unwrap();
    assert_eq!(fixed["breaks"], saved["profile"]["breaks"]);
    assert_eq!(fixed["legend"][1]["label"], "[0.2, 0.6]");
    saved["profile"]["title"] = json!("Renamed");
    assert!(single(&ds, &x[..1], &saved).is_err());
}

#[test]
fn compare_box_maps_ceara() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../../../assets/demo/Ceara.geojson")).unwrap();
    let compare_pair = |x: &str, y: &str, a: u64, b: u64| {
        let data = compare(
            &ds,
            &[x.to_owned(), y.to_owned()],
            &json!({"style":"box15"}),
        )
        .unwrap();
        assert_eq!(data["left"]["legend"][5]["count"], a);
        assert_eq!(data["right"]["legend"][5]["count"], b);
        let mut slots: Vec<_> = data["cells"]
            .as_array()
            .unwrap()
            .iter()
            .flat_map(|row| {
                row.as_array().unwrap().iter().flat_map(|cell| {
                    cell.as_array()
                        .unwrap()
                        .iter()
                        .map(|slot| slot.as_u64().unwrap())
                })
            })
            .collect();
        slots.sort_unstable();
        assert_eq!(slots, (0..184).collect::<Vec<_>>());
        data
    };
    let pop = compare_pair("pop", "popdens", 10, 13);
    assert_eq!(pop["cells"][4][1].as_array().unwrap().len(), 6);
    let gdp = compare_pair("gdp", "gdpcap", 25, 18);
    assert_eq!(gdp["cells"][5][5].as_array().unwrap().len(), 17);
}

#[test]
fn compare_classifications_on_same_field() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../../../assets/demo/Ceara.geojson")).unwrap();
    let x = ["housing".to_string(), "housing".to_string()];
    let result = compare(
        &ds,
        &x,
        &json!({"style":"geoquantile","secondStyle":"geoequal"}),
    )
    .unwrap();
    assert_eq!(result["left"]["legend"][4]["count"], 36);
    assert_eq!(result["right"]["legend"][4]["count"], 7);
    assert_eq!(result["cells"][4][4].as_array().unwrap().len(), 7);
    let mixed = compare(&ds, &x, &json!({"style":"box15","secondStyle":"octiles"})).unwrap();
    let matrix = mixed["cells"].as_array().unwrap();
    assert_eq!(matrix.len(), 6);
    assert!(matrix.iter().all(|r| r.as_array().unwrap().len() == 8));
    for bad in [json!(""), json!(5), json!("missing"), json!(true)] {
        assert!(compare(&ds, &x, &json!({"secondStyle":bad})).is_err());
    }
}
