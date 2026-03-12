use reqwest::Url;

use crate::models::OverlayMessagePayload;

const COMMAND_PREFIX: &str = "::";
const PIN_COMMAND: &str = "pin";
const IMAGE_COMMAND: &str = "image";

pub fn parse_message(
    message_id: &str,
    raw_content: &str,
    timestamp: Option<&str>,
) -> Option<OverlayMessagePayload> {
    let trimmed = raw_content.trim();
    if trimmed.is_empty() {
        return None;
    }

    if !trimmed.starts_with(COMMAND_PREFIX) {
        return Some(OverlayMessagePayload::flow_text(
            message_id,
            trimmed,
            timestamp.map(str::to_string),
        ));
    }

    parse_command_message(message_id, trimmed, timestamp)
}

fn parse_command_message(
    message_id: &str,
    content: &str,
    timestamp: Option<&str>,
) -> Option<OverlayMessagePayload> {
    let body = content.strip_prefix(COMMAND_PREFIX)?;
    if body.is_empty() || body.chars().next().is_some_and(char::is_whitespace) {
        return None;
    }

    let (command, arguments) = split_first_token(body)?;

    if command.eq_ignore_ascii_case(PIN_COMMAND) {
        return parse_pin_command(message_id, arguments, timestamp);
    }

    if command.eq_ignore_ascii_case(IMAGE_COMMAND) {
        return parse_image_command(message_id, arguments, timestamp);
    }

    None
}

fn parse_pin_command(
    message_id: &str,
    arguments: &str,
    timestamp: Option<&str>,
) -> Option<OverlayMessagePayload> {
    let (color, text) = split_first_token(arguments)?;
    if !is_hex_color(color) {
        return None;
    }

    let normalized_text = normalize_fixed_text(text)?;

    Some(OverlayMessagePayload::fixed_text(
        message_id,
        normalized_text,
        color.to_ascii_uppercase(),
        timestamp.map(str::to_string),
    ))
}

fn parse_image_command(
    message_id: &str,
    arguments: &str,
    timestamp: Option<&str>,
) -> Option<OverlayMessagePayload> {
    let url = arguments.trim();
    if url.is_empty() || url.chars().any(char::is_whitespace) {
        return None;
    }

    let parsed = Url::parse(url).ok()?;
    if parsed.scheme() != "https" || parsed.host_str().is_none() {
        return None;
    }

    Some(OverlayMessagePayload::flow_image(
        message_id,
        parsed.to_string(),
        timestamp.map(str::to_string),
    ))
}

fn split_first_token(input: &str) -> Option<(&str, &str)> {
    let boundary = input.find(char::is_whitespace)?;
    let (token, remainder) = input.split_at(boundary);
    let remainder = remainder.trim_start();

    if token.is_empty() || remainder.is_empty() {
        return None;
    }

    Some((token, remainder))
}

fn is_hex_color(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 7 && bytes[0] == b'#' && bytes[1..].iter().all(|byte| byte.is_ascii_hexdigit())
}

fn normalize_fixed_text(input: &str) -> Option<String> {
    let normalized = input
        .chars()
        .map(|ch| match ch {
            '\r' | '\n' | '\t' => ' ',
            _ => ch,
        })
        .collect::<String>();
    let normalized = normalized.trim();

    if normalized.is_empty() {
        return None;
    }

    Some(normalized.to_string())
}

#[cfg(test)]
mod tests {
    use crate::models::OverlayMessageKind;

    use super::parse_message;

    #[test]
    fn parses_plain_text_as_flow_text() {
        let payload = parse_message("m1", " hello world ", Some("2026-03-11T00:00:00Z"))
            .expect("payload should exist");

        assert_eq!(payload.kind, OverlayMessageKind::FlowText);
        assert_eq!(payload.content.as_deref(), Some("hello world"));
        assert_eq!(payload.timestamp.as_deref(), Some("2026-03-11T00:00:00Z"));
    }

    #[test]
    fn parses_pin_command_as_fixed_text() {
        let payload =
            parse_message("m2", "::PIN #ff00aa ボス戦です", None).expect("payload should exist");

        assert_eq!(payload.kind, OverlayMessageKind::FixedText);
        assert_eq!(payload.content.as_deref(), Some("ボス戦です"));
        assert_eq!(payload.color.as_deref(), Some("#FF00AA"));
    }

    #[test]
    fn parses_image_command_as_flow_image() {
        let payload = parse_message("m3", "::image https://example.com/stamp.gif", None)
            .expect("payload should exist");

        assert_eq!(payload.kind, OverlayMessageKind::FlowImage);
        assert_eq!(
            payload.image_url.as_deref(),
            Some("https://example.com/stamp.gif")
        );
    }

    #[test]
    fn normalizes_pin_command_newlines() {
        let payload = parse_message("m4", "::pin #00FF00 line1\nline2\tline3", None)
            .expect("payload should exist");

        assert_eq!(payload.content.as_deref(), Some("line1 line2 line3"));
    }

    #[test]
    fn rejects_invalid_prefixed_commands() {
        assert!(parse_message("m5", "::pin #FFF test", None).is_none());
        assert!(parse_message("m6", "::unknown hello", None).is_none());
        assert!(parse_message("m7", ":: pin #FFFFFF test", None).is_none());
        assert!(parse_message("m8", "::image http://example.com/a.png", None).is_none());
        assert!(parse_message("m9", "::image https://example.com/a.png extra", None).is_none());
    }
}
