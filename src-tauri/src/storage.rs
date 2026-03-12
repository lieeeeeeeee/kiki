use std::{fs, path::PathBuf};

use tauri::{AppHandle, Manager};

use crate::models::{AppSettings, StreamkitConfig};

const APP_SETTINGS_FILE: &str = "app-settings.json";
const STREAMKIT_CONFIG_FILE: &str = "streamkit-config.json";
const STREAMKIT_ACCESS_TOKEN_FILE: &str = "discord-access-token.txt";

fn config_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|err| format!("failed to resolve config dir: {err}"))?;

    fs::create_dir_all(&config_dir).map_err(|err| format!("failed to create config dir: {err}"))?;
    Ok(config_dir)
}

fn streamkit_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join(STREAMKIT_CONFIG_FILE))
}

fn app_settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join(APP_SETTINGS_FILE))
}

fn access_token_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join(STREAMKIT_ACCESS_TOKEN_FILE))
}

pub fn load_app_settings(app: &AppHandle) -> Result<AppSettings, String> {
    let path = app_settings_path(app)?;

    if !path.exists() {
        return Ok(AppSettings::default());
    }

    let raw =
        fs::read_to_string(path).map_err(|err| format!("failed to read app settings: {err}"))?;
    serde_json::from_str(&raw).map_err(|err| format!("failed to parse app settings: {err}"))
}

pub fn save_app_settings(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    let path = app_settings_path(app)?;
    let raw = serde_json::to_string_pretty(settings)
        .map_err(|err| format!("failed to serialize app settings: {err}"))?;

    fs::write(path, raw).map_err(|err| format!("failed to write app settings: {err}"))
}

pub fn load_streamkit_config(app: &AppHandle) -> Result<Option<StreamkitConfig>, String> {
    let path = streamkit_config_path(app)?;

    if !path.exists() {
        return Ok(None);
    }

    let raw = fs::read_to_string(path).map_err(|err| format!("failed to read config: {err}"))?;
    let config =
        serde_json::from_str(&raw).map_err(|err| format!("failed to parse config: {err}"))?;
    Ok(Some(config))
}

pub fn save_streamkit_config(app: &AppHandle, config: &StreamkitConfig) -> Result<(), String> {
    let path = streamkit_config_path(app)?;
    let raw = serde_json::to_string_pretty(config)
        .map_err(|err| format!("failed to serialize config: {err}"))?;

    fs::write(path, raw).map_err(|err| format!("failed to write config: {err}"))
}

pub fn read_access_token(app: &AppHandle) -> Result<Option<String>, String> {
    let path = access_token_path(app)?;

    if !path.exists() {
        return Ok(None);
    }

    let token =
        fs::read_to_string(path).map_err(|err| format!("failed to read access token: {err}"))?;
    let token = token.trim().to_string();

    if token.is_empty() {
        return Ok(None);
    }

    Ok(Some(token))
}

pub fn write_access_token(app: &AppHandle, token: Option<&str>) -> Result<(), String> {
    let path = access_token_path(app)?;

    match token {
        Some(token) if !token.trim().is_empty() => {
            fs::write(path, token).map_err(|err| format!("failed to write access token: {err}"))?
        }
        _ if path.exists() => {
            fs::remove_file(path).map_err(|err| format!("failed to remove access token: {err}"))?
        }
        _ => {}
    }

    Ok(())
}
