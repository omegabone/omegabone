/* Ornithology on omegabone.com: the same page as the Mac app. What the Mac app's server does is done here:
   songs and chart pages come from files on the site, saves stay in this browser, and the heavy jobs
   (splitting a recording, reading a PDF, placing words) say they run on the Mac app. */
(function () {
  const ROOT = '/ornithology/songs/';
  const MAC = 'This part runs on the Ornithology Mac app.';
  const realFetch = window.fetch.bind(window);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('orn:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('orn:' + k, JSON.stringify(v)); } catch (e) {} },
  };
  const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  const mac = () => json({ error: MAC }, 400);
  async function bodyOf(init) {
    const b = init && init.body;
    if (b == null) return null;
    if (typeof b === 'string') { try { return JSON.parse(b); } catch (e) { return b; } }
    return b;
  }
  function note(text) {
    let el = document.getElementById('webNote');
    if (!el) {
      el = document.createElement('div'); el.id = 'webNote';
      el.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;background:var(--card,#1E232D);color:var(--white,#F2F0EB);border:1px solid var(--accent,#E5A93C);border-radius:10px;padding:10px 16px;font:500 14px "Plus Jakarta Sans",sans-serif;max-width:90vw;transition:opacity .3s';
      document.body.appendChild(el);
    }
    el.textContent = text; el.style.opacity = '1';
    clearTimeout(note.t); note.t = setTimeout(() => { el.style.opacity = '0'; }, 5000);
  }
  window.ornWebNote = note;
  const views = {};
  async function viewsOf(id) {
    if (!views[id]) views[id] = realFetch(ROOT + id + '/views.json').then((r) => r.json()).catch(() => ({}));
    return views[id];
  }
  function params(q) { const p = new URLSearchParams(q); return { kind: p.get('kind') || 'lead', parts: p.get('parts') || '', hide: p.get('hide') || '', view: p.get('view') || '', pc: p.get('pc') === '1', t: +(p.get('transpose') || 0), pch: p.get('pch') === '1', all: p.get('all') === '1', jazz: p.get('jazz') === '1' }; }
  async function pages(id, q) {
    const v = await viewsOf(id), want = params(q);
    let name;
    if (want.kind === 'one' && want.view === 'scroll') name = Object.keys(v).find((k) => { const h = params(v[k].q); return k.startsWith('eval') && h.parts === want.parts && h.hide === want.hide; });
    if (!name) name = (want.kind === 'lead' ? 'lead' : 'full') + (want.pc && v[(want.kind === 'lead' ? 'lead' : 'full') + '+pc'] ? '+pc' : '');
    const got = v[name];
    if (!got) return json({ error: 'These pages are not on the website yet.' }, 404);
    const have = params(got.q);
    const same = have.kind === want.kind && have.parts === want.parts && have.hide === want.hide && have.t === want.t && want.pch === have.pch && want.all === have.all && want.jazz === have.jazz;
    if (!same) setTimeout(() => note('Showing the standard chart. A new key or a changed chart is drawn on the Ornithology Mac app.'), 400);
    return json({ pages: got.pages, cursor: got.cursor || [], edit: got.edit || null, labels: got.labels || [] });
  }
  async function songs() {
    const list = await realFetch(ROOT + 'api-songs.json').then((r) => r.json());
    for (const s of list) {
      const names = LS.get(s.id + ':stem_names', null);
      if (names) for (const st of s.stems) if (names[st.id]) st.name = names[st.id];
      const bg = LS.get(s.id + ':background', null); if (bg) s.background = bg;
      const pg = LS.get(s.id + ':page', null); if (pg) s.page = pg;
    }
    return json(list);
  }
  async function notes(id) {
    const n = await realFetch(ROOT + id + '/notes.json').then((r) => r.json());
    const ch = LS.get(id + ':chords', null); if (ch) n.chords = ch;
    const tx = LS.get(id + ':texts', null); if (tx) n.texts = tx;
    return json(n);
  }
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input.url;
    const u = new URL(url, location.href);
    if (u.origin !== location.origin) return realFetch(input, init);
    const path = u.pathname, method = ((init && init.method) || 'GET').toUpperCase();
    if (path.startsWith('/songs/')) {
      const m = path.match(/^\/songs\/([a-z0-9-]+)\/notes\.json$/);
      if (m) return notes(m[1]);
      return realFetch(ROOT + path.slice(7), init);
    }
    if (!path.startsWith('/api/')) return realFetch(input, init);
    if (path === '/api/songs') return songs();
    if (path === '/api/save') {      // a recording: it goes to this computer's Downloads
      const b = init && init.body, name = u.searchParams.get('name') || 'Ornithology';
      const ext = (b && b.type && b.type.includes('mp4')) ? 'mp4' : (b && b.type && b.type.includes('webm')) ? 'webm' : (b && b.type && b.type.includes('wav')) ? 'wav' : name.split('.').pop();
      download(b, name.replace(/\.[a-z0-9]+$/i, '') + '.' + ext);
      return json({ ok: true, path: 'Downloads' });
    }
    const m = path.match(/^\/api\/songs\/([a-z0-9-]+)\/([a-z-]+)$/);
    if (!m) return mac();
    const id = m[1], what = m[2];
    if (method === 'GET') {
      if (what === 'pages') return pages(id, u.search.slice(1));
      if (what === 'scores') return json(LS.get(id + ':scores', null) || await realFetch(ROOT + id + '/api-scores.json').then((r) => r.json()));
      if (['sections', 'taps', 'prompter', 'lyrics'].includes(what)) {
        const mine = LS.get(id + ':' + what, null);
        if (mine) return json(mine);
        return realFetch(ROOT + id + '/api-' + what + '.json');
      }
      return mac();
    }
    const body = await bodyOf(init);
    switch (what) {
      case 'stem-name': { const n = LS.get(id + ':stem_names', {}); n[body.id] = String(body.name || '').trim(); if (!n[body.id]) delete n[body.id]; LS.set(id + ':stem_names', n); return json({ ok: true, stem_names: n }); }
      case 'background': LS.set(id + ':background', body.ids || []); return json({ ok: true, background: body.ids || [] });
      case 'page': { const pg = Object.assign({}, body, { size: body.size === 'A4' ? 'A4' : 'Letter', at: Date.now() / 1000 }); LS.set(id + ':page', pg); return json({ ok: true, page: pg }); }
      case 'sections': { const s = (body || []).slice().sort((a, b) => a.t - b.t); LS.set(id + ':sections', s); return json({ ok: true, sections: s }); }
      case 'prompter': { const p = { lines: (body && body.lines) || [] }; LS.set(id + ':prompter', p); return json(Object.assign({ ok: true }, p)); }
      case 'scores': { const all = LS.get(id + ':scores', null) || await realFetch(ROOT + id + '/api-scores.json').then((r) => r.json()).catch(() => []); all.push(Object.assign({ at: Date.now() / 1000 }, body)); const keep = all.slice(-50); LS.set(id + ':scores', keep); return json({ ok: true, scores: keep }); }
      case 'chords': LS.set(id + ':chords', body || []); return json({ ok: true });
      case 'texts': LS.set(id + ':texts', (body || []).slice().sort((a, b) => a.q - b.q)); return json({ ok: true });
      default: note(MAC); return mac();
    }
  };
  // Downloads drawn by the Mac app (PDF, MusicXML): the standard lead sheet and full score are on the site
  document.addEventListener('click', async (ev) => {
    const a = ev.target.closest && ev.target.closest('a[href*="/api/"]');
    if (!a) return;
    ev.preventDefault();
    const u = new URL(a.href, location.href), m = u.pathname.match(/^\/api\/songs\/([a-z0-9-]+)\/sheet$/);
    if (!m) { note(MAC); return; }
    const v = await viewsOf(m[1]), p = params(u.search.slice(1)), fmt = u.searchParams.get('fmt');
    const name = p.kind === 'lead' ? 'lead' : 'full', f = v[name] && v[name].files && v[name].files[fmt];
    if (!f) { note(MAC); return; }
    if (p.t !== 0 || p.pc || (p.kind !== 'lead' && p.kind !== 'full')) note('Downloading the standard chart. A new key or a changed chart is made on the Ornithology Mac app.');
    const r = await realFetch(f.url); download(await r.blob(), f.name);
  }, true);
  window.ornNav = (href) => { note(MAC); };
})();
