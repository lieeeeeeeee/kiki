mod app;
mod commands;
mod discord;
mod models;
mod overlay_commands;
mod state;
mod storage;
mod ui;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    app::run();
}
