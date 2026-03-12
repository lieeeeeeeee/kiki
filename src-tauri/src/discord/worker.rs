use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};

use reqwest::blocking::Client;
use serde_json::Value;
use tauri::{AppHandle, Manager};

use crate::{
    discord::{auth, protocol, socket},
    models::StreamkitConfig,
    overlay_commands,
    state::DiscordRpcController,
    ui::events,
};

const RECONNECT_DELAY: Duration = Duration::from_secs(2);
const RECONNECT_POLL_INTERVAL: Duration = Duration::from_millis(100);

pub fn run(app: AppHandle, config: StreamkitConfig, stop_signal: Arc<AtomicBool>) {
    let controller = app.state::<DiscordRpcController>();
    let http_client = match Client::builder().user_agent("kiki").build() {
        Ok(client) => client,
        Err(err) => {
            controller.mark_error(
                &app,
                &stop_signal,
                format!("failed to initialize HTTP client: {err}"),
            );
            return;
        }
    };

    let mut connected_once = false;

    loop {
        if stop_signal.load(Ordering::Relaxed) {
            return;
        }

        if connected_once {
            controller.mark_connecting(&app, &stop_signal);
        }

        let mut socket = match establish_session(&app, &config, &http_client, &stop_signal) {
            Ok(socket) => {
                connected_once = true;
                socket
            }
            Err(err) => {
                if stop_signal.load(Ordering::Relaxed) {
                    return;
                }

                log::warn!("failed to establish discord rpc session: {err}");

                if !connected_once {
                    controller.mark_error(&app, &stop_signal, err);
                    return;
                }

                if !wait_for_reconnect(&stop_signal) {
                    return;
                }

                continue;
            }
        };

        if let Err(err) = read_message_loop(&app, &mut socket, &config.channel_id, &stop_signal) {
            if stop_signal.load(Ordering::Relaxed) {
                return;
            }

            log::warn!("discord rpc session ended: {err}");

            if !wait_for_reconnect(&stop_signal) {
                return;
            }

            continue;
        }

        return;
    }
}

fn establish_session(
    app: &AppHandle,
    config: &StreamkitConfig,
    http_client: &Client,
    stop_signal: &Arc<AtomicBool>,
) -> Result<socket::RpcSocket, String> {
    let mut socket = socket::connect_rpc_socket(stop_signal)?;
    socket::configure_socket(&mut socket)?;
    protocol::wait_for_ready(&mut socket, stop_signal)?;
    auth::authenticate_session(app, &mut socket, http_client, stop_signal)?;
    auth::subscribe_to_channel(&mut socket, &config.channel_id, stop_signal)?;
    app.state::<DiscordRpcController>()
        .mark_connected(app, stop_signal);

    Ok(socket)
}

fn read_message_loop(
    app: &AppHandle,
    socket: &mut socket::RpcSocket,
    channel_id: &str,
    stop_signal: &Arc<AtomicBool>,
) -> Result<(), String> {
    loop {
        if stop_signal.load(Ordering::Relaxed) {
            return Ok(());
        }

        let payload = protocol::read_json_message(socket, stop_signal)?;
        if payload.get("cmd").and_then(Value::as_str) != Some("DISPATCH") {
            continue;
        }

        match payload.get("evt").and_then(Value::as_str) {
            Some("MESSAGE_CREATE") => emit_message_from_payload(app, &payload, channel_id),
            Some("ERROR") => return Err(protocol::error_from_payload(&payload)),
            _ => {}
        }
    }
}

fn emit_message_from_payload(app: &AppHandle, payload: &Value, expected_channel_id: &str) {
    let Some(data) = payload.get("data") else {
        return;
    };

    if data.get("channel_id").and_then(Value::as_str) != Some(expected_channel_id) {
        return;
    }

    let Some(message) = data.get("message") else {
        return;
    };
    let Some(content) = message.get("content").and_then(Value::as_str) else {
        return;
    };
    let Some(message_id) = message.get("id").and_then(Value::as_str) else {
        return;
    };

    if let Some(payload) = overlay_commands::parse_message(
        message_id,
        content,
        message.get("timestamp").and_then(Value::as_str),
    ) {
        events::emit_overlay_message(app, payload);
    }
}

fn wait_for_reconnect(stop_signal: &Arc<AtomicBool>) -> bool {
    let deadline = Instant::now() + RECONNECT_DELAY;

    while Instant::now() < deadline {
        if stop_signal.load(Ordering::Relaxed) {
            return false;
        }

        let remaining = deadline.saturating_duration_since(Instant::now());
        std::thread::sleep(remaining.min(RECONNECT_POLL_INTERVAL));
    }

    !stop_signal.load(Ordering::Relaxed)
}
