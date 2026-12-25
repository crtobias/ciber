use std::env;

use nucleo::station::{Phase, StationView};
use tauri::{AppHandle, LogicalSize, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::{keyboard, startup};

const MARGIN: f64 = 16.0;
const WARNINGS: [u64; 2] = [300, 60];
const BACKGROUND: tauri::window::Color = tauri::window::Color(18, 17, 15, 255);

pub struct Screen {
    app: AppHandle,
    phase: Option<Phase>,
    warned: usize,
    windowed: bool,
}

impl Screen {
    pub fn new(app: AppHandle) -> Self {
        let windowed = cfg!(debug_assertions) && env::var_os("CIBER_VENTANA").is_some();
        Self { app, phase: None, warned: 0, windowed }
    }

    pub fn show(&mut self, view: &StationView) {
        if self.phase != Some(view.phase) {
            self.enter(view.phase);
            self.phase = Some(view.phase);
        }
        match view.phase {
            Phase::Locked if !self.windowed => self.hold_lock(),
            Phase::Running => self.warn(view.remaining_seconds),
            _ => {}
        }
    }

    fn enter(&mut self, phase: Phase) {
        keyboard::block(phase == Phase::Locked && !self.windowed);
        match phase {
            Phase::Setup => {
                if self.phase.is_some() {
                    startup::disable();
                }
                self.reveal("setup");
                self.lift_lock();
                self.hide("clock");
            }
            Phase::Locked => {
                self.cover_everything();
                self.hide("clock");
                self.hide("setup");
            }
            Phase::Running => {
                self.warned = 0;
                size_clock(&self.app, false);
                if let Some(clock) = self.window("clock") {
                    let _ = clock.show();
                }
                self.lift_lock();
                self.hide("setup");
            }
        }
    }

    fn warn(&mut self, remaining: Option<u64>) {
        let level = remaining.map_or(0, |left| WARNINGS.iter().filter(|limit| left <= **limit).count());
        if level > self.warned {
            size_clock(&self.app, false);
        }
        self.warned = level;
    }

    fn cover_everything(&self) {
        let Some(lock) = self.window("lock") else { return };
        if self.windowed {
            let _ = lock.set_size(LogicalSize::new(1120.0, 700.0));
            let _ = lock.show();
            return;
        }
        let primary = lock.primary_monitor().ok().flatten();
        if let Some(monitor) = &primary {
            let _ = lock.set_position(*monitor.position());
        }
        let _ = lock.show();
        let _ = lock.set_fullscreen(true);
        let _ = lock.set_focus();
        self.cover_other_monitors(&lock);
    }

    fn cover_other_monitors(&self, lock: &WebviewWindow) {
        let primary = lock.primary_monitor().ok().flatten().map(|monitor| *monitor.position());
        let monitors = lock.available_monitors().unwrap_or_default();
        for (index, monitor) in monitors.iter().filter(|monitor| Some(*monitor.position()) != primary).enumerate() {
            let label = format!("cover-{index}");
            if self.window(&label).is_some() {
                continue;
            }
            let cover = WebviewWindowBuilder::new(&self.app, &label, WebviewUrl::App("cover.html".into()))
                .decorations(false)
                .skip_taskbar(true)
                .always_on_top(true)
                .focused(false)
                .background_color(BACKGROUND)
                .build();
            if let Ok(cover) = cover {
                let _ = cover.set_position(*monitor.position());
                let _ = cover.set_size(*monitor.size());
            }
        }
    }

    fn hold_lock(&self) {
        let Some(lock) = self.window("lock") else { return };
        if lock.is_minimized().unwrap_or(false) {
            let _ = lock.unminimize();
        }
        if !lock.is_focused().unwrap_or(false) {
            let _ = lock.set_always_on_top(true);
            let _ = lock.show();
            let _ = lock.set_focus();
        }
        self.cover_other_monitors(&lock);
    }

    fn lift_lock(&self) {
        if let Some(lock) = self.window("lock") {
            let _ = lock.set_fullscreen(false);
            let _ = lock.hide();
        }
        for (label, cover) in self.app.webview_windows() {
            if label.starts_with("cover-") {
                let _ = cover.destroy();
            }
        }
    }

    fn reveal(&self, label: &str) {
        if let Some(window) = self.window(label) {
            let _ = window.show();
            let _ = window.set_focus();
        }
    }

    fn hide(&self, label: &str) {
        if let Some(window) = self.window(label) {
            let _ = window.hide();
        }
    }

    fn window(&self, label: &str) -> Option<WebviewWindow> {
        self.app.get_webview_window(label)
    }
}

pub fn size_clock(app: &AppHandle, small: bool) {
    let Some(clock) = app.get_webview_window("clock") else { return };
    let (width, height) = if small { (104.0, 40.0) } else { (232.0, 72.0) };
    let _ = clock.set_size(LogicalSize::new(width, height));
    if let Ok(Some(monitor)) = clock.primary_monitor() {
        let scale = monitor.scale_factor();
        let right = monitor.position().x + monitor.size().width as i32;
        let x = right - ((width + MARGIN) * scale) as i32;
        let y = monitor.position().y + (MARGIN * scale) as i32;
        let _ = clock.set_position(PhysicalPosition::new(x, y));
    }
}
