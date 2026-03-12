import { saveAppSettings } from "../shared/app-settings.js";
import { invokeCommand } from "../shared/tauri.js";

export function setupGeneralForm(dom, i18n, onLocaleChanged) {
  let messageState = null;
  let connectedDisplays = [];
  let selectedDisplayId = null;
  let isLoadingDisplays = false;

  function renderMessage() {
    dom.generalMessage.classList.remove("success", "error");
    dom.generalMessage.textContent = "";

    if (!messageState) {
      return;
    }

    dom.generalMessage.classList.add(messageState.type);
    dom.generalMessage.textContent = i18n.t(messageState.key, messageState.vars);
  }

  function getSelectedDisplay() {
    return connectedDisplays.find((display) => display.id === selectedDisplayId) ?? null;
  }

  function getDisplayLabel() {
    if (isLoadingDisplays) {
      return i18n.t("general.display.loading");
    }

    if (selectedDisplayId && !getSelectedDisplay()) {
      return i18n.t("general.display.unavailable");
    }

    return getSelectedDisplay()?.label ?? connectedDisplays[0]?.label ?? i18n.t("general.display.empty");
  }

  function closeDisplayMenu() {
    dom.displaySelect.classList.remove("open");
    dom.displayTrigger.setAttribute("aria-expanded", "false");
    dom.displayMenu.hidden = true;
  }

  function openDisplayMenu() {
    dom.displaySelect.classList.add("open");
    dom.displayTrigger.setAttribute("aria-expanded", "true");
    dom.displayMenu.hidden = false;
  }

  function createDisplayMenuItem({ label, active = false, disabled = false, onClick = null }) {
    const button = document.createElement("button");
    button.className = "option-select-item";
    button.type = "button";
    button.role = "option";
    button.textContent = label;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));

    if (disabled) {
      button.disabled = true;
      button.setAttribute("aria-disabled", "true");
      return button;
    }

    if (onClick) {
      button.addEventListener("click", onClick);
    }

    return button;
  }

  function renderDisplayMenu() {
    const items = [];
    const fallbackDisplayId = !selectedDisplayId ? connectedDisplays[0]?.id : null;

    if (isLoadingDisplays) {
      items.push(
        createDisplayMenuItem({
          label: i18n.t("general.display.loading"),
          disabled: true,
        }),
      );
    } else if (!connectedDisplays.length) {
      items.push(
        createDisplayMenuItem({
          label: i18n.t("general.display.empty"),
          disabled: true,
        }),
      );
    } else {
      connectedDisplays.forEach((display) => {
        items.push(
          createDisplayMenuItem({
            label: display.label,
            active: display.id === selectedDisplayId || display.id === fallbackDisplayId,
            onClick: () => {
              void handleDisplayChange(display.id);
            },
          }),
        );
      });
    }

    dom.displayMenu.replaceChildren(...items);
  }

  function renderDisplaySelect() {
    dom.displayValue.textContent = getDisplayLabel();
    renderDisplayMenu();
  }

  async function refreshDisplays({ showError = false } = {}) {
    isLoadingDisplays = true;
    renderDisplaySelect();

    try {
      const nextDisplays = await invokeCommand("list_connected_displays");
      connectedDisplays = Array.isArray(nextDisplays) ? nextDisplays : [];

      if (messageState?.key === "general.display.loadFailed") {
        messageState = null;
        renderMessage();
      }
    } catch (error) {
      connectedDisplays = [];

      if (showError) {
        messageState = {
          key: "general.display.loadFailed",
          type: "error",
          vars: { error: String(error) },
        };
        renderMessage();
      }
    } finally {
      isLoadingDisplays = false;
      renderDisplaySelect();
    }
  }

  async function handleLanguageChange() {
    const previousLanguage = i18n.locale;
    const nextLanguage = dom.languageSelect.value;

    try {
      await saveAppSettings({ language: nextLanguage });
      await i18n.setLocale(nextLanguage);
      onLocaleChanged();
      messageState = { key: "general.language.saved", type: "success", vars: {} };
    } catch (error) {
      dom.languageSelect.value = previousLanguage;
      messageState = {
        key: "general.language.saveFailed",
        type: "error",
        vars: { error: String(error) },
      };
    }

    renderMessage();
  }

  async function handleDisplayChange(nextDisplayId) {
    const previousDisplayId = selectedDisplayId;
    selectedDisplayId = nextDisplayId;
    closeDisplayMenu();
    renderDisplaySelect();

    try {
      await saveAppSettings({ displayId: nextDisplayId });
      try {
        await invokeCommand("highlight_overlay_display");
      } catch (error) {
        console.error("[settings] failed to highlight selected display", error);
      }
      messageState = { key: "general.display.saved", type: "success", vars: {} };
    } catch (error) {
      selectedDisplayId = previousDisplayId;
      renderDisplaySelect();
      messageState = {
        key: "general.display.saveFailed",
        type: "error",
        vars: { error: String(error) },
      };
    }

    renderMessage();
  }

  async function toggleDisplayMenu() {
    if (!dom.displayMenu.hidden) {
      closeDisplayMenu();
      return;
    }

    await refreshDisplays({ showError: true });
    openDisplayMenu();
  }

  dom.languageSelect.addEventListener("change", () => {
    void handleLanguageChange();
  });

  dom.displayTrigger.addEventListener("click", () => {
    void toggleDisplayMenu();
  });

  dom.displayTrigger.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeDisplayMenu();
    }
  });

  document.addEventListener("click", (event) => {
    if (!dom.displaySelect.contains(event.target)) {
      closeDisplayMenu();
    }
  });

  return {
    async applySettings(settings) {
      dom.languageSelect.value = settings.language;
      selectedDisplayId = settings.displayId ?? null;
      closeDisplayMenu();
      await refreshDisplays();
    },
    rerender() {
      renderMessage();
      renderDisplaySelect();
    },
  };
}
