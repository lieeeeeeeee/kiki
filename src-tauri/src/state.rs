use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};

use tauri::AppHandle;

use crate::{
    discord,
    models::{ConnectionStatePayload, StreamkitConfig},
    ui::events,
};

pub struct DiscordRpcController {
    inner: Mutex<ControllerState>,
}

struct ControllerState {
    stop_signal: Option<Arc<AtomicBool>>,
    snapshot: ConnectionStatePayload,
}

impl Default for DiscordRpcController {
    fn default() -> Self {
        Self {
            inner: Mutex::new(ControllerState {
                stop_signal: None,
                snapshot: ConnectionStatePayload::missing_config(),
            }),
        }
    }
}

impl DiscordRpcController {
    pub fn initialize(&self, app: &AppHandle, has_config: bool) {
        self.set_snapshot(app, idle_state(has_config));
    }

    pub fn snapshot(&self) -> ConnectionStatePayload {
        self.inner
            .lock()
            .expect("discord rpc mutex poisoned")
            .snapshot
            .clone()
    }

    pub fn sync_saved_config(&self, app: &AppHandle, has_config: bool) {
        let mut guard = self.inner.lock().expect("discord rpc mutex poisoned");
        if guard.stop_signal.is_some() {
            return;
        }

        guard.snapshot = idle_state(has_config);
        let snapshot = guard.snapshot.clone();
        drop(guard);
        events::emit_connection_state(app, &snapshot);
    }

    pub fn set_error_state(&self, app: &AppHandle, error: impl Into<String>) {
        self.set_snapshot(app, ConnectionStatePayload::error(error));
    }

    pub fn start(&self, app: AppHandle, config: StreamkitConfig) {
        let stop_signal = Arc::new(AtomicBool::new(false));
        let mut guard = self.inner.lock().expect("discord rpc mutex poisoned");
        if guard.stop_signal.is_some() {
            return;
        }

        guard.stop_signal = Some(stop_signal.clone());
        guard.snapshot = ConnectionStatePayload::connecting();
        let snapshot = guard.snapshot.clone();
        drop(guard);

        events::emit_connection_state(&app, &snapshot);
        std::thread::spawn(move || discord::worker::run(app, config, stop_signal));
    }

    pub fn stop(&self, app: &AppHandle, has_config: bool) {
        let (stop_signal, snapshot) = {
            let mut guard = self.inner.lock().expect("discord rpc mutex poisoned");
            let stop_signal = guard.stop_signal.take();
            guard.snapshot = if has_config {
                ConnectionStatePayload::stopped_by_user()
            } else {
                ConnectionStatePayload::missing_config()
            };
            (stop_signal, guard.snapshot.clone())
        };

        if let Some(stop_signal) = stop_signal {
            stop_signal.store(true, Ordering::Relaxed);
        }

        events::emit_connection_state(app, &snapshot);
    }

    pub fn mark_connected(&self, app: &AppHandle, stop_signal: &Arc<AtomicBool>) {
        self.update_runtime_state(app, stop_signal, ConnectionStatePayload::connected(), false);
    }

    pub fn mark_connecting(&self, app: &AppHandle, stop_signal: &Arc<AtomicBool>) {
        self.update_runtime_state(
            app,
            stop_signal,
            ConnectionStatePayload::connecting(),
            false,
        );
    }

    pub fn mark_error(
        &self,
        app: &AppHandle,
        stop_signal: &Arc<AtomicBool>,
        error: impl Into<String>,
    ) {
        self.update_runtime_state(app, stop_signal, ConnectionStatePayload::error(error), true);
    }

    fn set_snapshot(&self, app: &AppHandle, snapshot: ConnectionStatePayload) {
        let mut guard = self.inner.lock().expect("discord rpc mutex poisoned");
        guard.snapshot = snapshot.clone();
        drop(guard);
        events::emit_connection_state(app, &snapshot);
    }

    fn update_runtime_state(
        &self,
        app: &AppHandle,
        stop_signal: &Arc<AtomicBool>,
        snapshot: ConnectionStatePayload,
        clear_worker: bool,
    ) {
        let mut guard = self.inner.lock().expect("discord rpc mutex poisoned");
        let Some(current) = guard.stop_signal.as_ref() else {
            return;
        };

        if !Arc::ptr_eq(current, stop_signal) {
            return;
        }

        if clear_worker {
            guard.stop_signal = None;
        }

        guard.snapshot = snapshot.clone();
        drop(guard);
        events::emit_connection_state(app, &snapshot);
    }
}

fn idle_state(has_config: bool) -> ConnectionStatePayload {
    if has_config {
        ConnectionStatePayload::stopped()
    } else {
        ConnectionStatePayload::missing_config()
    }
}
