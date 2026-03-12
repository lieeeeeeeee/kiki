use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{SystemTime, UNIX_EPOCH},
};

use serde_json::{json, Value};
use tungstenite::Message;

use crate::discord::socket::RpcSocket;

pub fn wait_for_ready(socket: &mut RpcSocket, stop_signal: &Arc<AtomicBool>) -> Result<(), String> {
    loop {
        let payload = read_json_message(socket, stop_signal)?;

        if payload.get("cmd").and_then(Value::as_str) != Some("DISPATCH") {
            continue;
        }

        match payload.get("evt").and_then(Value::as_str) {
            Some("READY") => return Ok(()),
            Some("ERROR") => return Err(error_from_payload(&payload)),
            _ => {}
        }
    }
}

pub fn send_request(
    socket: &mut RpcSocket,
    command: &str,
    args: Value,
    evt: Option<&str>,
) -> Result<String, String> {
    let nonce = next_nonce();
    let payload = match evt {
        Some(evt) => json!({ "cmd": command, "args": args, "evt": evt, "nonce": nonce }),
        None => json!({ "cmd": command, "args": args, "nonce": nonce }),
    };

    socket
        .send(Message::Text(payload.to_string().into()))
        .map_err(|err| format!("failed to send websocket message: {err}"))?;

    Ok(nonce)
}

pub fn wait_for_nonce_response(
    socket: &mut RpcSocket,
    expected_nonce: &str,
    stop_signal: &Arc<AtomicBool>,
) -> Result<Value, String> {
    loop {
        let payload = read_json_message(socket, stop_signal)?;

        if payload.get("cmd").and_then(Value::as_str) == Some("DISPATCH") {
            if payload.get("evt").and_then(Value::as_str) == Some("ERROR") {
                return Err(error_from_payload(&payload));
            }

            continue;
        }

        if payload.get("nonce").and_then(Value::as_str) != Some(expected_nonce) {
            continue;
        }

        if payload.get("evt").and_then(Value::as_str) == Some("ERROR") {
            return Err(error_from_payload(&payload));
        }

        return Ok(payload.get("data").cloned().unwrap_or(Value::Null));
    }
}

pub fn read_json_message(
    socket: &mut RpcSocket,
    stop_signal: &Arc<AtomicBool>,
) -> Result<Value, String> {
    loop {
        if stop_signal.load(Ordering::Relaxed) {
            return Err("worker stopped".to_string());
        }

        match socket.read() {
            Ok(Message::Text(text)) => {
                return serde_json::from_str(&text)
                    .map_err(|err| format!("failed to parse websocket payload: {err}"));
            }
            Ok(Message::Ping(payload)) => {
                socket
                    .send(Message::Pong(payload))
                    .map_err(|err| format!("failed to respond to ping: {err}"))?;
            }
            Ok(Message::Close(frame)) => {
                return Err(format!("discord rpc closed the connection: {frame:?}"));
            }
            Ok(_) => {}
            Err(tungstenite::Error::Io(err))
                if matches!(
                    err.kind(),
                    std::io::ErrorKind::WouldBlock | std::io::ErrorKind::TimedOut
                ) => {}
            Err(err) => return Err(format!("failed to read websocket message: {err}")),
        }
    }
}

pub fn error_from_payload(payload: &Value) -> String {
    payload
        .get("data")
        .and_then(|data| data.get("message"))
        .and_then(Value::as_str)
        .map(str::to_string)
        .or_else(|| {
            payload
                .get("message")
                .and_then(Value::as_str)
                .map(str::to_string)
        })
        .unwrap_or_else(|| "discord rpc returned an unknown error".to_string())
}

fn next_nonce() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos()
        .to_string()
}
