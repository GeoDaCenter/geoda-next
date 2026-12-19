use super::{field, Dataset, Theme};
use serde_json::{json, Value};

fn classify(ds: &Dataset, field: &str, style: &str) -> Result<Theme, String> {
    let (k, method) = match style {
        s @ ("box15" | "box30" | "stddev" | "percentile") => (6, s),
        "quartiles" => (4, "geoquantile"),
        "sextiles" => (6, "geoquantile"),
        "octiles" => (8, "geoquantile"),
        s @ ("geoquantile" | "geoequal" | "geojenks") => (5, s),
        _ => return Err("Choose a classification for the two maps".into()),
    };
    Theme::new(ds, field, field, field, method, k)
}

pub(super) fn single(ds: &Dataset, fields: &[String], options: &Value) -> Result<Value, String> {
    let [name] = fields else {
        return Err("Choose a map variable".into());
    };
    let theme = classify(ds, name, options["style"].as_str().unwrap_or("geoquantile"))?;
    Ok(json!({"legend":theme.metadata()["legend"], "classes":theme.assignments(),
        "values":field(ds,name)?}))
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
    let a = classify(ds, x, left_style)?;
    let b = classify(ds, y, right_style)?;
    let left = a.metadata();
    let right = b.metadata();
    let rows = left["legend"].as_array().unwrap().len();
    let cols = right["legend"].as_array().unwrap().len();
    let mut cells = vec![vec![Vec::new(); cols]; rows];
    for (i, (&r, &c)) in a.assignments().iter().zip(b.assignments()).enumerate() {
        cells[r as usize][c as usize].push(i);
    }
    Ok(json!({"cells":cells,
        "left":{"legend":left["legend"],"classes":a.assignments(),"values":field(ds,x)?},
        "right":{"legend":right["legend"],"classes":b.assignments(),"values":field(ds,y)?}}))
}

#[test]
fn compare_box_maps_ceara() {
    let ds =
        Dataset::from_geojson(include_bytes!("../../../../assets/demo/Ceara.geojson")).unwrap();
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
        Dataset::from_geojson(include_bytes!("../../../../assets/demo/Ceara.geojson")).unwrap();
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
