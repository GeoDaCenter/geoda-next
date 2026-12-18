//! Fit the Chicago Community Areas income model on a local CSV.
use geoda_plot_core::{csv, ols};
use std::{env, fs};

fn main() -> Result<(), String> {
    let path = env::args_os()
        .nth(1)
        .ok_or("Expected the path to Chicago.csv")?;
    let input = fs::read(path).map_err(|e| e.to_string())?;
    let ds = csv::read(&input, &Default::default())?;
    let result = ols::fit(&ds, "medinc", &["unemprt".into(), "lt_high".into()])?;
    println!("{result}");
    Ok(())
}
