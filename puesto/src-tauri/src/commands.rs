use nucleo::{connection::Client, station::StationView};
use tauri::{AppHandle, State};

use crate::{startup, windows};

#[tauri::command]
pub fn station(client: State<Client>) -> StationView {
    client.view()
}

#[tauri::command]
pub async fn link(client: State<'_, Client>, address: String, code: String) -> Result<(), String> {
    client.link(&address, &code)?;
    startup::enable()
}

#[tauri::command]
pub async fn quit(app: AppHandle, client: State<'_, Client>, pin: String) -> Result<(), String> {
    client.check_pin(&pin)?;
    app.exit(0);
    Ok(())
}

#[tauri::command]
pub async fn unlink(client: State<'_, Client>, pin: String) -> Result<(), String> {
    client.check_pin(&pin)?;
    client.unlink();
    Ok(())
}

#[tauri::command]
pub async fn shrink_clock(app: AppHandle, small: bool) {
    windows::size_clock(&app, small);
}
