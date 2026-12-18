//! Dedicated acceptance binary. Only standard input controls the window count.
use super::{App, Kind};
use std::sync::Arc;
use winit::event_loop::ActiveEventLoop;

impl App {
    pub fn probe_windows(&mut self, el: &ActiveEventLoop, command: &str) {
        assert!(self.bench);
        if command == "CHECK" {
            if self.test_windows()
                && self
                    .views
                    .iter()
                    .all(|v| v.window.is_minimized() != Some(true))
            {
                println!("VISIBLE {}", self.views.len());
            } else {
                println!("WAIT");
            }
            return;
        }
        let n = command.parse::<usize>().unwrap();
        assert!((1..=24).contains(&n));
        let retired: Vec<_> = self
            .views
            .iter()
            .skip(n)
            .map(|v| Arc::downgrade(&v.window))
            .collect();
        self.views.truncate(n);
        self.gpu.wait();
        assert!(
            retired.iter().all(|w| w.upgrade().is_none()),
            "retained window or surface"
        );
        while self.views.len() < n {
            self.open(
                el,
                [Kind::Scatter, Kind::Histogram, Kind::Map][self.views.len() % 3],
            );
        }
        assert_eq!(self.render(), n);
        self.gpu.wait();
        self.gpu.check_live_resources(n);
        println!("VIEWS {n}");
    }
}
