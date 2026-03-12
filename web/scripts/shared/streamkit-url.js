const STREAMKIT_HOST = "streamkit.discord.com";

class StreamkitUrlError extends Error {
  constructor(key) {
    super(key);
    this.key = key;
  }
}

export function parseStreamkitChatUrl(rawValue) {
  const value = rawValue.trim();
  if (!value) {
    throw new StreamkitUrlError("streamkit.validation.required");
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new StreamkitUrlError("streamkit.validation.invalidFormat");
  }

  if (parsed.protocol !== "https:") {
    throw new StreamkitUrlError("streamkit.validation.httpsOnly");
  }

  if (parsed.hostname !== STREAMKIT_HOST) {
    throw new StreamkitUrlError("streamkit.validation.invalidHost");
  }

  const match = parsed.pathname.match(/^\/overlay\/chat\/(\d+)\/(\d+)\/?$/);
  if (!match) {
    throw new StreamkitUrlError("streamkit.validation.invalidPath");
  }

  return {
    url: parsed.toString(),
    guildId: match[1],
    channelId: match[2],
  };
}

export function validateStreamkitChatUrl(rawValue) {
  try {
    parseStreamkitChatUrl(rawValue);
    return { ok: true, key: "streamkit.validation.valid" };
  } catch (error) {
    return {
      ok: false,
      key:
        error instanceof StreamkitUrlError
          ? error.key
          : "streamkit.validation.unknownError",
    };
  }
}
