export function getConnectionDom() {
  return {
    openSettingsButton: document.getElementById("open-settings"),
    startButton: document.getElementById("start-connection"),
    statusMessage: document.getElementById("status-message"),
    stopButton: document.getElementById("stop-connection"),
  };
}
