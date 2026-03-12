use std::sync::{atomic::AtomicBool, Arc};

use reqwest::blocking::Client;
use serde_json::{json, Value};
use tauri::AppHandle;

use crate::{
    discord::{constants::STREAMKIT_TOKEN_URL, protocol, socket::RpcSocket},
    storage,
};

pub fn authenticate_session(
    app: &AppHandle,
    socket: &mut RpcSocket,
    http_client: &Client,
    stop_signal: &Arc<AtomicBool>,
) -> Result<(), String> {
    if let Some(token) = storage::read_access_token(app)? {
        if authenticate_with_token(socket, &token, stop_signal).is_ok() {
            return Ok(());
        }

        storage::write_access_token(app, None)?;
    }

    let code = authorize(socket, stop_signal)?;
    let access_token = exchange_token(http_client, &code)?;
    storage::write_access_token(app, Some(&access_token))?;

    authenticate_with_token(socket, &access_token, stop_signal)
}

pub fn subscribe_to_channel(
    socket: &mut RpcSocket,
    channel_id: &str,
    stop_signal: &Arc<AtomicBool>,
) -> Result<(), String> {
    let nonce = protocol::send_request(
        socket,
        "SUBSCRIBE",
        json!({ "channel_id": channel_id }),
        Some("MESSAGE_CREATE"),
    )?;

    protocol::wait_for_nonce_response(socket, &nonce, stop_signal).map(|_| ())
}

fn authorize(socket: &mut RpcSocket, stop_signal: &Arc<AtomicBool>) -> Result<String, String> {
    let nonce = protocol::send_request(
        socket,
        "AUTHORIZE",
        json!({
            "client_id": crate::discord::constants::STREAMKIT_RPC_CLIENT_ID,
            "scopes": ["rpc", "messages.read"],
            "prompt": "none"
        }),
        None,
    )?;

    let data = protocol::wait_for_nonce_response(socket, &nonce, stop_signal)?;
    data.get("code")
        .and_then(Value::as_str)
        .map(str::to_string)
        .ok_or_else(|| "authorize response did not include code".to_string())
}

fn exchange_token(http_client: &Client, code: &str) -> Result<String, String> {
    let response = http_client
        .post(STREAMKIT_TOKEN_URL)
        .json(&json!({ "code": code }))
        .send()
        .map_err(|err| format!("failed to exchange token: {err}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "token exchange failed with status {}",
            response.status()
        ));
    }

    let payload = response
        .json::<Value>()
        .map_err(|err| format!("failed to parse token response: {err}"))?;

    payload
        .get("access_token")
        .and_then(Value::as_str)
        .map(str::to_string)
        .ok_or_else(|| "token response did not include access_token".to_string())
}

fn authenticate_with_token(
    socket: &mut RpcSocket,
    access_token: &str,
    stop_signal: &Arc<AtomicBool>,
) -> Result<(), String> {
    let nonce = protocol::send_request(
        socket,
        "AUTHENTICATE",
        json!({ "access_token": access_token }),
        None,
    )?;

    protocol::wait_for_nonce_response(socket, &nonce, stop_signal).map(|_| ())
}
