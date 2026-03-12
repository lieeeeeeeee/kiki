import { loadAppSettings } from "../shared/app-settings.js";
import { createI18n } from "../shared/i18n.js";
import { getSettingsDom } from "./dom.js";
import { setupCommentForm } from "./comment-form.js";
import { setupGeneralForm } from "./general-form.js";
import { setupStreamkitForm } from "./streamkit-form.js";
import { setupTabs } from "./tabs.js";

async function bootstrap() {
  const settings = await loadAppSettings();
  const i18n = await createI18n({ locale: settings.language, namespaces: ["settings"] });
  const dom = getSettingsDom();
  let generalForm;
  let streamkitForm;
  let commentForm;

  function rerender() {
    i18n.apply();
    generalForm?.rerender();
    streamkitForm?.rerender();
    commentForm?.rerender();
  }

  rerender();
  setupTabs(dom.tabButtons, dom.tabContents);

  generalForm = setupGeneralForm(dom, i18n, rerender);
  await generalForm.applySettings(settings);

  streamkitForm = setupStreamkitForm(dom, i18n);
  await streamkitForm.loadSavedConfig();

  commentForm = setupCommentForm(dom);
  commentForm.applySettings(settings);
}

bootstrap();
