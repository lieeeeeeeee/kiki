use std::{
    net::TcpStream,
    sync::{atomic::AtomicBool, Arc},
    time::Duration,
};

use tungstenite::{client::IntoClientRequest, connect, stream::MaybeTlsStream, WebSocket};

use crate::discord::constants::{STREAMKIT_RPC_CLIENT_ID, STREAMKIT_RPC_ORIGIN};

pub type RpcSocket = WebSocket<MaybeTlsStream<TcpStream>>;

pub fn connect_rpc_socket(stop_signal: &Arc<AtomicBool>) -> Result<RpcSocket, String> {
    let mut last_error = None;

    for offset in 0..10 {
        if stop_signal.load(std::sync::atomic::Ordering::Relaxed) {
            return Err("worker stopped".to_string());
        }

        let port = 6463 + offset;
        let endpoint = format!("ws://127.0.0.1:{port}/?v=1&client_id={STREAMKIT_RPC_CLIENT_ID}");
        let mut request = endpoint
            .into_client_request()
            .map_err(|err| format!("failed to build websocket request: {err}"))?;

        request.headers_mut().insert(
            "Origin",
            STREAMKIT_RPC_ORIGIN
                .parse()
                .map_err(|err| format!("failed to set websocket origin: {err}"))?,
        );

        match connect(request) {
            Ok((socket, _)) => return Ok(socket),
            Err(err) => last_error = Some(format!("port {port}: {err}")),
        }
    }

    Err(last_error.unwrap_or_else(|| "failed to connect to discord rpc".to_string()))
}

pub fn configure_socket(socket: &mut RpcSocket) -> Result<(), String> {
    if let MaybeTlsStream::Plain(stream) = socket.get_mut() {
        stream
            .set_read_timeout(Some(Duration::from_millis(500)))
            .map_err(|err| format!("failed to set read timeout: {err}"))?;
        stream
            .set_write_timeout(Some(Duration::from_secs(5)))
            .map_err(|err| format!("failed to set write timeout: {err}"))?;
    }

    Ok(())
}
