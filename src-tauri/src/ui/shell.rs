use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    webview::PageLoadEvent,
    App, AppHandle, Manager, PhysicalPosition, PhysicalSize, Runtime, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

use crate::models::{AppLanguage, AppSettings, ConnectedDisplay};

const CONNECTION_WINDOW_LABEL: &str = "connection";
const SETTINGS_WINDOW_LABEL: &str = "settings";
const OVERLAY_WINDOW_LABEL: &str = "overlay";
const STREAMKIT_URL: &str = "https://streamkit.discord.com/overlay";
const TRAY_ID: &str = "main";
const CONNECTION_MENU_ID: &str = "connection";
const SETTINGS_MENU_ID: &str = "settings";
const QUIT_MENU_ID: &str = "quit";
const CONNECTION_WINDOW_MARGIN: i32 = 18;
const CONNECTION_WINDOW_WIDTH: f64 = 336.0;
const CONNECTION_WINDOW_HEIGHT: f64 = 208.0;

pub fn configure_overlay_window(app: &mut App, settings: &AppSettings) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) {
        window.set_ignore_cursor_events(true)?;
        apply_overlay_window_settings_to_window(&window, settings.display_id.as_deref())?;
    }

    Ok(())
}

pub fn apply_overlay_window_settings(
    app: &AppHandle,
    settings: &AppSettings,
) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) {
        apply_overlay_window_settings_to_window(&window, settings.display_id.as_deref())
            .map_err(|err| format!("failed to update overlay display: {err}"))?;
    }

    Ok(())
}

pub fn list_connected_displays(app: &AppHandle) -> Result<Vec<ConnectedDisplay>, String> {
    let monitors = app
        .available_monitors()
        .map_err(|err| format!("failed to list monitors: {err}"))?;

    Ok(monitors
        .into_iter()
        .enumerate()
        .map(|(index, monitor)| {
            let label = format!("Display {}", index + 1);
            ConnectedDisplay {
                id: build_monitor_id(
                    monitor.name().map(String::as_str),
                    monitor.position(),
                    monitor.size(),
                ),
                name: label.clone(),
                label,
            }
        })
        .collect())
}

pub fn setup_tray_icon(app: &mut App, language: AppLanguage) -> tauri::Result<()> {
    let tray_menu = build_tray_menu(app.handle(), language)?;
    let mut tray = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&tray_menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| {
            if event.id() == CONNECTION_MENU_ID {
                let _ = show_connection_window(app);
            }

            if event.id() == SETTINGS_MENU_ID {
                let _ = show_settings_window(app);
            }

            if event.id() == QUIT_MENU_ID {
                app.exit(0);
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray = tray.icon(icon);
    }

    let _ = tray.build(app)?;
    Ok(())
}

pub fn refresh_tray_icon(app: &AppHandle, language: AppLanguage) -> tauri::Result<()> {
    let tray_menu = build_tray_menu(app, language)?;

    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_menu(Some(tray_menu))?;
    }

    Ok(())
}

pub fn setup_logging(app: &mut App) -> tauri::Result<()> {
    if cfg!(debug_assertions) {
        app.handle().plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )?;
    }

    Ok(())
}

pub fn show_connection_window(app: &AppHandle) -> tauri::Result<()> {
    let window = ensure_connection_window(app)?;
    position_connection_window(&window)?;
    window.show()?;
    window.unminimize()?;
    window.set_focus()?;

    Ok(())
}

pub fn hide_connection_window(app: &AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window(CONNECTION_WINDOW_LABEL) {
        window.hide()?;
    }

    Ok(())
}

pub fn show_settings_window(app: &AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window(SETTINGS_WINDOW_LABEL) {
        window.show()?;
        window.unminimize()?;
        window.set_focus()?;
    }

    Ok(())
}

pub fn open_streamkit_url() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(STREAMKIT_URL)
            .spawn()
            .map_err(|err| format!("failed to open browser: {err}"))?;
        return Ok(());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", STREAMKIT_URL])
            .spawn()
            .map_err(|err| format!("failed to open browser: {err}"))?;
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(STREAMKIT_URL)
            .spawn()
            .map_err(|err| format!("failed to open browser: {err}"))?;
        return Ok(());
    }

    #[allow(unreachable_code)]
    Err("unsupported platform".to_string())
}

fn build_tray_menu<R: Runtime, M: Manager<R>>(
    manager: &M,
    language: AppLanguage,
) -> tauri::Result<Menu<R>> {
    let labels = tray_labels(language);
    let connection_item = MenuItem::with_id(
        manager,
        CONNECTION_MENU_ID,
        labels.connection,
        true,
        None::<&str>,
    )?;
    let settings_item = MenuItem::with_id(
        manager,
        SETTINGS_MENU_ID,
        labels.settings,
        true,
        None::<&str>,
    )?;
    let separator = PredefinedMenuItem::separator(manager)?;
    let quit_item = MenuItem::with_id(manager, QUIT_MENU_ID, labels.quit, true, None::<&str>)?;
    Menu::with_items(
        manager,
        &[&connection_item, &settings_item, &separator, &quit_item],
    )
}

fn tray_labels(language: AppLanguage) -> TrayLabels {
    match language {
        AppLanguage::En => TrayLabels {
            connection: "Connection...",
            settings: "Settings...",
            quit: "Quit",
        },
        AppLanguage::Ja => TrayLabels {
            connection: "接続...",
            settings: "設定...",
            quit: "終了",
        },
    }
}

struct TrayLabels {
    connection: &'static str,
    settings: &'static str,
    quit: &'static str,
}

fn apply_overlay_window_settings_to_window(
    window: &WebviewWindow,
    selected_display_id: Option<&str>,
) -> tauri::Result<()> {
    let available_monitors = window.available_monitors()?;
    let target_monitor = selected_display_id
        .and_then(|display_id| {
            available_monitors
                .iter()
                .find(|monitor| {
                    build_monitor_id(
                        monitor.name().map(String::as_str),
                        monitor.position(),
                        monitor.size(),
                    ) == display_id
                })
                .cloned()
        })
        .or(window.current_monitor()?)
        .or(window.primary_monitor()?)
        .or_else(|| available_monitors.first().cloned());

    let Some(monitor) = target_monitor else {
        return Ok(());
    };

    let position = PhysicalPosition::new(monitor.position().x, monitor.position().y);
    let size = PhysicalSize::new(monitor.size().width, monitor.size().height);

    let _ = window.set_fullscreen(false);
    let _ = window.unmaximize();
    window.set_position(position)?;
    window.set_size(size)?;

    Ok(())
}

fn build_monitor_id(
    name: Option<&str>,
    position: &PhysicalPosition<i32>,
    size: &PhysicalSize<u32>,
) -> String {
    let name = name.unwrap_or("display");
    format!(
        "{name}|{}|{}|{}|{}",
        position.x, position.y, size.width, size.height
    )
}

fn position_connection_window(window: &tauri::WebviewWindow) -> tauri::Result<()> {
    let monitor = window.current_monitor()?.or(window.primary_monitor()?);
    let Some(monitor) = monitor else {
        return Ok(());
    };

    let work_area = monitor.work_area();
    let size = window.outer_size()?;
    let x = work_area.position.x + work_area.size.width as i32
        - size.width as i32
        - CONNECTION_WINDOW_MARGIN;
    let y = work_area.position.y + work_area.size.height as i32
        - size.height as i32
        - CONNECTION_WINDOW_MARGIN;

    window.set_position(PhysicalPosition::new(x, y))
}

fn ensure_connection_window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(window) = app.get_webview_window(CONNECTION_WINDOW_LABEL) {
        return Ok(window);
    }

    WebviewWindowBuilder::new(
        app,
        CONNECTION_WINDOW_LABEL,
        WebviewUrl::App("connection.html".into()),
    )
    .on_page_load(|window, payload| {
        if payload.event() == PageLoadEvent::Finished {
            let _ = position_connection_window(&window);
        }
    })
    .title("kiki - Connection")
    .inner_size(CONNECTION_WINDOW_WIDTH, CONNECTION_WINDOW_HEIGHT)
    .visible(false)
    .resizable(false)
    .fullscreen(false)
    .decorations(true)
    .skip_taskbar(false)
    .build()
}
