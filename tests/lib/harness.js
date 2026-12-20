// Test harness: stand-ins for Home Assistant's elements, a fake hass, and small assertions.
// Every page loads this file, then card.js (the card under test), then runs its checks and calls T.done().
for (const n of ["ha-card", "ha-icon", "ha-entity-picker", "ha-form"]) {
  if (!customElements.get(n)) customElements.define(n, class extends HTMLElement {});
}
const NOW = new Date().toISOString();
window.S = (id, attributes = {}, state = "open") => ({ entity_id: id, state, attributes, last_updated: NOW, last_changed: NOW });
// A fake hass. calls[] records every service call; fail=true makes calls reject like a refused command.
window.fakeHass = (states, { language = "en", fail = false } = {}) => {
  const h = { language, locale: { language }, states: {}, calls: [] };
  for (const s of states) h.states[s.entity_id] = s;
  h.callService = (domain, service, data) => {
    h.calls.push({ domain, service, ...data });
    return fail ? Promise.reject(new Error("refused")) : Promise.resolve();
  };
  return h;
};
window.mount = (config, hass) => {
  const el = document.createElement("window-cover-card-pro");
  el.setConfig(config); document.body.appendChild(el); el.hass = hass; return el;
};
window.key = (el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, composed: true }));
window.tapAt = (frame, fx, fy) => {
  const r = frame.getBoundingClientRect();
  frame.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, clientX: r.left + r.width * fx, clientY: r.top + r.height * fy }));
};
window.wait = ms => new Promise(r => setTimeout(r, ms));
window.T = {
  results: [],
  eq(name, actual, expected) {
    const a = JSON.stringify(actual), e = JSON.stringify(expected);
    this.results.push({ name, ok: a === e, detail: a === e ? "" : `expected ${e}, got ${a}` });
  },
  ok(name, cond, detail = "") { this.results.push({ name, ok: !!cond, detail: cond ? "" : detail }); },
  async run(fn) {
    try { await fn(); } catch (e) { this.results.push({ name: "page threw", ok: false, detail: String(e && e.stack || e) }); }
    window.__results = this.results; window.__done = true;
  },
};
window.addEventListener("error", e => T.results.push({ name: "uncaught error", ok: false, detail: e.message }));
window.addEventListener("unhandledrejection", e => T.results.push({ name: "unhandled rejection", ok: false, detail: String(e.reason) }));
