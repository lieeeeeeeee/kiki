import { invokeCommand } from "../shared/tauri.js";
import {
  parseStreamkitChatUrl,
  validateStreamkitChatUrl,
} from "../shared/streamkit-url.js";

const STREAMKIT_URL = "https://streamkit.discord.com/overlay";

export function setupStreamkitForm(dom, i18n) {
  let streamkitMessageState = null;
  let streamkitUrlMessageState = null;

  function renderMessage(element, messageState) {
    element.classList.remove("success", "error");
    element.textContent = "";

    if (!messageState) {
      return;
    }

    element.classList.add(messageState.type);
    element.textContent = i18n.t(messageState.key, messageState.vars);
  }

  function renderValidation(rawValue) {
    const result = validateStreamkitChatUrl(rawValue);
    dom.streamkitUrlInput.classList.remove("valid", "invalid");

    if (!rawValue.trim()) {
      streamkitUrlMessageState = null;
      renderMessage(dom.streamkitUrlMessage, streamkitUrlMessageState);
      dom.saveStreamkitUrlButton.disabled = true;
      return result;
    }

    dom.streamkitUrlInput.classList.add(result.ok ? "valid" : "invalid");
    streamkitUrlMessageState = {
      key: result.key,
      type: result.ok ? "success" : "error",
      vars: {},
    };
    renderMessage(dom.streamkitUrlMessage, streamkitUrlMessageState);
    dom.saveStreamkitUrlButton.disabled = !result.ok;
    return result;
  }

  dom.streamkitButton.addEventListener("click", async () => {
    streamkitMessageState = null;
    renderMessage(dom.streamkitMessage, streamkitMessageState);

    try {
      if (window.__TAURI__?.core?.invoke) {
        await invokeCommand("open_streamkit");
      } else {
        window.open(STREAMKIT_URL, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      streamkitMessageState = {
        key: "streamkit.messages.browserOpenFailed",
        type: "error",
        vars: { error: String(error) },
      };
    }

    renderMessage(dom.streamkitMessage, streamkitMessageState);
  });

  dom.streamkitUrlInput.addEventListener("input", (event) => {
    renderValidation(event.target.value);
  });

  dom.streamkitUrlInput.addEventListener("paste", () => {
    setTimeout(() => renderValidation(dom.streamkitUrlInput.value), 0);
  });

  dom.saveStreamkitUrlButton.addEventListener("click", async () => {
    const validation = renderValidation(dom.streamkitUrlInput.value);
    if (!validation.ok) {
      return;
    }

    dom.saveStreamkitUrlButton.disabled = true;

    try {
      const config = parseStreamkitChatUrl(dom.streamkitUrlInput.value);
      await invokeCommand("save_streamkit_config", { config });
      streamkitUrlMessageState = {
        key: "streamkit.messages.urlSaved",
        type: "success",
        vars: {},
      };
    } catch (error) {
      streamkitUrlMessageState = {
        key: "streamkit.messages.urlSaveFailed",
        type: "error",
        vars: { error: String(error) },
      };
    } finally {
      renderMessage(dom.streamkitUrlMessage, streamkitUrlMessageState);
      dom.saveStreamkitUrlButton.disabled =
        !validateStreamkitChatUrl(dom.streamkitUrlInput.value).ok;
    }
  });

  return {
    async loadSavedConfig() {
      try {
        const config = await invokeCommand("load_streamkit_config");
        if (!config?.url) {
          dom.streamkitUrlInput.value = "";
          dom.saveStreamkitUrlButton.disabled = true;
          return;
        }

        dom.streamkitUrlInput.value = config.url;
        renderValidation(config.url);
        streamkitUrlMessageState = {
          key: "streamkit.messages.savedUrlLoaded",
          type: "success",
          vars: {},
        };
        renderMessage(dom.streamkitUrlMessage, streamkitUrlMessageState);
      } catch (error) {
        streamkitUrlMessageState = {
          key: "streamkit.messages.savedUrlLoadFailed",
          type: "error",
          vars: { error: String(error) },
        };
        renderMessage(dom.streamkitUrlMessage, streamkitUrlMessageState);
      }
    },
    rerender() {
      renderMessage(dom.streamkitMessage, streamkitMessageState);

      if (
        dom.streamkitUrlInput.value.trim() &&
        (!streamkitUrlMessageState ||
          streamkitUrlMessageState.key.startsWith("streamkit.validation."))
      ) {
        renderValidation(dom.streamkitUrlInput.value);
        return;
      }

      renderMessage(dom.streamkitUrlMessage, streamkitUrlMessageState);
    },
  };
}
