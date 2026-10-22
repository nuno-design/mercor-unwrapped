// Integration hook for the host's analytics adapter. Never include names,
// earnings, individual stats, or the share text in event payloads.
export function trackReportEvent(name, model, channel) {
  window.dispatchEvent(new CustomEvent('mercor:analytics', { detail: {
    name, edition: model.mode, demo: model.isDemo, year: model.year,
    ...(channel ? { channel } : {}),
  } }));
}
export function trackReportOpen(model) {
  const key = `mercor-unwrapped:opened:${model.year}:${model.mode}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, 'true');
  } catch { /* Preview still works if browser storage is unavailable. */ }
  trackReportEvent('report_opened', model);
}
