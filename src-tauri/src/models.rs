use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamkitConfig {
    pub url: String,
    pub guild_id: String,
    pub channel_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default)]
    pub language: AppLanguage,
    #[serde(default = "default_speed_multiplier")]
    pub speed_multiplier: f64,
    #[serde(default = "default_font_size")]
    pub font_size: u16,
    #[serde(default = "default_border_size")]
    pub border_size: u16,
    #[serde(default = "default_fixed_comment_duration_seconds")]
    pub fixed_comment_duration_seconds: u16,
    #[serde(default = "default_fixed_comment_font_size_px")]
    pub fixed_comment_font_size_px: u16,
    #[serde(default = "default_flow_image_height_px")]
    pub flow_image_height_px: u16,
    #[serde(default)]
    pub display_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectedDisplay {
    pub id: String,
    pub name: String,
    pub label: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum AppLanguage {
    #[default]
    En,
    Ja,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            language: AppLanguage::default(),
            speed_multiplier: default_speed_multiplier(),
            font_size: default_font_size(),
            border_size: default_border_size(),
            fixed_comment_duration_seconds: default_fixed_comment_duration_seconds(),
            fixed_comment_font_size_px: default_fixed_comment_font_size_px(),
            flow_image_height_px: default_flow_image_height_px(),
            display_id: None,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ConnectionPhase {
    MissingConfig,
    Stopped,
    Connecting,
    Connected,
    Error,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionStatePayload {
    pub phase: ConnectionPhase,
    pub message_key: String,
    pub message_vars: BTreeMap<String, String>,
    pub can_start: bool,
    pub can_stop: bool,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum OverlayMessageKind {
    FlowText,
    FixedText,
    FlowImage,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OverlayMessagePayload {
    pub message_id: String,
    pub kind: OverlayMessageKind,
    pub content: Option<String>,
    pub color: Option<String>,
    pub image_url: Option<String>,
    pub timestamp: Option<String>,
}

impl OverlayMessagePayload {
    pub fn flow_text(
        message_id: impl Into<String>,
        content: impl Into<String>,
        timestamp: Option<String>,
    ) -> Self {
        Self {
            message_id: message_id.into(),
            kind: OverlayMessageKind::FlowText,
            content: Some(content.into()),
            color: None,
            image_url: None,
            timestamp,
        }
    }

    pub fn fixed_text(
        message_id: impl Into<String>,
        content: impl Into<String>,
        color: impl Into<String>,
        timestamp: Option<String>,
    ) -> Self {
        Self {
            message_id: message_id.into(),
            kind: OverlayMessageKind::FixedText,
            content: Some(content.into()),
            color: Some(color.into()),
            image_url: None,
            timestamp,
        }
    }

    pub fn flow_image(
        message_id: impl Into<String>,
        image_url: impl Into<String>,
        timestamp: Option<String>,
    ) -> Self {
        Self {
            message_id: message_id.into(),
            kind: OverlayMessageKind::FlowImage,
            content: None,
            color: None,
            image_url: Some(image_url.into()),
            timestamp,
        }
    }
}

impl ConnectionStatePayload {
    pub fn missing_config() -> Self {
        Self::new(ConnectionPhase::MissingConfig, "status.missingConfig")
    }

    pub fn stopped() -> Self {
        Self::new(ConnectionPhase::Stopped, "status.stopped")
    }

    pub fn stopped_by_user() -> Self {
        Self::new(ConnectionPhase::Stopped, "status.stoppedByUser")
    }

    pub fn connecting() -> Self {
        Self::new(ConnectionPhase::Connecting, "status.connecting")
    }

    pub fn connected() -> Self {
        Self::new(ConnectionPhase::Connected, "status.connected")
    }

    pub fn error(error: impl Into<String>) -> Self {
        Self {
            phase: ConnectionPhase::Error,
            message_key: "status.error".to_string(),
            message_vars: BTreeMap::from([("error".to_string(), error.into())]),
            can_start: true,
            can_stop: false,
        }
    }

    fn new(phase: ConnectionPhase, message_key: &str) -> Self {
        let (can_start, can_stop) = match phase {
            ConnectionPhase::MissingConfig => (false, false),
            ConnectionPhase::Stopped => (true, false),
            ConnectionPhase::Connecting | ConnectionPhase::Connected => (false, true),
            ConnectionPhase::Error => (true, false),
        };

        Self {
            phase,
            message_key: message_key.to_string(),
            message_vars: BTreeMap::new(),
            can_start,
            can_stop,
        }
    }
}

fn default_speed_multiplier() -> f64 {
    1.0
}

fn default_font_size() -> u16 {
    36
}

fn default_border_size() -> u16 {
    2
}

fn default_fixed_comment_duration_seconds() -> u16 {
    5
}

fn default_fixed_comment_font_size_px() -> u16 {
    36
}

fn default_flow_image_height_px() -> u16 {
    72
}
