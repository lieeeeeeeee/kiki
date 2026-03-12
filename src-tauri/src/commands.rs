use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, State};

use crate::{
    models::{
        AppSettings, ConnectedDisplay, ConnectionStatePayload, OverlayMessagePayload,
        StreamkitConfig,
    },
    state::DiscordRpcController,
    storage,
    ui::{events, shell},
};

#[tauri::command]
pub fn open_streamkit() -> Result<(), String> {
    shell::open_streamkit_url()
}

#[tauri::command]
pub fn load_streamkit_config(app: AppHandle) -> Result<Option<StreamkitConfig>, String> {
    storage::load_streamkit_config(&app)
}

#[tauri::command]
pub fn load_app_settings(app: AppHandle) -> Result<AppSettings, String> {
    storage::load_app_settings(&app)
}

#[tauri::command]
pub fn list_connected_displays(app: AppHandle) -> Result<Vec<ConnectedDisplay>, String> {
    shell::list_connected_displays(&app)
}

#[tauri::command]
pub fn highlight_overlay_display(app: AppHandle) -> Result<(), String> {
    events::emit_overlay_display_highlight(&app);
    Ok(())
}

#[tauri::command]
pub fn load_connection_state(
    controller: State<DiscordRpcController>,
) -> Result<ConnectionStatePayload, String> {
    Ok(controller.snapshot())
}

#[tauri::command]
pub fn save_streamkit_config(
    app: AppHandle,
    controller: State<DiscordRpcController>,
    config: StreamkitConfig,
) -> Result<(), String> {
    storage::save_streamkit_config(&app, &config)?;
    events::emit_streamkit_config_updated(&app, &config);
    controller.sync_saved_config(&app, true);
    Ok(())
}

#[tauri::command]
pub fn save_app_settings(app: AppHandle, settings: AppSettings) -> Result<(), String> {
    storage::save_app_settings(&app, &settings)?;
    shell::refresh_tray_icon(&app, settings.language)
        .map_err(|err| format!("failed to refresh tray icon: {err}"))?;
    shell::apply_overlay_window_settings(&app, &settings)?;
    events::emit_app_settings_updated(&app, &settings);
    Ok(())
}

#[tauri::command]
pub fn start_connection(
    app: AppHandle,
    controller: State<DiscordRpcController>,
) -> Result<(), String> {
    let config = match storage::load_streamkit_config(&app) {
        Ok(Some(config)) => config,
        Ok(None) => {
            controller.sync_saved_config(&app, false);
            return Ok(());
        }
        Err(err) => {
            controller.set_error_state(&app, err.clone());
            return Err(err);
        }
    };

    controller.start(app, config);
    Ok(())
}

#[tauri::command]
pub fn stop_connection(
    app: AppHandle,
    controller: State<DiscordRpcController>,
) -> Result<(), String> {
    let has_config = storage::load_streamkit_config(&app)
        .map(|config| config.is_some())
        .unwrap_or(false);
    controller.stop(&app, has_config);
    Ok(())
}

#[tauri::command]
pub fn open_settings_window(app: AppHandle) -> Result<(), String> {
    shell::show_settings_window(&app)
        .map_err(|err| format!("failed to open settings window: {err}"))
}

#[tauri::command]
pub fn show_connection_window(app: AppHandle) -> Result<(), String> {
    shell::show_connection_window(&app)
        .map_err(|err| format!("failed to show connection window: {err}"))
}

#[tauri::command]
pub fn preview_overlay_comment(app: AppHandle) -> Result<(), String> {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|err| format!("failed to build preview timestamp: {err}"))?
        .as_millis();

    events::emit_overlay_message(
        &app,
        OverlayMessagePayload::flow_text(
            format!("preview-{timestamp}"),
            "\u{308f}\u{3053}\u{3064}",
            None,
        ),
    );

    Ok(())
}

#[tauri::command]
pub fn hide_connection_window(app: AppHandle) -> Result<(), String> {
    shell::hide_connection_window(&app)
        .map_err(|err| format!("failed to hide connection window: {err}"))
}
