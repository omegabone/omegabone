/* BirdSong Guild apps: shared helpers. Everything is kept in the person's own browser (IndexedDB). */
window.BS = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let db = null;
  function open(name) {
    return new Promise((res, rej) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("files"); };
      r.onsuccess = () => { db = r.result; res(db); };
      r.onerror = () => rej(r.error);
    });
  }
  function tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode), out = fn(t.objectStore(store));
      t.oncomplete = () => res(out instanceof IDBRequest ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }
  const get = k => tx("kv", "readonly", s => s.get(k));
  const set = (k, v) => tx("kv", "readwrite", s => s.put(v, k));
  const putFile = (k, blob) => tx("files", "readwrite", s => s.put(blob, k));
  const getFile = k => tx("files", "readonly", s => s.get(k));
  const allKv = () => new Promise((res, rej) => {
    const out = {}; const t = db.transaction("kv", "readonly"); const r = t.objectStore("kv").openCursor();
    r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error);
  });
  function tabs(names, onShow) {
    const buttons = document.querySelectorAll(".section-nav button[data-v]");
    function show(v) {
      buttons.forEach(b => b.setAttribute("aria-selected", String(b.dataset.v === v)));
      document.querySelectorAll(".view").forEach(s => s.hidden = s.id !== "v-" + v);
      try { localStorage.setItem(location.pathname + ":tab", v); } catch (e) {}
      onShow && onShow(v);
    }
    buttons.forEach(b => b.onclick = () => { history.replaceState(null, "", "#" + b.dataset.v); show(b.dataset.v); });
    const h = location.hash.slice(1); let t = null; try { t = localStorage.getItem(location.pathname + ":tab"); } catch (e) {}
    show(names.includes(h) ? h : names.includes(t) ? t : names[0]);
    return show;
  }
  function download(name, data, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function copy(text, el) {
    try { await navigator.clipboard.writeText(text); if (el) el.textContent = "Copied."; }
    catch (e) { if (el) el.textContent = "Select the text and copy it."; }
  }
  function words(t) { t = (t || "").trim(); return t ? t.split(/\s+/).length : 0; }
  function fmt(sec) { if (!isFinite(sec)) return "0:00"; sec = Math.max(0, sec); const m = Math.floor(sec / 60), s = sec - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  /* Record a canvas (and optional audio) to a video file in real time. */
  function recorder(stream) {
    const types = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
    const type = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 6_000_000 } : {});
    const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
    const done = new Promise(r => rec.onstop = () => r(new Blob(parts, { type: rec.mimeType || "video/webm" })));
    return { rec, done, ext: (rec.mimeType || "").includes("mp4") ? "mp4" : "webm" };
  }
  return { $, esc, open, get, set, putFile, getFile, allKv, tabs, download, copy, words, fmt, uid, recorder };
})();
