//! Ephemeral optimizer state belongs to the current layer, never a .gda file.
//! A run token protects a newer fit from a late reply or dismissal of the old one.
use super::{json, Dataset, Fit, Value};
use std::sync::{Arc, Mutex};

struct Job {
    id: String,
    token: String,
    fit: Fit,
    stop: bool,
}

#[derive(Clone, Default)]
pub struct Jobs(Arc<Mutex<Vec<Job>>>);

impl Jobs {
    pub fn command(&self, ds: &Dataset, epoch: &str, spec: &Value) -> Result<Value, String> {
        let job = &spec["job"];
        let id = job["id"]
            .as_str()
            .filter(|s| !s.is_empty() && s.len() <= 60)
            .ok_or("Missing t-SNE window")?;
        if id.split_once('/').map(|x| x.0) != Some(epoch) {
            return Err("Expired t-SNE window".into());
        }
        let action = job["action"].as_str().ok_or("Missing t-SNE action")?;
        let mut jobs = self.0.lock().map_err(|_| "Unavailable t-SNE session")?;
        jobs.retain(|j| j.id.split_once('/').map(|x| x.0) == Some(epoch));
        let at = jobs.iter().position(|j| j.id == id);
        if matches!(action, "status" | "stop") {
            if let Some(i) = at {
                let j = &mut jobs[i];
                j.stop |= action == "stop";
                return Ok(
                    json!({"running":true,"stopping":j.stop,"iteration":j.fit.done,
                    "maxIterations":j.fit.opt.iterations}),
                );
            }
            return Ok(json!({"running":false}));
        }
        let token = job["token"]
            .as_str()
            .filter(|s| !s.is_empty() && s.len() <= 64)
            .ok_or("Missing t-SNE run")?;
        let mut j = if action == "start" {
            let x: Vec<String> =
                serde_json::from_value(spec["x"].clone()).map_err(|e| e.to_string())?;
            if let Some(i) = at {
                jobs.remove(i);
            }
            // Bound retained memory even after an abrupt renderer exit.
            if jobs.len() >= 3 {
                return Err("Finish another t-SNE run first.".into());
            }
            let fit = Fit::prepare(ds, &x, &spec["options"])?;
            Job {
                id: id.into(),
                token: token.into(),
                fit,
                stop: false,
            }
        } else {
            let i = at
                .filter(|&i| jobs[i].token == token)
                .ok_or("Expired t-SNE run")?;
            match action {
                "discard" => {
                    jobs.remove(i);
                    return Ok(Value::Null);
                }
                "advance" | "finish" => jobs.remove(i),
                _ => return Err("Unknown t-SNE action".into()),
            }
        };
        let fit = &mut j.fit;
        if j.stop || action == "finish" {
            fit.opt.stop_iteration = Some(fit.done);
        }
        let n = fit.points.len();
        let work = if fit.opt.theta == 0. {
            n
        } else {
            (3. * fit.opt.perplexity) as usize
        };
        let steps = (600_000 / (n * work.max(32))).clamp(1, 100);
        if let Some(cost) = fit.advance(steps)? {
            drop(jobs);
            return j.fit.finish(ds, cost);
        }
        let progress = json!({"iteration":fit.done, "maxIterations":fit.opt.iterations,
            "lastError":fit.trace.last(), "preview":(n <= 5000).then_some(&fit.points)});
        jobs.push(j);
        Ok(progress)
    }
}
