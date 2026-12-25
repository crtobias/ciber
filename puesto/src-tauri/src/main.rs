#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod keyboard;
mod startup;
mod windows;

use std::{
    env,
    path::PathBuf,
    thread,
    time::{Duration, Instant},
};

use nucleo::{config::ConfigFile, connection::Client};
use tauri::{App, DeviceEventFilter, Emitter, Manager, WindowEvent};

const TICK: Duration = Duration::from_millis(250);
const REPEAT: Duration = Duration::from_secs(2);

fn data_folder(app: &App) -> tauri::Result<PathBuf> {
    match env::var_os("CIBER_DATOS").filter(|_| cfg!(debug_assertions)) {
        Some(folder) => Ok(folder.into()),
        None => app.path().app_local_data_dir(),
    }
}

fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let client = Client::start(ConfigFile::new(data_folder(app)?));
    app.manage(client.clone());
    keyboard::install();
    let handle = app.handle().clone();
    thread::spawn(move || {
        let mut screen = windows::Screen::new(handle.clone());
        let mut last = None;
        let mut sent_at = Instant::now();
        loop {
            let view = client.view();
            screen.show(&view);
            if last.as_ref() != Some(&view) || sent_at.elapsed() >= REPEAT {
                let _ = handle.emit("station", &view);
                last = Some(view);
                sent_at = Instant::now();
            }
            thread::sleep(TICK);
        }
    });
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .device_event_filter(DeviceEventFilter::Always)
        .plugin(tauri_plugin_single_instance::init(|_, _, _| {}))
        .setup(setup)
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "setup" {
                    window.app_handle().exit(0);
                } else {
                    api.prevent_close();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::station,
            commands::link,
            commands::quit,
            commands::unlink,
            commands::shrink_clock
        ])
        .run(tauri::generate_context!())
        .expect("no se pudo abrir Ciber Puesto");
}
