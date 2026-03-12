use tauri::{AppHandle, Emitter};

use crate::models::{AppSettings, ConnectionStatePayload, OverlayMessagePayload, StreamkitConfig};

pub const CONNECTION_STATE_EVENT: &str = "connection-state";
pub const DISCORD_MESSAGE_EVENT: &str = "discord-message";
pub const APP_SETTINGS_UPDATED_EVENT: &str = "app-settings-updated";
pub const OVERLAY_DISPLAY_HIGHLIGHT_EVENT: &str = "overlay-display-highlight";
pub const STREAMKIT_CONFIG_UPDATED_EVENT: &str = "streamkit-config-updated";

pub fn emit_connection_state(app: &AppHandle, payload: &ConnectionStatePayload) {
    let _ = app.emit(CONNECTION_STATE_EVENT, payload);
}

pub fn emit_overlay_message(app: &AppHandle, payload: OverlayMessagePayload) {
    let _ = app.emit_to("overlay", DISCORD_MESSAGE_EVENT, payload);
}

pub fn emit_app_settings_updated(app: &AppHandle, settings: &AppSettings) {
    let _ = app.emit(APP_SETTINGS_UPDATED_EVENT, settings);
}

pub fn emit_overlay_display_highlight(app: &AppHandle) {
    let _ = app.emit_to("overlay", OVERLAY_DISPLAY_HIGHLIGHT_EVENT, ());
}

pub fn emit_streamkit_config_updated(app: &AppHandle, config: &StreamkitConfig) {
    let _ = app.emit(STREAMKIT_CONFIG_UPDATED_EVENT, config);
}
