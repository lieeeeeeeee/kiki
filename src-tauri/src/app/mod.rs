use tauri::{Manager, WindowEvent};

#[cfg(target_os = "macos")]
use tauri::ActivationPolicy;

use crate::{commands, state::DiscordRpcController, storage, ui::shell};

pub fn run() {
    tauri::Builder::default()
        .manage(DiscordRpcController::default())
        .invoke_handler(tauri::generate_handler![
            commands::hide_connection_window,
            commands::highlight_overlay_display,
            commands::list_connected_displays,
            commands::load_app_settings,
            commands::load_connection_state,
            commands::load_streamkit_config,
            commands::open_settings_window,
            commands::open_streamkit,
            commands::preview_overlay_comment,
            commands::save_app_settings,
            commands::save_streamkit_config,
            commands::show_connection_window,
            commands::start_connection,
            commands::stop_connection
        ])
        .on_window_event(|window, event| {
            if matches!(window.label(), "connection" | "settings") {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(ActivationPolicy::Accessory);

            let app_settings = storage::load_app_settings(app.handle()).unwrap_or_default();
            let streamkit_config = storage::load_streamkit_config(app.handle());
            let controller = app.state::<DiscordRpcController>();

            match streamkit_config {
                Ok(config) => controller.initialize(app.handle(), config.is_some()),
                Err(err) => controller.set_error_state(app.handle(), err),
            }

            shell::configure_overlay_window(app, &app_settings)?;
            shell::setup_tray_icon(app, app_settings.language)?;
            shell::setup_logging(app)?;
            shell::show_connection_window(app.handle())?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
