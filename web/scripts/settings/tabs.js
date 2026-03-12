export function setupTabs(tabButtons, tabContents) {
  function switchTab(name) {
    tabButtons.forEach((button) => {
      button.classList.toggle("active", button.dataset.tab === name);
    });

    tabContents.forEach((content) => {
      content.classList.toggle("active", content.id === `tab-${name}`);
    });
  }

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });
}
