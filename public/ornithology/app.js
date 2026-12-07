'use strict';
const $ = (id) => document.getElementById(id);
let STEMS = [];     // set per song: [{id, name, url}], e.g. Voice 1, Voice 2, Voice 3, Drums
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const FLAT_MAJOR = new Set([5, 10, 3, 8, 1, 6]);
const FLAT_MINOR = new Set([2, 7, 0, 5, 10, 3]);
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

const S = { staffMix: {}, shown: [],
  ctx: null, node: null, songs: [], song: null, analysis: null,
  sr: 44100, len: 0, pos: 0, playing: false,
  tempo: 1, semis: 0, cents: 0, hz: 440,
  loop: { a: null, b: null, on: false },
  mix: [],
  peaks: null, pollTimer: null, loadToken: 0,
};
window.__state = S;

function status(msg, isErr) { $('status').textContent = msg || ''; $('status').classList.toggle('err', !!isErr); }
function fmt(t) { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); }
const mod12 = (n) => ((n % 12) + 12) % 12;

/* ---------- names ---------- */
function useFlats() {
  const k = S.analysis && S.analysis.key;
  if (!k) return true;
  const r = mod12(k.root + S.semis);
  return k.mode === 'major' ? FLAT_MAJOR.has(r) : FLAT_MINOR.has(r);
}
function noteName(pc) { return (useFlats() ? FLAT : SHARP)[mod12(pc + S.semis)]; }
function chordName(c) { return !c || c.root < 0 ? '' : noteName(c.root) + c.q; }
function chordAt(t) {
  const cs = S.analysis ? S.analysis.chords : [];
  let lo = 0, hi = cs.length - 1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (t < cs[mid].t0) hi = mid - 1; else if (t >= cs[mid].t1) lo = mid + 1; else return mid; }
  return -1;
}

/* ---------- song list and upload ---------- */
async function refreshSongs(selectId) {
  S.songs = await (await fetch('/api/songs')).json();
  const sel = $('songSelect'), keep = selectId || sel.value;
  sel.innerHTML = '<option value="">Choose a song</option>';
  const label = (s) => s.state === 'ready' ? '' : s.state === 'error' ? ' (failed)' : ' (working)';
  const wus = S.songs.filter((s) => s.warmup).sort((a, b) => a.warmup - b.warmup);
  const grp = wus.length ? document.createElement('optgroup') : null;      // HER ASK 11/23: the warmups sit together at the bottom of the menu
  if (grp) grp.label = 'Warmups';
  for (const s of S.songs) {
    if (s.warmup) continue;
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = s.title + label(s);
    sel.appendChild(o);
  }
  const wsel = $('evWarmup'), wkeep = wsel.value;
  wsel.innerHTML = '<option value="">Pick a warmup</option>';
  for (const s of wus) {
    const o = document.createElement('option'); o.value = s.id; o.textContent = s.title + label(s); grp.appendChild(o);
    const w = document.createElement('option'); w.value = s.id; w.textContent = (s.warmup_name || s.title) + label(s); wsel.appendChild(w);
  }
  if (grp) sel.appendChild(grp);
  if (typeof dmFillAdd === 'function') dmFillAdd();
  if (S.songs.some((s) => s.id === keep)) sel.value = keep;
  wsel.value = wus.some((s) => s.id === keep) ? keep : (wus.some((s) => s.id === wkeep) ? wkeep : '');
  return S.songs;
}

function watch(id) {
  clearInterval(S.pollTimer);
  S.pollTimer = setInterval(async () => {
    const songs = await refreshSongs(id);
    const s = songs.find((x) => x.id === id);
    if (!s) return;
    if (s.state === 'ready') { clearInterval(S.pollTimer); loadSong(id); }
    else if (s.state === 'error') { clearInterval(S.pollTimer); status(s.message, true); }
    else status(s.message + '. This takes a minute or two.');
  }, 1500);
}

$('file').addEventListener('change', () => {
  const f = $('file').files[0];
  if (!f) return;
  $('title').value = f.name.replace(/\.[^.]+$/, '');
  $('newSong').hidden = false;
});
$('nsCancel').addEventListener('click', () => { $('newSong').hidden = true; $('file').value = ''; });
$('nsVoicesFile').addEventListener('change', () => { $('nsVoicesName').textContent = ($('nsVoicesFile').files[0] || { name: 'none' }).name; });
$('nsBandFile').addEventListener('change', () => { $('nsBandName').textContent = ($('nsBandFile').files[0] || { name: 'none' }).name; });
/* a PDF of sheet music or a lead sheet: read into a chart that can be played and changed */
$('pdf').addEventListener('change', async () => {
  const f = $('pdf').files[0];
  if (!f) return;
  status('Sending the file');
  try {
    const r = await fetch('/api/upload-pdf', { method: 'POST', body: f, headers: { 'X-Filename': encodeURIComponent(f.name), 'X-Title': encodeURIComponent(f.name.replace(/\.[^.]+$/, '')) } });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'The file could not be sent.');
    await refreshSongs(j.id);
    watch(j.id);
  } catch (e) { status(String(e.message || e), true); }
  $('pdf').value = '';
});
$('upload').addEventListener('click', async () => {
  const f = $('file').files[0];
  if (!f) return;
  $('upload').disabled = true;
  status('Sending the file');
  try {
    const tempo = $('nsTempo').value.trim();
    if (tempo && !(parseFloat(tempo) >= 30 && parseFloat(tempo) <= 300)) throw new Error('Tempo is a number of beats a minute, 30 to 300. Leave it empty and I will find it.');
    // the file goes first and waits; the work starts when the details arrive
    const r = await fetch('/api/upload', { method: 'POST', body: f, headers: { 'X-Filename': encodeURIComponent(f.name), 'X-Title': encodeURIComponent($('title').value), 'X-Hold': '1' } });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Upload failed');
    for (const [kind, box] of [['voices', 'nsVoicesFile'], ['band', 'nsBandFile']]) {      // the renders she already has go up before the work starts
      const g = $(box).files[0];
      if (!g) continue;
      status('Sending the render of just the ' + (kind === 'voices' ? 'voices' : 'instruments'));
      const x = await fetch('/api/songs/' + j.id + '/render', { method: 'POST', body: g, headers: { 'X-Kind': kind, 'X-Filename': encodeURIComponent(g.name) } });
      if (!x.ok) throw new Error((await x.json()).error || 'That render could not be sent.');
    }
    const d = await fetch('/api/songs/' + j.id + '/details', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      lyrics: $('nsLyrics').value, beats: +$('nsBeats').value, key: $('nsKey').value, tempo: tempo ? parseFloat(tempo) : null,
      vocals: +$('nsVocals').value, guitars: +$('nsGuitars').value, keyboards: +$('nsKeyboards').value, bass: +$('nsBass').value,
      drums: $('nsDrums').checked, percussion: $('nsPerc').checked, other: $('nsOther').value }) });
    if (!d.ok) throw new Error((await d.json()).error || 'The song details could not be saved.');
    $('newSong').hidden = true; $('file').value = ''; $('nsLyrics').value = ''; $('nsVoicesFile').value = ''; $('nsBandFile').value = ''; $('nsVoicesName').textContent = 'none'; $('nsBandName').textContent = 'none';
    await refreshSongs(j.id);
    watch(j.id);
  } catch (e) { status(String(e.message || e), true); }
  $('upload').disabled = false;
});
$('songSelect').addEventListener('change', () => { placeSongMenu(); $('songSelect').blur();
  const id = $('songSelect').value;
  if (!id) return;
  const s = S.songs.find((x) => x.id === id);
  if (s.state === 'ready') loadSong(id);
  else if (s.state === 'error') status(s.message, true);
  else watch(id);
});

/* ---------- loading a song into the engine ---------- */
async function ensureAudio() {
  if (S.ctx) return;
  S.ctx = new AudioContext({ sampleRate: 44100, latencyHint: 'interactive' });
  await S.ctx.audioWorklet.addModule('engine.js');
  S.node = new AudioWorkletNode(S.ctx, 'engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
  S.node.connect(S.ctx.destination);
  S.node.port.onmessage = (ev) => {
    const m = ev.data;
    if (m.type === 'pos') { S.pos = m.pos; }
    else if (m.type === 'ended') { S.playing = false; updatePlayButton(); if (S.section === 'demonstrate') dmNext(); }
  };
}

async function loadSong(id) {
  const token = ++S.loadToken;
  const song = S.songs.find((x) => x.id === id);
  $('songSelect').value = id;
  setPlaying(false);
  status('Loading ' + song.title);
  try {
    await ensureAudio();
    const base = '/songs/' + id + '/';
    const analysis = await (await fetch(base + 'analysis.json')).json();
    const stemList = song.stems;
    const buffers = await Promise.all(stemList.map(async (st) => {
      const r = await fetch(st.url);
      if (!r.ok) throw new Error('Could not load the ' + st.name + ' stem');
      return S.ctx.decodeAudioData(await r.arrayBuffer());
    }));
    if (token !== S.loadToken) return;
    const len = Math.min(...buffers.map((b) => b.length));
    const stems = buffers.map((b) => {
      const L = b.getChannelData(0).slice(0, len);
      const R = b.numberOfChannels > 1 ? b.getChannelData(1).slice(0, len) : L.slice();
      return { L, R };
    });
    S.peaks = makePeaks(stems, len, 1600);
    S.stemPeaks = stems.map((st) => makePeaks([st], len, 1200));      // each stem's own wave, for the Isolate page
    S.dense = stems.map((st) => makePeaks([st], len, Math.ceil(len / 882)));      // 50 a second, for the moving wave on Demonstrate
    S.node.port.postMessage({ type: 'load', stems, len }, stems.flatMap((s) => [s.L.buffer, s.R.buffer]));
    S.song = song; S.analysis = analysis; S.len = len; S.sr = S.ctx.sampleRate; S.pos = 0;
    S.loop = { a: null, b: null, on: false };
    S.notesOn = !!song.chart_only; S.chart = null;      // a chart from a PDF has no recording, so its notes are what plays
    STEMS = stemList;
    S.mix = STEMS.map(() => ({ vol: 1, mute: false, solo: false }));
    S.staffMix = {}; S.shown = STEMS.map(() => true);
    setBackground(song);
    $('pages').innerHTML = ''; sheetShown = ''; sheetCursor = []; $('sheetBar').hidden = true;
    S.doc = null; S.edit = null; E.sel = null; E.undo = []; E.redo = []; E.dirty = {}; E.stale = false; E.pend = {}; E.wording = false; E.chording = false; E.marking = false; E.chordsDirty = false; E.textsDirty = false;
    scStop(true); SC.result = null; $('scSay').textContent = ''; $('scClear').hidden = true; clearTakes();      // the takes go when the song closes
    showSetup(); showPage();
    buildStems(base);
    fillLinePick();
    setSheetKind(new URLSearchParams(location.search).get('line') && $('linePick').options.length ? 'one'
      : (song.setup && song.setup.voices > 1) ? 'full' : 'lead');   // several voices: show them all first
    loadWords().then(() => { if (tapOn()) drawTapLines(); });
    loadPrompter();
    loadTaps();
    loadSections();
    sendParams(); sendGains(); sendLoop(); updateLoopButtons(); updateLabels();
    $('player').hidden = false;
    drawWaveBase();
    status(song.chart_only ? (song.from_midi ? 'From the MIDI file: ' : 'From the PDF: ') + (song.pdf_report || []).join(' ') + ' Press "Play the notes" to hear it.' : '');
    document.title = song.title + ' · Ornithology by BirdSong Guild';
  } catch (e) { status(String(e.message || e), true); }
}

function makePeaks(stems, len, n) {
  const peaks = new Float32Array(n), per = len / n;
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * per), b = Math.min(len, Math.floor((i + 1) * per));
    let pk = 0;
    for (let j = a; j < b; j += 8) { let v = 0; for (const s of stems) v += s.L[j]; v = Math.abs(v); if (v > pk) pk = v; }
    peaks[i] = pk;
  }
  let max = 0; for (const p of peaks) if (p > max) max = p;
  if (max > 0) for (let i = 0; i < n; i++) peaks[i] /= max;
  return peaks;
}

/* ---------- messages to the engine ---------- */
function sendParams() {
  const ratio = Math.pow(2, (S.semis + S.cents / 100) / 12);
  S.node && S.node.port.postMessage({ type: 'params', speed: S.tempo / ratio, ratio });
}
function sendGains() {
  const anySolo = S.mix.some((m) => m.solo);
  let gains = S.mix.map((m) => (S.notesOn ? 0 : anySolo ? (m.solo ? m.vol : 0) : m.mute ? 0 : m.vol));   // the recording is silent while the chart notes play
  if (S.section === 'demonstrate' && S.bg) gains = S.mix.map((m, i) => (S.bg[i] ? m.vol : 0));          // HER ASK 11/27: Demonstrate plays only the Background parts
  S.node && S.node.port.postMessage({ type: 'gains', gains });
}
function sendLoop() {
  const L = S.loop, ok = L.a != null && L.b != null && L.b > L.a;
  S.node && S.node.port.postMessage({ type: 'loop', on: ok && L.on, a: ok ? Math.round(L.a * S.sr) : 0, b: ok ? Math.round(L.b * S.sr) : 0 });
}
function seek(t) {
  t = Math.max(0, Math.min(S.len / S.sr, t));
  S.pos = t * S.sr;
  S.node && S.node.port.postMessage({ type: 'seek', pos: Math.round(S.pos) });
}
async function setPlaying(on) {
  if (!S.node) { S.playing = false; return; }
  if (on) { await S.ctx.resume(); if (S.pos >= S.len - 1) S.pos = 0; }
  S.node.port.postMessage({ type: on ? 'play' : 'pause' });
  S.playing = on;
  hushNotes();
  updatePlayButton();
}
function updatePlayButton() {
  const t = S.playing && !S.notesOn ? 'Pause' : 'Play';
  $('play').textContent = t; $('sheetPlay').textContent = t; $('tapPlay').textContent = t; $('isoPlay').textContent = t; $('evPlay').textContent = t; $('dmPlay').textContent = t;
  $('notesPlay').textContent = S.playing && S.notesOn ? 'Pause the notes' : 'Play the notes';
}
/* Play = the recording. Play the notes = the notes written in the chart, played by the computer. */
function pressPlay(notes) {
  if (S.song && S.song.chart_only) notes = true;       // a chart from a PDF has no recording: Play plays its notes
  const same = !!S.notesOn === notes;
  S.notesOn = notes; sendGains();
  if (notes && !S.chart) loadChart();
  setPlaying(same ? !S.playing : true);
}

/* ---------- the chart's own notes, played by the computer ---------- */
function timeOfQ(n, q16) {          // where a spot in the chart (16th notes from bar 1) falls in the recording, in seconds
  const grid = n.grid, qpm = n.qpm, q = q16 / 4;
  if (!grid || !grid.length) return n.bar1_time + q * 60 / qpm;
  const i = Math.floor(q);
  if (i >= grid.length - 1) return grid[grid.length - 1] + (q - (grid.length - 1)) * 60 / qpm;
  return grid[i] + (q - i) * (grid[i + 1] - grid[i]);
}
const R4 = (x) => Math.round(x * 10000) / 10000, near = (a, b) => Math.abs(a - b) < 1e-3;      // notes inside a triplet sit between the 16th notes
function samePitches(a, b) { return JSON.stringify(pitchesOf(a)) === JSON.stringify(pitchesOf(b)); }
function chains(list) {             // the notes as they sound: notes tied together are one held note
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const first = list[i], notes = [first];
    let end = first.q + first.d;
    while (list[i].tie && list[i + 1] && near(list[i + 1].q, end) && samePitches(list[i + 1], first)) { i++; notes.push(list[i]); end = list[i].q + list[i].d; }
    out.push({ q: first.q, d: end - first.q, p: pitchesOf(first), notes });
  }
  return out;
}
async function loadChart() {
  S.chart = null;
  if (!S.song) return;
  const id = S.song.id;
  try {
    const n = await (await fetch('/songs/' + id + '/notes.json', { cache: 'no-store' })).json();
    if (!S.song || S.song.id !== id) return;
    if (!Object.keys(E.dirty).length && !E.saving) { S.doc = n; paintSel(); hideUnused(); }      // the copy that "Change the notes" works on
    buildStaffMix();
    $('exportRap').hidden = !((n.parts || {}).rap || []).length;      // the Export menu offers the rap by itself when the song has one
    fillCheckLines();
    const at = (q16) => timeOfQ(n, q16);
    const ev = [];
    for (const part of Object.keys(n.parts || {})) {
      if (part === 'rap') {                      // HER RULE 11/16: the rap is rhythm only and plays as a drum, never a pitch
        for (const x of n.parts.rap) ev.push([at(x.q), 0, 'snare', 'rap', null]);
        continue;
      }
      if (part === 'drums') {
        const hits = n.parts[part], bar = 4 * (n.beats || 4);
        hits.forEach((x, i) => {
          if (!x.roll) { for (const k of x.k || []) ev.push([at(x.q), 0, k, part]); return; }
          // a roll: the hit again and again in 32nd notes, up to the next hit or the end of the bar
          const end = Math.min(hits[i + 1] ? hits[i + 1].q : n.total_q16, (Math.floor(x.q / bar) + 1) * bar);
          for (let q = x.q; q < end - 1e-3; q += 0.5) for (const k of x.k || []) ev.push([at(q), 0, k, part]);
        });
        continue;
      }
      for (const c of chains(n.parts[part])) {
        // a rolled chord: the low note first, the others right after it
        const t0 = at(c.q), t1 = at(c.q + c.d), gap = c.notes[0].roll && c.p.length > 1 ? Math.min(0.045, (t1 - t0) / (2 * c.p.length)) : 0;
        const sk = staffKey(part, c.q);
        c.p.forEach((p, i) => ev.push([t0 + i * gap, t1, p, part, sk]));
      }
    }
    ev.sort((a, b) => a[0] - b[0]);
    S.chart = ev; S.chartAt = -1;
  } catch (e) { S.chart = null; }
}
let noteVoices = [], noteBus = null, noiseBuf = null;
function hushNotes() {
  const now = S.ctx ? S.ctx.currentTime : 0;
  for (const v of noteVoices) { try { v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, 0.02); v.o.stop(now + 0.15); } catch (e) {} }
  noteVoices = []; S.chartAt = -1;
}
/* HER RULE 11/16, Come With Me: the harmonies are ONE recording (they do not split well), but on Notate and Evaluate each
   vocal staff (L, V1, V2, V3, H) has its own Mute and Solo for its notes. A note's staff: */
function staffKey(part, q) {
  const sg = S.song, doc = S.doc;
  if (!sg || sg.harmonies !== 'together' || !doc || !part || !part.startsWith('vocals')) return null;
  const c = sg.canon, bar = 4 * (doc.beats || 4);
  if (c && c.lines.includes(part) && q >= (c.bars[0] - 1) * bar && q < c.bars[1] * bar) return 'V' + (c.lines.indexOf(part) + 1);
  return part === doc.lead ? 'L' : 'H';
}
function staffCodes() {            // the vocal staves this song draws, top down; empty for every other song
  const sg = S.song, doc = S.doc;
  if (!sg || sg.harmonies !== 'together' || !doc) return [];
  const has = new Set();
  for (const p of Object.keys(doc.parts)) if (p.startsWith('vocals')) for (const n of doc.parts[p]) has.add(staffKey(p, n.q));
  return ['L', 'V3', 'V2', 'V1', 'H'].filter((c) => has.has(c));
}
function staffNotes(code) {        // the notes on one staff, each knowing the line it came from
  const out = [];
  for (const p of Object.keys(S.doc.parts)) if (p.startsWith('vocals')) for (const n of S.doc.parts[p]) if (staffKey(p, n.q) === code) out.push(Object.assign({}, n, { _part: p }));
  return out.sort((x, y) => x.q - y.q);
}
function staffSounds(code) {
  const m = S.staffMix[code] || {}, anySolo = S.mix.some((x) => x.solo);
  return anySolo ? !!m.solo : !m.mute;
}
function lineSounds(part, staff) {
  if (staff && S.staffMix && S.staffMix[staff]) return staffSounds(staff);
  // the M and S buttons work on the chart notes too
  const i = STEMS.findIndex((st) => groupOf(st.id) === stemOfPart(part));
  const anySolo = S.mix.some((m) => m.solo);
  if (i < 0 || !S.mix[i]) return !anySolo;
  return anySolo ? S.mix[i].solo : !S.mix[i].mute;
}
function playChartNote(when, len, what, part) {
  const c = S.ctx;
  if (!noteBus) { noteBus = c.createGain(); noteBus.gain.value = 0.5; noteBus.connect(c.destination); }
  const g = c.createGain(); g.connect(noteBus);
  let o;
  if (part === 'drums') {
    if (what === 'kick') {
      o = c.createOscillator(); o.frequency.setValueAtTime(140, when); o.frequency.exponentialRampToValueAtTime(45, when + 0.12);
      g.gain.setValueAtTime(0.9, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.25); len = 0.25;
    } else {
      if (!noiseBuf) { noiseBuf = c.createBuffer(1, 22050, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      o = c.createBufferSource(); o.buffer = noiseBuf;
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = what === 'hat' ? 7000 : 1500;
      o.connect(f); f.connect(g);
      len = what === 'hat' ? 0.06 : 0.18;
      g.gain.setValueAtTime(what === 'hat' ? 0.3 : 0.6, when); g.gain.exponentialRampToValueAtTime(0.001, when + len);
      o.start(when); o.stop(when + len + 0.02); noteVoices.push({ o, g, end: when + len }); return;
    }
  } else {
    // a soft, round "ooh": pure tones with a little of the octave and twelfth, a slow start, a gentle waver on held notes
    const f = 440 * Math.pow(2, (what + S.semis + S.cents / 100 - 69) / 12);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(3200, f * 5); lp.Q.value = 0.3;
    lp.connect(g);
    const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = 5.1;
    depth.gain.setValueAtTime(0, when); depth.gain.setValueAtTime(0, when + 0.3); depth.gain.linearRampToValueAtTime(9, when + 0.8);   // cents
    lfo.connect(depth);
    const oscs = [[1, 1], [2, 0.16], [3, 0.05], [1.003, 0.35]].map(([mult, amt]) => {
      const x = c.createOscillator(), a = c.createGain(); x.type = 'sine'; x.frequency.value = f * mult; a.gain.value = amt;
      depth.connect(x.detune); x.connect(a); a.connect(lp); return x;
    });
    oscs.push(lfo);
    len = Math.max(0.12, len - 0.04);
    const top = f < 200 ? 0.3 : 0.2;
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(top, when + 0.07);
    g.gain.setValueAtTime(top, when + len); g.gain.setTargetAtTime(0, when + len, 0.07);
    len += 0.35;
    oscs.forEach((x) => { x.start(when); x.stop(when + len + 0.02); });
    noteVoices.push({ o: { stop: (at) => oscs.forEach((x) => { try { x.stop(at); } catch (e) {} }) }, g, end: when + len });
    return;
  }
  o.connect(g); o.start(when); o.stop(when + len + 0.02);
  noteVoices.push({ o, g, end: when + len });
}
let chartLast = 0;
setInterval(() => {
  if (!S.playing || !S.notesOn || !S.chart || !S.ctx) return;
  const ev = S.chart, t = S.pos / S.sr, ahead = 0.2 * S.tempo;
  if (S.chartAt < 0 || t < chartLast - 0.05 || t > chartLast + 1) {      // just started, or jumped: pick up from here
    hushNotes();
    let i = 0; while (i < ev.length && ev[i][0] < t - 0.01) i++;
    S.chartAt = i;
  }
  chartLast = t;
  while (S.chartAt < ev.length && ev[S.chartAt][0] < t + ahead) {
    const e = ev[S.chartAt++];
    if (lineSounds(e[3], e[4])) playChartNote(S.ctx.currentTime + Math.max(0, e[0] - t) / S.tempo, (e[1] - e[0]) / S.tempo, e[2], e[3] === 'rap' ? 'drums' : e[3]);
  }
  const now = S.ctx.currentTime;
  if (noteVoices.length > 64) noteVoices = noteVoices.filter((v) => v.end > now);
}, 40);

/* ---------- controls ---------- */
$('play').addEventListener('click', () => pressPlay(false));
$('sheetPlay').addEventListener('click', () => pressPlay(false));
$('isoPlay').addEventListener('click', () => { $('isoPlay').blur(); pressPlay(false); });
$('evPlay').addEventListener('click', () => { $('evPlay').blur(); pressPlay(false); });
$('notesPlay').addEventListener('click', () => pressPlay(true));
$('toStart').addEventListener('click', () => seek(S.loop.on && S.loop.a != null ? S.loop.a : 0));
$('back5').addEventListener('click', () => seek(S.pos / S.sr - 5));
$('fwd5').addEventListener('click', () => seek(S.pos / S.sr + 5));

function updateLabels() {
  $('tempoNum').textContent = Math.round(S.tempo * 100) + '%';
  $('keyNum').textContent = (S.semis > 0 ? '+' : '') + S.semis;
  $('evTempoNum').textContent = Math.round(S.tempo * 100) + '%'; $('evKeyNum').textContent = (S.semis > 0 ? '+' : '') + S.semis;
  $('fineNum').textContent = 'A = ' + S.hz + ' Hz';      // HER ASK 11/16: tuning shown as the A, e.g. A = 432 Hz
  $('tempo').value = Math.round(S.tempo * 100); $('key').value = S.semis; $('fine').value = S.hz;
  const a = S.analysis;
  if (a) {
    $('keyName').textContent = noteName(a.key.root) + (a.key.mode === 'minor' ? ' minor' : ' major');
    $('bpm').textContent = Math.round(a.tempo * S.tempo) + ' bpm';
    $('hdrBpm').textContent = Math.round(a.tempo * S.tempo);
    $('hdrKey').textContent = noteName(a.key.root) + (a.key.mode === 'minor' ? ' min' : ' maj');
  }
  $('hdrExport').disabled = !S.song;
  updateSheetLinks();
}
function setTempo(v) { S.tempo = Math.max(0.25, Math.min(1.5, Math.round(v * 100) / 100)); sendParams(); updateLabels(); }
/* HER ASK 11/23: Evaluate has its own Speed and Key, the same settings as Modify Track; the chart redraws in that key and tempo */
$('evTempoDown').addEventListener('click', () => { $('evTempoDown').blur(); setTempo(S.tempo - 0.05); });
$('evTempoUp').addEventListener('click', () => { $('evTempoUp').blur(); setTempo(S.tempo + 0.05); });
$('evKeyDown').addEventListener('click', () => { $('evKeyDown').blur(); setKey(S.semis - 1); });
$('evKeyUp').addEventListener('click', () => { $('evKeyUp').blur(); setKey(S.semis + 1); });
$('evReset').addEventListener('click', () => { $('evReset').blur(); setKey(0); setTempo(1); });
$('evWarmup').addEventListener('change', () => {
  $('evWarmup').blur();
  const id = $('evWarmup').value;
  if (!id || id === $('songSelect').value) return;
  $('songSelect').value = id; $('songSelect').dispatchEvent(new Event('change'));
});
function setKey(v) { S.semis = Math.max(-12, Math.min(12, v)); sendParams(); updateLabels(); }
function setFine(hz) { S.hz = hz; S.cents = 1200 * Math.log2(hz / 440); sendParams(); updateLabels(); }      // the tuning: A in Hz, played as a shift in cents
$('tempo').addEventListener('input', (e) => setTempo(e.target.value / 100));
$('key').addEventListener('input', (e) => setKey(+e.target.value));
$('fine').addEventListener('input', (e) => setFine(+e.target.value));
$('tempoReset').addEventListener('click', () => setTempo(1));
$('keyReset').addEventListener('click', () => setKey(0));
$('fineReset').addEventListener('click', () => setFine(440));
$('fine432').addEventListener('click', () => setFine(432));
$('keyUp').addEventListener('click', () => setKey(S.semis + 1));
$('keyDown').addEventListener('click', () => setKey(S.semis - 1));

function updateLoopButtons() {
  const L = S.loop, ok = L.a != null && L.b != null && L.b > L.a;
  $('loopToggle').disabled = !ok; $('loopClear').disabled = L.a == null && L.b == null;
  $('loopToggle').textContent = ok && L.on ? 'Loop on' : 'Loop off';
  $('loopToggle').classList.toggle('on', ok && L.on);
}
function setLoop(a, b, on) {
  if (a != null && b != null && b < a) [a, b] = [b, a];
  S.loop = { a, b, on: on && a != null && b != null && b - a > 0.05 };
  sendLoop(); updateLoopButtons();
}
$('loopA').addEventListener('click', () => { const t = S.pos / S.sr; setLoop(t, S.loop.b != null && S.loop.b > t ? S.loop.b : null, true); });
$('loopB').addEventListener('click', () => { const t = S.pos / S.sr; if (S.loop.a != null && t > S.loop.a) setLoop(S.loop.a, t, true); });
$('loopToggle').addEventListener('click', () => setLoop(S.loop.a, S.loop.b, !S.loop.on));
$('loopClear').addEventListener('click', () => setLoop(null, null, false));

document.addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) && e.target.type !== 'range') return;
  if ($('player').hidden) return;
  if (e.code === 'Space') { e.preventDefault(); setPlaying(!S.playing); }
  else if (e.code === 'ArrowLeft') { e.preventDefault(); seek(S.pos / S.sr - 5); }
  else if (e.code === 'ArrowRight') { e.preventDefault(); seek(S.pos / S.sr + 5); }
  else if (e.key === 'l' || e.key === 'L') { if (!$('loopToggle').disabled) setLoop(S.loop.a, S.loop.b, !S.loop.on); }
});

function buildStems(base) {
  const box = $('stems');
  box.innerHTML = '';
  STEMS.forEach((st, i) => {
    const row = document.createElement('div');
    row.className = 'stem';
    row.innerHTML = '<input class="name" type="text" maxlength="40" spellcheck="false" title="Click to change this name. It changes on every page."><input type="range" min="0" max="150" value="100" aria-label="Volume"><button class="small">Mute</button><button class="small">Solo</button><a>Save</a><label class="bgTick" title="Tick the parts that play behind the singer on Demonstrate"><input type="checkbox"> Background</label><canvas class="stemwave" title="Click to jump. Drag across to loop that part."></canvas>';
    const nm = row.querySelector('.name');
    nm.value = st.name; nm.setAttribute('aria-label', 'Name of the ' + st.name + ' stem');
    nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') nm.blur(); if (e.key === 'Escape') { nm.value = st.name; nm.blur(); } e.stopPropagation(); });
    nm.addEventListener('change', () => renameStem(i, nm.value));
    const [vol, mute, solo, save] = [row.children[1], row.children[2], row.children[3], row.children[4]];
    vol.setAttribute('aria-label', st.name + ' volume');
    vol.addEventListener('input', () => { S.mix[i].vol = vol.value / 100; sendGains(); });
    mute.addEventListener('click', () => flipMix(i, 'mute'));
    solo.addEventListener('click', () => flipMix(i, 'solo'));
    save.href = st.url;
    save.download = (S.song ? S.song.title : 'song') + ' - ' + st.name + '.flac';
    const bgt = row.children[5].querySelector('input'); bgt.checked = !!S.bg[i];
    bgt.addEventListener('change', () => { S.bg[i] = bgt.checked; saveBackground(); });
    waveDrag(row.children[6]);
    box.appendChild(row);
  });
  // the same Mute and Solo buttons again, beside the sheet music
  const bar = $('lineMix');
  bar.innerHTML = '';
  STEMS.forEach((st, i) => {
    const g = document.createElement('span');
    g.className = 'linemix';
    g.innerHTML = '<span></span><button class="small" title="Mute">M</button><button class="small" title="Solo">S</button>';
    g.firstChild.textContent = st.name;
    g.children[1].setAttribute('aria-label', 'Mute ' + st.name); g.children[2].setAttribute('aria-label', 'Solo ' + st.name);
    g.children[1].addEventListener('click', () => flipMix(i, 'mute'));
    g.children[2].addEventListener('click', () => flipMix(i, 'solo'));
    bar.appendChild(g);
  });
}
/* HER ASK 11/16: a stem's name can be changed on Isolate (Guitar on Come With Me is a Vibraphone); the new name shows on every page */
async function renameStem(i, raw) {
  const st = STEMS[i], name = raw.replace(/\s+/g, ' ').trim().slice(0, 40), song = S.song;
  if (!st || !song) return;
  try {
    const r = await fetch('/api/songs/' + song.id + '/stem-name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: st.id, name }) });
    if (!r.ok) throw new Error((await r.json()).error || 'not saved');
  } catch (e) { say('That name could not be saved: ' + e.message); $('stems').querySelectorAll('.name')[i].value = st.name; return; }
  if (S.song !== song) return;
  st.name = name || st.default || st.name;
  const row = $('stems').children[i];
  row.querySelector('.name').value = st.name;
  row.querySelector('input[type=range]').setAttribute('aria-label', st.name + ' volume');
  row.querySelector('a').download = (song.title || 'song') + ' - ' + st.name + '.flac';
  const g = document.querySelectorAll('#lineMix .linemix:not(.staffmix)')[i];
  g.firstChild.textContent = st.name;
  g.children[1].setAttribute('aria-label', 'Mute ' + st.name); g.children[2].setAttribute('aria-label', 'Solo ' + st.name);
  fillLinePick(); fillCheckLines(); buildInstPicks();
}
/* the name a chart line goes by when its stem has been given a name of its own */
function renamedStems(group) { return STEMS.filter((st) => groupOf(st.id) === group && st.id !== 'other_rest' && st.default && st.name !== st.default).map((st) => st.name); }
/* each stem's wave on the Isolate page, with the same play line and loop as the big wave */
function drawStemWaves() {
  if (!S.stemPeaks) return;
  const cs = [...document.querySelectorAll('#stems canvas.stemwave')].map((c, i) => [c, i]);
  cs.push([$('evWave'), evStem()]);          // Evaluate shows the wave of the one line being checked
  cs.push([$('ntWave'), ntStem()]);          // Notate in Scroll view: the wave of what the chart shows
  const dur = S.len / S.sr || 1, L = drag.active ? drag.preview : S.loop, anySolo = S.mix.some((m) => m.solo);
  cs.forEach(([c, i]) => {
    const pk = i === -1 ? S.peaks : S.stemPeaks[i]; if (!pk || !c.clientWidth) return;
    const dpr = window.devicePixelRatio || 1;
    const key = i + '|' + Math.round(c.clientWidth * dpr) + '|' + S.sections.map((x) => x.t + x.label + (x.color || '')).join('|');
    if (!c._base || c._key !== key) {
      c._key = key;
      const b = document.createElement('canvas'), w = c.clientWidth, h = c.clientHeight;
      b.width = Math.round(w * dpr); b.height = Math.round(h * dpr);
      const g = b.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = css('--accent'); g.globalAlpha = 0.95;
      const n = pk.length, mid = h / 2, top = Math.max(0.02, ...pk), secs = S.sections;
      for (let x = 0; x < w; x++) {
        if (secs.length) {             // the sections made in Navigate colour the wave: verses one colour, intro and outro another, chorus another
          const t = (x / w) * dur; let k = -1; for (let j = 0; j < secs.length && secs[j].t <= t; j++) k = j;
          g.fillStyle = k < 0 ? WAVE_COLOURS.intro : waveColour(secs[k].label, secs[k]);
        }
        const a = Math.floor((x / w) * n), e = Math.max(a + 1, Math.floor(((x + 1) / w) * n));
        let v = 0; for (let k = a; k < e && k < n; k++) if (pk[k] > v) v = pk[k];
        const bar = Math.max(1, (v / top) * (h - 8));
        g.fillRect(x, mid - bar / 2, 1, bar);
      }
      c._base = b;
    }
    const { g, w, h } = fit(c);
    g.clearRect(0, 0, w, h);
    const m = S.mix[i], quiet = m && (m.mute || (anySolo && !m.solo));
    g.globalAlpha = quiet ? 0.3 : 1; g.drawImage(c._base, 0, 0, w, h); g.globalAlpha = 1;
    if (L && L.a != null) {
      const xa = (L.a / dur) * w, xb = L.b != null ? (L.b / dur) * w : xa;
      g.fillStyle = L.on || drag.active ? css('--loop') : css('--loop-off'); g.fillRect(xa, 0, Math.max(1, xb - xa), h);
    }
    g.fillStyle = css('--white'); g.fillRect((S.pos / S.sr / dur) * w - 1, 0, 2, h);
  });
}
function flipMix(i, what) {
  S.mix[i][what] = !S.mix[i][what];
  const id = STEMS[i] && STEMS[i].id;      // Lead or Harmonies set on Isolate: their staves follow
  for (const c of staffCodes()) if ((id === 'lead' && c === 'L') || (id === 'harmonies' && c !== 'L')) S.staffMix[c] = Object.assign(S.staffMix[c] || {}, { [what]: S.mix[i][what] });
  paintMix(); sendGains(); fillCheckLines(); updateSheetLinks();
}
function flipStaff(code, what) {
  const m = S.staffMix[code] = S.staffMix[code] || { mute: false, solo: false };
  m[what] = !m[what];
  const codes = staffCodes(), harm = codes.filter((c) => c !== 'L'), st = (c) => S.staffMix[c] || {};
  STEMS.forEach((s, i) => {                // the one recording plays while any of its staves is on
    if (s.id === 'lead') { S.mix[i].mute = !!st('L').mute; S.mix[i].solo = !!st('L').solo; }
    if (s.id === 'harmonies') { S.mix[i].mute = harm.every((c) => st(c).mute); S.mix[i].solo = harm.some((c) => st(c).solo); }
  });
  paintMix(); sendGains(); fillCheckLines(); updateSheetLinks();
}
function buildStaffMix() {
  const bar = $('lineMix');
  bar.querySelectorAll('.staffmix').forEach((x) => x.remove());
  const codes = staffCodes();
  STEMS.forEach((s, i) => { if (codes.length && (s.id === 'lead' || s.id === 'harmonies') && bar.children[i]) bar.children[i].hidden = true; });
  for (const c of codes.slice().reverse()) {
    S.staffMix[c] = S.staffMix[c] || { mute: false, solo: false };
    const g = document.createElement('span');
    g.className = 'linemix staffmix'; g.dataset.staff = c;
    g.innerHTML = '<span></span><button class="small" title="Mute">M</button><button class="small" title="Solo">S</button>';
    g.firstChild.textContent = c;
    g.children[1].setAttribute('aria-label', 'Mute ' + c); g.children[2].setAttribute('aria-label', 'Solo ' + c);
    g.children[1].addEventListener('click', () => flipStaff(c, 'mute'));
    g.children[2].addEventListener('click', () => flipStaff(c, 'solo'));
    bar.prepend(g);
  }
  paintMix();
}
/* the wave over the Notate scroll: One line shows that line's stem, the lead sheet the lead's, the full score the whole mix (-1) */
function ntStem() {
  if (sheetKind === 'full') return -1;
  const part = sheetKind === 'one' ? $('linePick').value : (S.doc && S.doc.lead) || 'vocals', g = stemOfPart(part || 'vocals');
  const i = STEMS.findIndex((st) => groupOf(st.id) === g);
  return i < 0 ? -1 : i;
}
S.view = 'page'; try { S.view = localStorage.getItem('view') === 'scroll' ? 'scroll' : 'page'; } catch (e) {}
function applyView() {      // HER ASK 11/16: Notate has a Page or Scroll view; Evaluate is always the scroll
  const scroll = S.section === 'evaluate' || (S.section === 'notate' && S.view === 'scroll');
  $('pages').classList.toggle('scroll', scroll);
  $('ntWave').hidden = !(S.section === 'notate' && S.view === 'scroll');
  $('viewMode').value = S.view;
  if ($('ntWave').hidden === false) $('ntWave')._key = '';
}
$('viewMode').addEventListener('change', () => {
  S.view = $('viewMode').value; $('viewMode').blur();
  try { localStorage.setItem('view', S.view); } catch (e) {}
  applyView(); updateSheetLinks();
});
waveDrag($('ntWave'), true);
function evStem() { const v = $('scLine').value || '', g = v.startsWith('@') ? (v === '@L' ? 'lead' : 'harmonies') : stemOfPart(v.split(',')[0]); return STEMS.findIndex((st) => groupOf(st.id) === g); }
/* HER RULE 11/15: an instrument that is not in the chart is hidden. A stem whose line of the chart holds no notes is not shown
   on Isolate or beside the sheet music. Stems that have no line of their own (Other sounds) stay. */
/* HER LAYOUT 11/16: Instrumentation is copied from the stems. Untick one to leave its lines off the chart (the sound stays). */
function buildInstPicks() {
  const box = $('instPicks');
  box.innerHTML = '';
  const rows = document.querySelectorAll('#stems .stem');
  STEMS.forEach((st, i) => {
    if (rows[i] && rows[i].hidden) return;                      // not in the chart
    if (!partsOfStem(st.id).length && st.id !== 'harmonies' && st.id !== 'lead') return;      // no line of its own (Other sounds)
    const l = document.createElement('label'), c = document.createElement('input');
    c.type = 'checkbox'; c.checked = S.shown[i] !== false;
    c.addEventListener('change', () => { S.shown[i] = c.checked; updateSheetLinks(); });
    l.append(c, ' ' + st.name); box.appendChild(l);
  });
}
function hideUnused() {
  if (!S.doc) return;
  const rows = document.querySelectorAll('#stems .stem'), groups = document.querySelectorAll('#lineMix .linemix:not(.staffmix)');
  STEMS.forEach((st, i) => {
    const parts = partsOfStem(st.id), empty = parts.length > 0 && parts.every((p) => !(S.doc.parts[p] || []).length);
    if (rows[i]) rows[i].hidden = empty;
    if (groups[i]) groups[i].hidden = empty || (staffCodes().length > 0 && (st.id === 'lead' || st.id === 'harmonies'));
  });
  buildInstPicks();
}
/* ---------- page settings on Navigate: paper size, title, subtitle, lyricist, composer ---------- */
const PG = ['pgSize', 'pgTitle', 'pgSubtitle', 'pgLyricist', 'pgLyricist2', 'pgComposer', 'pgComposer2'];
/* HER ASK 11/16: once a song is chosen, the songs menu moves into the header, left of Navigate; the Songs card
   (Page settings, Delete this song) shows only on Navigate, or while a new song's details are being filled in */
function placeSongMenu() {
  const chosen = !!$('songSelect').value, slot = $('hdrSongSlot');
  // HER ASK 11/27: the songs list sits on Navigate, across from Page settings and above Delete this song
  const home = chosen ? $('navSongSlot') : $('songsRow');
  if ($('songSelect').parentElement !== home) home.prepend($('songSelect'));
  const sg = S.songs && S.songs.find((x) => x.id === $('songSelect').value);
  if ($('evWarmup')) $('evWarmup').value = sg && sg.warmup ? sg.id : '';
  $('hdrTitle').textContent = sg ? sg.title : 'Choose a song';
  $('songsHead').hidden = chosen; $('songsRow').hidden = chosen;
  $('songCard').hidden = S.section !== 'navigate' && $('newSong').hidden && chosen;
  headerHeight();
}
new MutationObserver(placeSongMenu).observe($('newSong'), { attributes: true, attributeFilter: ['hidden'] });
function showPage() {
  const pg = (S.song && S.song.page) || {};
  $('pgSize').value = pg.size === 'A4' ? 'A4' : 'Letter'; $('pgTitle').value = pg.title || (S.song ? S.song.title : '');
  $('pageBox').hidden = !S.song; $('songDelete').disabled = !S.song;
  $('pgSubtitle').value = pg.subtitle || ''; $('pgLyricist').value = pg.lyricist || ''; $('pgComposer').value = pg.composer || ''; $('pgLyricist2').value = pg.lyricist2 || ''; $('pgComposer2').value = pg.composer2 || ''; $('pgSaved').textContent = '';
}
async function savePage() {
  if (!S.song) return;
  const song = S.song, body = { size: $('pgSize').value, title: $('pgTitle').value, subtitle: $('pgSubtitle').value, lyricist: $('pgLyricist').value, composer: $('pgComposer').value, lyricist2: $('pgLyricist2').value, composer2: $('pgComposer2').value };
  try {
    const r = await fetch('/api/songs/' + song.id + '/page', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'not saved');
    song.page = j.page; $('pgSaved').textContent = 'Saved. The chart is drawn again with it.';
    if (S.song === song) { sheetShown = ''; updateSheetLinks(); }
  } catch (e) { $('pgSaved').textContent = 'The page settings were not saved.'; }
}
PG.forEach((id) => $(id).addEventListener('change', savePage));
waveDrag($('evWave'), true);
/* delete a song: asked first, and the folder goes to the Trash, so it can be put back */
$('songDelete').addEventListener('click', () => { $('songDelete').blur(); if (!S.song) return; $('delName').textContent = S.song.title; $('delAsk').showModal(); });
$('delNo').addEventListener('click', () => $('delAsk').close());
$('delYes').addEventListener('click', async () => {
  $('delAsk').close();
  if (!S.song) return;
  try {
    const r = await fetch('/api/songs/' + S.song.id + '/delete', { method: 'POST' }), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'The song could not be deleted.');
    location.reload();
  } catch (e) { status(String(e.message || e), true); }
});
function paintMix() {
  const rows = document.querySelectorAll('#stems .stem'), groups = document.querySelectorAll('#lineMix .linemix:not(.staffmix)');
  S.mix.forEach((m, i) => {
    if (rows[i]) { rows[i].children[2].classList.toggle('on', m.mute); rows[i].children[3].classList.toggle('on', m.solo); }
    if (groups[i]) { groups[i].children[1].classList.toggle('on', m.mute); groups[i].children[2].classList.toggle('on', m.solo); }
  });
  document.querySelectorAll('#lineMix .staffmix').forEach((g) => {
    const m = (S.staffMix || {})[g.dataset.staff] || {};
    g.children[1].classList.toggle('on', !!m.mute); g.children[2].classList.toggle('on', !!m.solo);
  });
}

/* ---------- changing the notes by hand, right on the chart ---------- */
const E = { sel: null, undo: [], redo: [], clip: null, dirty: {}, saving: false, timer: null, stale: false, pend: {}, wording: false };
const SC = { on: false, stream: null, src: null, an: null, buf: null, samples: [], timer: null, part: null, result: null, heard: 0, began: 0, last: -1 };
function say(t) { $('editSaved').textContent = t; }
const NAT = [0, 2, 4, 5, 7, 9, 11];
function diatOf(m) { const sp = S.edit.spell[mod12(m)]; return (Math.floor(m / 12) - 1) * 7 + sp[0]; }       // letter steps: octave x 7 + letter
function keyPitch(d) {            // the note the key signature gives for that line or space
  const L = ((d % 7) + 7) % 7, f = S.edit.fifths;
  const sharps = [3, 0, 4, 1, 5, 2, 6].slice(0, Math.max(0, f)), flats = [6, 2, 5, 1, 4, 0, 3].slice(0, Math.max(0, -f));
  return NAT[L] + 12 * (Math.floor(d / 7) + 1) + (sharps.includes(L) ? 1 : 0) - (flats.includes(L) ? 1 : 0);
}
function pitchName(m) { const sp = S.edit.spell[mod12(m)]; return 'CDEFGAB'[sp[0]] + (sp[1] > 0 ? '♯' : sp[1] < 0 ? '♭' : '') + (Math.floor(m / 12) - 1); }
function partNotes(part) { return (S.doc.parts[part] = S.doc.parts[part] || []); }
function partWords(part) {
  let ly = S.doc.lyrics || (S.doc.lyrics = {});
  if (Object.keys(ly).length && !Object.keys(ly).some((k) => k.startsWith('vocals'))) ly = S.doc.lyrics = { vocals: ly };
  return (ly[part] = ly[part] || {});
}
function pitchesOf(n) { return Array.isArray(n.p) ? n.p : [n.p]; }
function staffSegs(st) { return sheetCursor.filter((c) => c[1] === st.page && c[5] >= st.q0 - 0.01 && c[5] < st.q1).map((c) => [c[5], c[2]]).sort((a, b) => a[0] - b[0]); }
function xOfQ(st, q) {            // where a moment in the song sits across the page, on this staff
  const sg = staffSegs(st);
  if (!sg.length) return st.x0 + (st.x1 - st.x0) * (q - st.q0) / (st.q1 - st.q0);
  if (q <= sg[0][0]) return sg[0][1];
  for (let i = 0; i < sg.length; i++) {
    const a = sg[i], b = sg[i + 1] || [st.q1, st.x1];
    if (q < b[0]) return a[1] + (b[1] - a[1]) * (q - a[0]) / (b[0] - a[0]);
  }
  return st.x1;
}
function yOfPitch(st, m) { return st.y0 + (S.edit.tops[st.part] - diatOf(m)) * (st.y1 - st.y0) / 8; }
function selNote() {
  if (!E.sel || !S.doc) return null;
  const list = partNotes(E.sel.part), i = list.findIndex((n) => near(n.q, E.sel.q));
  return i < 0 ? null : { list, i, n: list[i] };
}
/* several notes picked at once: from the cursor (E.sel.q) to E.sel.end, the start of the last note or rest picked */
function slotEnd(part, q) { const n = noteAt(partNotes(part), q); return n ? n.q + n.d : Math.min(S.edit.total, (Math.floor(q / S.edit.step) + 1) * S.edit.step); }
function selRange() {              // [from, to) in the song, for the one note or the many
  if (!E.sel) return null;
  return { a: E.sel.q, b: slotEnd(E.sel.part, E.sel.end != null ? E.sel.end : E.sel.q), many: E.sel.end != null && E.sel.end > E.sel.q };
}
function rangeNotes() { const r = selRange(); return r ? partNotes(E.sel.part).filter((n) => n.q >= r.a && n.q < r.b) : []; }
function paintRange() {
  document.querySelectorAll('.pagewrap .selr').forEach((b) => b.remove());
  const r = selRange();
  if (!r || !r.many || S.edit.tops[E.sel.part] == null) return false;
  const wraps = document.querySelectorAll('.pagewrap');
  for (const st of S.edit.staves) {
    if (st.part !== E.sel.part || st.q0 >= r.b || st.q1 <= r.a || !wraps[st.page]) continue;
    const h = st.y1 - st.y0, x0 = xOfQ(st, Math.max(r.a, st.q0)) - 0.005, x1 = r.b >= st.q1 ? st.x1 : xOfQ(st, r.b) - 0.004;
    const b = document.createElement('div'); b.className = 'sel selr'; b.style.display = 'block';
    b.style.left = (x0 * 100) + '%'; b.style.width = (Math.max(0.01, x1 - x0) * 100) + '%';
    b.style.top = ((st.y0 - h * 0.55) * 100) + '%'; b.style.height = (h * 2.1 * 100) + '%';
    wraps[st.page].insertBefore(b, wraps[st.page].lastChild);
  }
  return true;
}
function staffOf(part, q) { return S.edit.staves.find((x) => x.part === part && q >= x.q0 && q < x.q1); }
function topStaff(q) { return S.edit.staves.filter((x) => q >= x.q0 && q < x.q1).sort((a, b) => a.page - b.page || a.y0 - b.y0)[0]; }      // chord names sit over the top line
function noteBox(el, st, q, m) {   // put a box over one note on the page
  const h = (st.y1 - st.y0) / 4 * 1.7, y = m == null ? (st.y0 + st.y1) / 2 : yOfPitch(st, m);
  el.style.left = ((xOfQ(st, q) - 0.005) * 100) + '%'; el.style.width = '2.6%';
  el.style.top = ((y - h / 2) * 100) + '%'; el.style.height = (h * 100) + '%';
}
function paintChecks() {           // HER ASK 11/18: no bubbles. A right note gets a green note head; a wrong one gets ONE red note head where it was sung (higher or lower, early or late). Not heard: no mark.
  const R = SC.result; if (!R || (!R.part.startsWith('@') && !R.part.includes(',') && S.edit.tops[R.part] == null)) return;
  const wraps = document.querySelectorAll('.pagewrap'), t = S.edit.t;
  for (const g of R.notes) {
    if (g.grade === 'none') continue;
    const n = g.notes.find((x) => pitchesOf(x).includes(g.pm)) || g.notes[0];
    const st = staffOf(R.part === '@H' ? 'harmonies' : R.part.includes(',') ? 'band' : n._part || R.part, g.q); if (!st || !wraps[st.page]) continue;
    let q = g.q, m = g.pm + t;
    if (g.grade === 'bad') {
      if (g.pitchOff) m = Math.round(g.pm + g.off) + t;
      if (g.timing && g.dt != null && S.doc) { const sec16 = timeOfQ(S.doc, g.q + 1) - timeOfQ(S.doc, g.q); if (sec16 > 0) q = Math.min(st.q1 - 0.01, Math.max(st.q0, g.q + g.dt / sec16)); }
    }
    const d = document.createElement('div'), sp = (st.y1 - st.y0) / 4;
    d.className = 'chk ' + g.grade;
    const im = wraps[st.page].querySelector('img'), asp = im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : 1.3;
    d.style.left = ((xOfQ(st, q) + sp * asp * NH_DX) * 100) + '%'; d.style.top = (yOfPitch(st, m) * 100) + '%'; d.style.height = (sp * 100) + '%';
    d.title = g.grade === 'ok' ? 'In tune, on time' : [g.pitchOff ? (g.off > 0 ? 'sung high' : 'sung low') : '', g.timing].filter(Boolean).join(', ');
    wraps[st.page].insertBefore(d, wraps[st.page].lastChild);
  }
}
const NH_DX = 0.65;                // the note head's middle sits this many staff spaces right of the note's start
function paintPending() {          // a word just typed shows under its note at once, until the page is redrawn with it
  const wraps = document.querySelectorAll('.pagewrap');
  for (const k of Object.keys(E.pend)) {
    const part = k.split(':')[0], q = +k.split(':')[1], text = part === 'text', chord = part === 'chord' || text, mark = part === 'mark', st = chord || mark ? topStaff(q) : staffOf(part, q);
    if (!st || !wraps[st.page]) continue;
    const d = document.createElement('div'); d.className = mark ? 'pw ch mk' : text ? 'pw ch tx' : chord ? 'pw ch' : 'pw'; d.textContent = E.pend[k];
    d.style.left = (xOfQ(st, q) * 100) + '%'; d.style.top = ((mark ? st.y0 - (st.y1 - st.y0) * 2.1 : chord ? st.y0 - (st.y1 - st.y0) * 1.25 : st.y1 + (st.y1 - st.y0) * 0.6) * 100) + '%';
    wraps[st.page].insertBefore(d, wraps[st.page].lastChild);
  }
}
function placeWordBox(w) {         // the word box sits in the chart, under the note it belongs to
  const box = $('edWord');
  if (!w) { box.hidden = true; return; }
  const r = w.wrap.getBoundingClientRect(), h = w.st.y1 - w.st.y0;
  box.hidden = false;
  box.style.left = (window.scrollX + r.left + xOfQ(w.st, w.q) * r.width - 44) + 'px';
  box.style.top = (window.scrollY + r.top + (w.st.y1 + h * 0.55) * r.height) + 'px';
}
function paintSel() {
  document.querySelectorAll('.pagewrap .sel').forEach((b) => { b.style.display = 'none'; b.classList.remove('ghost'); });
  document.querySelectorAll('.pagewrap .selr, .pagewrap .chk, .pagewrap .pw').forEach((b) => b.remove());
  if (!S.edit || !S.doc) { placeWordBox(null); $('edChord').hidden = true; return; }
  paintChecks(); paintPending();
  $('edChordBtn').disabled = !E.sel; $('edFind').disabled = !E.sel; $('edMarkBtn').disabled = !E.sel; $('edRit').disabled = !E.sel;
  $('edTrip').disabled = !selNote() || isMany(); $('edQuad').disabled = !selNote() || isMany(); $('edRep').disabled = !E.sel;
  if (!E.sel || isMany()) { placeChordBox(); placeMarkBox(); }
  const f = selNote();
  const many = E.sel && E.sel.end != null && E.sel.end > E.sel.q, some = many ? rangeNotes().length > 0 : !!f;
  $('edTie').disabled = !f || many;
  const dh = !E.sel && E.drum ? noteAt(partNotes('drums'), E.drum.q) : null;
  $('edRoll').disabled = !(dh || (f && !many && !f.n.t)); $('edRoll').classList.toggle('on', !!(dh ? dh.roll : f && f.n.roll));
  $('edUndo').disabled = !E.undo.length;
  document.querySelectorAll('#colours button').forEach((b) => (b.disabled = !some));
  if (dh) {
    const st = staffOf('drums', dh.q), wrap = st && document.querySelectorAll('.pagewrap')[st.page], b = wrap && wrap.querySelector('.sel');
    if (b) { b.style.display = 'block'; noteBox(b, st, dh.q, null); b.style.top = ((st.y0 - (st.y1 - st.y0) * 0.45) * 100) + '%'; b.style.height = ((st.y1 - st.y0) * 1.9 * 100) + '%'; }
    const names = { kick: 'Kick', snare: 'Snare', hat: 'Hi-hat' }, bq = dh.q % S.edit.bar;
    $('editWhat').textContent = (dh.k || []).map((k) => names[k] || k).join(' and ') + ', bar ' + shownBar(Math.floor(dh.q / S.edit.bar)) + ' beat ' + (Math.floor(bq / 4) + 1) + (dh.roll ? ', a roll. Press Roll to take it away.' : '. Press Roll to make it a roll.');
    placeWordBox(null); return;
  }
  if (!E.sel) { $('editWhat').textContent = 'Click a note to pick it.'; placeWordBox(null); return; }
  const n = f ? f.n : { q: E.sel.q, d: 0 }, m = f ? E.sel.p + S.edit.t : 0, bar = shownBar(Math.floor(n.q / S.edit.bar)), beat = (n.q % S.edit.bar) / 4 + 1, beats = n.d / 4;
  $('editWhat').textContent = f ? pitchName(m) + ', bar ' + bar + ' beat ' + beat + ', ' + (n.t ? 'in a group of ' + n.t[0] : (LENGTHS[n.d] || beats + (beats === 1 ? ' beat' : ' beats'))) + (n.roll ? ', rolled' : '') + (n.tie ? ', tied to the next note' : '') : 'Rest, bar ' + bar + ' beat ' + beat + '. Type A to G to write a note here.';
  const rp = repOf(E.sel.q);
  $('wordLineBox').hidden = !rp;
  if (rp) {
    if ($('wordLine').options.length !== rp.times) { $('wordLine').innerHTML = ''; for (let k = 0; k < rp.times; k++) { const o = document.createElement('option'); o.value = k; o.textContent = (k + 1) + (k ? ' (time ' + (k + 1) + ')' : ''); $('wordLine').appendChild(o); } }
    $('wordLine').value = String(Math.min(E.verse || 0, rp.times - 1));
  }
  if (document.activeElement !== $('edWord')) $('edWord').value = (partWords(E.sel.part)[wordKey(n.q)] || {}).t || '';
  if (many) {
    const r = selRange(), k = rangeNotes().length, b0 = shownBar(Math.floor(r.a / S.edit.bar)), b1 = shownBar(Math.floor((r.b - 1) / S.edit.bar));
    $('editWhat').textContent = k + (k === 1 ? ' note' : ' notes') + ' picked, ' + (b0 === b1 ? 'bar ' + b0 : 'bars ' + b0 + ' to ' + b1);
    paintRange(); placeWordBox(null); return;
  }
  const st = staffOf(E.sel.part, n.q);
  if (!st || S.edit.tops[st.part] == null) { placeWordBox(null); return; }
  const wrap = document.querySelectorAll('.pagewrap')[st.page], b = wrap && wrap.querySelector('.sel');
  if (!b) { placeWordBox(null); return; }
  b.style.display = 'block'; noteBox(b, st, n.q, f ? m : null);
  if (f && E.stale) { b.classList.add('ghost'); b.style.setProperty('--ghost', n.c || '#1A1A1A'); }      // the change shows at once, before the page is redrawn
  placeWordBox(E.wording && f ? { wrap, st, q: n.q } : null);
  placeChordBox(); placeMarkBox();
}
const LENGTHS = { 0.25: 'a 64th note', 0.5: 'a 32nd note', 0.75: 'a dotted 32nd note', 1: 'a 16th note', 1.5: 'a dotted 16th note', 2: 'an eighth note', 3: 'a dotted eighth note', 4: 'a quarter note', 6: 'a dotted quarter note', 8: 'a half note', 12: 'a dotted half note', 16: 'a whole note' };
function placeMarkBox() {          // the form marker box sits over the top line, at the start of the bar picked
  const box = $('edMark'), q = E.marking && E.sel ? Math.floor(E.sel.q / S.edit.bar) * S.edit.bar : 0;
  const ts = E.marking && E.sel ? topStaff(q) : null, wrap = ts && document.querySelectorAll('.pagewrap')[ts.page];
  if (!wrap) { box.hidden = true; return; }
  const r = wrap.getBoundingClientRect(), h = ts.y1 - ts.y0;
  box.hidden = false;
  box.style.left = (window.scrollX + r.left + xOfQ(ts, q) * r.width - 20) + 'px';
  box.style.top = (window.scrollY + r.top + (ts.y0 - h * 1.6) * r.height - 30) + 'px';
}
function placeChordBox() {         // the chord box sits in the chart, over the top line, above the spot picked
  const box = $('edChord'), ts = E.chording && E.sel ? topStaff(E.sel.q) : null, wrap = ts && document.querySelectorAll('.pagewrap')[ts.page];
  if (!wrap) { box.hidden = true; return; }
  const r = wrap.getBoundingClientRect(), h = ts.y1 - ts.y0;
  box.hidden = false;
  box.style.left = (window.scrollX + r.left + xOfQ(ts, E.sel.q) * r.width - 30) + 'px';
  box.style.top = (window.scrollY + r.top + (ts.y0 - h * 0.75) * r.height - 30) + 'px';
}
function cleanTies(part) {         // a tie only stands while the same note comes right after it, and a tied note carries no word
  const list = partNotes(part), words = partWords(part);
  list.forEach((n, i) => {
    const nx = list[i + 1];
    if (!n.tie) return;
    if (nx && near(nx.q, n.q + n.d) && samePitches(n, nx)) { delete words[String(nx.q)]; delete E.pend[part + ':' + nx.q]; }
    else delete n.tie;
  });
}
function remember(part) { E.redo = []; E.undo.push({ part, notes: JSON.stringify(partNotes(part)), words: JSON.stringify(partWords(part)), chords: JSON.stringify(S.doc.chords || []), texts: JSON.stringify(S.doc.texts || []), sel: E.sel && { ...E.sel } }); if (E.undo.length > 200) E.undo.shift(); }
function changed(part) {
  cleanTies(part);
  E.dirty[part] = true; E.stale = true;
  $('editSaved').textContent = 'Saving';
  paintSel();
  clearTimeout(E.timer); E.timer = setTimeout(saveEdits, 450);
}
async function saveEdits() {
  if (E.saving) { E.timer = setTimeout(saveEdits, 300); return; }
  const parts = Object.keys(E.dirty); if (!parts.length || !S.song) return;
  E.saving = true; E.dirty = {};
  let ok = true;
  if (E.textsDirty) {
    E.textsDirty = false;
    try {
      const r = await fetch('/api/songs/' + S.song.id + '/texts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S.doc.texts || []) });
      if (!r.ok) throw new Error((await r.json()).error || 'That could not be saved.');
    } catch (e) { ok = false; $('editSaved').textContent = String(e.message || e); }
  }
  if (E.chordsDirty) {
    E.chordsDirty = false;
    try {
      const r = await fetch('/api/songs/' + S.song.id + '/chords', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S.doc.chords || []) });
      if (!r.ok) throw new Error((await r.json()).error || 'Those chords could not be saved.');
    } catch (e) { ok = false; $('editSaved').textContent = String(e.message || e); }
  }
  for (const part of parts) {
    try {
      const r = await fetch('/api/songs/' + S.song.id + '/part', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ part, notes: partNotes(part), lyrics: partWords(part) }) });
      if (!r.ok) throw new Error((await r.json()).error || 'That change could not be saved.');
    } catch (e) { ok = false; $('editSaved').textContent = String(e.message || e); }
  }
  E.saving = false;
  if (ok) { $('editSaved').textContent = 'Saved. Redrawing the page'; sheetShown = ''; await showSheet(); if (!Object.keys(E.dirty).length) { $('editSaved').textContent = 'Saved'; E.stale = false; E.pend = {}; paintSel(); } }
}
function hear(m) { if (S.ctx && !S.playing) { S.ctx.resume(); playChartNote(S.ctx.currentTime + 0.01, 0.45, m - S.edit.t, 'vocals'); } }
function editClick(wrap, page, ev) {
  return false;                     // HER RULE 11/16: no note editing here; the notes are copied from Noteflight
  if (!S.edit || !S.doc) return false;
  E.ins = null;
  const r = wrap.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
  let st = null, best = Infinity;
  for (const c of S.edit.staves) {
    if (c.page !== page || x < c.x0 - 0.01 || x > c.x1 + 0.01) continue;
    const h = c.y1 - c.y0, d = y < c.y0 ? c.y0 - y : y > c.y1 ? y - c.y1 : 0;
    if (d < h * 1.1 && d < best) { best = d; st = c; }
  }
  if (!st) return false;
  if (st.part === 'band') {
    say('Vibraphone and the other instruments share this staff. To change one of their notes, choose One line.');
    return true;
  }
  if (st.part === 'harmonies') {                // the harmonies share one staff here; each line is changed by itself in One line
    say('The harmonies share this staff. To change a harmony note, choose One line and pick that voice.');
    return true;
  }
  E.drum = null;
  if (S.edit.tops[st.part] == null) {           // the drum line: a click picks the nearest hit, so it can be made a roll
    let hit = null, hd = Infinity;
    for (const h of partNotes('drums')) { if (h.q < st.q0 || h.q >= st.q1) continue; const d = Math.abs(xOfQ(st, h.q) + 0.006 - x); if (d < hd) { hd = d; hit = h; } }
    E.sel = null; E.drum = hit ? { q: hit.q } : null; paintSel();
    if (!hit) $('editWhat').textContent = 'No drum hit there. On the drum line, click a hit, then press Roll.';
    return true;
  }
  const step = S.edit.step, t = S.edit.t;
  let q = st.q0, bd = Infinity;
  for (let g = st.q0; g < st.q1; g += step) { const d = Math.abs(xOfQ(st, g) + 0.006 - x); if (d < bd) { bd = d; q = g; } }
  const dClick = Math.round(S.edit.tops[st.part] - (y - st.y0) / ((st.y1 - st.y0) / 8));
  const list = partNotes(st.part), n = list.find((v) => v.q <= q && q < v.q + v.d);
  if (ev.shiftKey && E.sel && E.sel.part === st.part) {      // Shift + click: everything from the cursor to here is picked
    const at = n ? n.q : q, end = E.sel.end != null ? E.sel.end : E.sel.q;
    if (at >= E.sel.q) E.sel.end = at;
    else { const first = noteAt(list, at); E.sel = { part: st.part, q: at, p: first ? pitchesOf(first)[pitchesOf(first).length - 1] : null, end }; }
    paintSel(); return true;
  }
  if (!SC.on && [...$('scLine').options].some((o) => o.value === st.part)) $('scLine').value = st.part;
  if (n) {
    const ps = pitchesOf(n);
    let near = ps[0]; for (const p of ps) if (Math.abs(diatOf(p + t) - dClick) < Math.abs(diatOf(near + t) - dClick)) near = p;
    E.sel = { part: st.part, q: n.q, p: near }; hear(near + t); paintSel();
    return true;
  }
  E.sel = { part: st.part, q, p: null }; paintSel();
  return true;
}
function stepFrom(m, dir, half) {  // the next note up or down: a step in the key, or a half step
  if (half) return m + dir;
  const d = diatOf(m);
  return dir > 0 ? (keyPitch(d) > m ? keyPitch(d) : keyPitch(d + 1)) : (keyPitch(d) < m ? keyPitch(d) : keyPitch(d - 1));
}
function edMany(move) {            // the same change on every note picked
  const ns = rangeNotes(), t = S.edit.t;
  if (!ns.length) return true;
  const out = ns.map((n) => pitchesOf(n).map((p) => move(p + t) - t));
  if (out.some((ps) => ps.some((p) => p < 0 || p > 127))) return true;
  remember(E.sel.part);
  ns.forEach((n, i) => { const ps = [...new Set(out[i])].sort((a, b) => a - b); n.p = ps.length === 1 ? ps[0] : ps; });
  if (E.sel.p != null) E.sel.p = move(E.sel.p + t) - t;
  const first = ns[0]; hear(pitchesOf(first)[pitchesOf(first).length - 1] + t);
  changed(E.sel.part); return true;
}
function isMany() { return !!(E.sel && E.sel.end != null && E.sel.end > E.sel.q); }
function edPitch(dir, half) {
  if (isMany()) { edMany((m) => stepFrom(m, dir, half)); return; }
  const f = selNote(); if (!f) return;
  const t = S.edit.t, m = E.sel.p + t;
  const to = stepFrom(m, dir, half);
  const ps = pitchesOf(f.n);
  if (to - t < 0 || to - t > 127 || ps.includes(to - t)) return;
  remember(E.sel.part);
  const out = ps.map((p) => (p === E.sel.p ? to - t : p)).sort((a, b) => a - b);
  f.n.p = out.length === 1 ? out[0] : out;
  E.sel.p = to - t; hear(to); changed(E.sel.part);
}
/* ----- the computer keyboard, with Noteflight's keys ----- */
/* ---------- repeats: bars written once with repeat signs, played several times, one line of words for each time ---------- */
function repOf(q) { const b = Math.floor(q / S.edit.bar + 1e-6); return (S.doc.repeats || []).find((r) => r.a <= b && b < r.a + r.n) || null; }
function shownBar(b) {             // the bar number as printed: bars folded away by a repeat are not counted
  let gone = 0;
  for (const r of S.doc.repeats || []) gone += Math.max(0, Math.min(b, r.a + r.n * r.times) - (r.a + r.n));
  return b - gone + 1;
}
function wordKey(q) {              // where a word is filed: its note, on the line of words picked (the 2nd line is the 2nd time through)
  const r = repOf(q), k = r ? Math.min(E.verse || 0, r.times - 1) : 0;
  return String(R4(q + (r ? k * r.n * S.edit.bar : 0)));
}
function noteAt(list, q) { return list.find((v) => near(v.q, q)); }
function groupAt(part, q) {        // the triplet or other group that covers this spot: [how many, where it starts, how long it is]
  const n = partNotes(part).find((v) => v.t && q >= v.t[1] - 1e-3 && q < v.t[1] + v.t[2] - 1e-3);
  return n ? n.t : null;
}
function slotIn(g, q) { return Math.max(0, Math.min(g[0] - 1, Math.round((q - g[1]) * g[0] / g[2]))); }       // which place in the group
function slotQ(g, k) { return k >= g[0] ? g[1] + g[2] : R4(g[1] + k * g[2] / g[0]); }
function showSel() {
  paintSel();
  const b = [...document.querySelectorAll('.pagewrap .sel')].find((x) => x.style.display === 'block');
  if (!b) return;
  const r = b.getBoundingClientRect(), barH = $('sheetBar').getBoundingClientRect().bottom;
  if (r.top < barH + 60 || r.bottom > window.innerHeight - 60) window.scrollBy({ top: r.top - (barH + window.innerHeight) / 2, behavior: 'smooth' });
}
function nextSlot(part, q, dir) {  // the note or rest after or before this one; null at either end of the song
  const list = partNotes(part), step = S.edit.step, here = noteAt(list, q);
  let to;
  const g = groupAt(part, q);
  if (dir > 0) {
    if (g) to = slotQ(g, slotIn(g, q) + 1);          // inside a triplet: one place at a time, notes and rests alike
    else {
      const c = here ? R4(here.q + here.d) : (Math.floor(q / step + 1e-6) + 1) * step, nn = list.find((v) => v.q > q + 1e-3);
      to = nn && nn.q <= c + 1e-3 ? nn.q : c;
    }
    if (to >= S.edit.total) return null;
  } else {
    if (g && slotIn(g, q) > 0) to = slotQ(g, slotIn(g, q) - 1);
    else {
      const c = (Math.ceil(q / step - 1e-6) - 1) * step, pn = [...list].reverse().find((v) => v.q < q - 1e-3);
      to = pn && pn.q + pn.d > c + 1e-3 ? pn.q : c;
      const gb = to >= 0 ? groupAt(part, to) : null;
      if (gb) to = slotQ(gb, gb[0] - 1);              // coming back into a triplet: its last place
    }
    if (to < 0) return null;
  }
  return to;
}
function edExtend(dir) {           // Shift + left and right: the right side of what is picked grows or shrinks
  if (!E.sel) return;
  const end = E.sel.end != null ? E.sel.end : E.sel.q;
  if (dir < 0 && end <= E.sel.q) return;
  const to = nextSlot(E.sel.part, end, dir);
  if (to == null || to < E.sel.q) return;
  E.sel.end = to; E.ins = null;
  const n = noteAt(partNotes(E.sel.part), to); if (n) hear(pitchesOf(n)[pitchesOf(n).length - 1] + S.edit.t);
  paintSel();
}
/* cut, copy and paste, Noteflight's way: cut leaves rests, paste starts at the cursor and writes over what is there */
function edCopy(cut) {
  const r = selRange(); if (!r) return;
  const part = E.sel.part, words = partWords(part), ns = rangeNotes();
  E.clip = { len: r.b - r.a, notes: ns.map((n) => ({ ...n, q: R4(n.q - r.a), d: Math.min(n.d, r.b - n.q), p: Array.isArray(n.p) ? [...n.p] : n.p, ...(n.t ? { t: [n.t[0], n.t[1] - r.a, n.t[2]] } : {}) })), words: {} };
  ns.forEach((n) => { const w = words[String(n.q)]; if (w) E.clip.words[n.q - r.a] = { ...w }; });
  if (cut && ns.length) {
    remember(part);
    S.doc.parts[part] = partNotes(part).filter((n) => !ns.includes(n));
    ns.forEach((n) => delete words[String(n.q)]);
    E.sel = { part, q: r.a, p: null }; E.ins = null;
    changed(part);
  }
  $('editSaved').textContent = E.clip.notes.length + (E.clip.notes.length === 1 ? ' note ' : ' notes ') + (cut ? 'cut' : 'copied');
}
function edPaste() {
  const c = E.clip; if (!c || !E.sel) return;
  const part = E.sel.part, a = E.sel.q, b = Math.min(S.edit.total, a + c.len), words = partWords(part);
  if (b <= a) return;
  remember(part);
  let list = partNotes(part);
  const over = list.find((v) => v.q < a && v.q + v.d > a); if (over) over.d = a - over.q;      // a held note ends where the paste begins
  list.filter((v) => v.q >= a && v.q < b).forEach((v) => delete words[String(v.q)]);
  list = list.filter((v) => v.q < a || v.q >= b);
  const after = list.find((v) => v.q >= b), room = after ? after.q : S.edit.total;
  let last = null;
  for (const n of c.notes) {
    const q = R4(a + n.q); if (q >= b) continue;
    const d = Math.min(n.d, room - q); if (d < (n.t ? n.d - 1e-3 : 0.25)) continue;
    list.push({ ...n, q, d, p: Array.isArray(n.p) ? [...n.p] : n.p, ...(n.t ? { t: [n.t[0], n.t[1] + a, n.t[2]] } : {}) }); last = q;
    if (c.words[n.q]) words[String(q)] = { ...c.words[n.q] };
  }
  list.sort((x, y) => x.q - y.q); S.doc.parts[part] = list;
  const first = noteAt(list, a);
  E.sel = { part, q: a, p: first ? pitchesOf(first)[pitchesOf(first).length - 1] : null }; if (last != null && last > a) E.sel.end = last;
  E.ins = null;
  changed(part); showSel();
}
function moveSel(dir) {            // left and right: one note or one rest at a time
  if (!E.sel) return;
  const list = partNotes(E.sel.part), to = nextSlot(E.sel.part, E.sel.q, dir);
  if (to == null) return;
  const n = noteAt(list, to), old = E.sel.p;
  let p = null;
  if (n) { const ps = pitchesOf(n); p = ps[ps.length - 1]; if (old != null) for (const v of ps) if (Math.abs(v - old) < Math.abs(p - old)) p = v; }
  if (old != null) E.lastP = old;
  E.sel = { part: E.sel.part, q: to, p }; E.ins = null;
  if (p != null) hear(p + S.edit.t);
  showSel();
}
function letterPitch(L) {          // the nearest note with that letter, as the key signature has it
  const t = S.edit.t, ref = (E.sel.p != null ? E.sel.p : E.lastP != null ? E.lastP : 66) + t, d0 = diatOf(ref);
  for (const k of [0, 1, -1, 2, -2, 3, -3]) if ((((d0 + k) % 7) + 7) % 7 === L) return keyPitch(d0 + k) - t;
  return ref - t;
}
function edLetter(L, chord) {
  const part = E.sel.part, list = partNotes(part), p = letterPitch(L), f = selNote();
  if (chord) {                     // Shift + letter: one more note on the same stem
    if (!f || pitchesOf(f.n).includes(p)) return;
    remember(part);
    f.n.p = pitchesOf(f.n).concat(p).sort((a, b) => a - b);
    E.sel.p = p; hear(p + S.edit.t); changed(part); return;
  }
  let q = E.ins != null ? E.ins : E.sel.q;
  if (q >= S.edit.total) return;
  const g = groupAt(part, q);
  if (g) q = slotQ(g, slotIn(g, q));                 // inside a triplet: the note goes into that place of the group
  let n = noteAt(list, q);
  if (!n && list.some((v) => v.q < q - 1e-3 && q < v.q + v.d - 1e-3)) return;      // inside a held note
  remember(part);
  if (n) n.p = p;                  // a note is already there: it becomes this note
  else if (g) { n = { q, d: R4(g[2] / g[0]), p, t: [...g] }; list.push(n); list.sort((a, b) => a.q - b.q); }
  else {
    const before = [...list].reverse().find((v) => v.q < q), next = list.find((v) => v.q > q);
    const d = Math.min(before && !before.t ? before.d : S.edit.step, (next ? next.q : S.edit.total) - q);       // the same length as the note before it
    n = { q, d, p }; list.push(n); list.sort((a, b) => a.q - b.q);
  }
  E.sel = { part, q, p }; E.ins = n.t ? slotQ(n.t, slotIn(n.t, q) + 1) : q + n.d; E.lastP = p;
  hear(p + S.edit.t); changed(part); showSel();
}
function edRest(back) {            // N: the note becomes a rest and the cursor moves on. Delete: it goes and the cursor moves back.
  if (isMany()) {                  // several picked: they all become rests and the cursor stays at the start
    const part = E.sel.part, ns = rangeNotes(), a = E.sel.q;
    if (ns.length) {
      remember(part);
      S.doc.parts[part] = partNotes(part).filter((n) => !ns.includes(n));
      ns.forEach((n) => delete partWords(part)[String(n.q)]);
    }
    E.sel = { part, q: a, p: null }; E.ins = null;
    if (ns.length) changed(part); else paintSel();
    return;
  }
  const f = selNote();
  if (f) {
    const part = E.sel.part;
    remember(part);
    f.list.splice(f.i, 1); delete partWords(part)[String(f.n.q)];
    E.lastP = E.sel.p; E.sel = { part, q: f.n.q, p: null }; E.ins = null;
    changed(part);
  }
  moveSel(back ? -1 : 1);
}
function edRepeat() {
  const f = selNote(); if (!f) return;
  const part = E.sel.part, g = f.n.t, q = g ? slotQ(g, slotIn(g, f.n.q) + 1) : f.n.q + f.n.d, next = f.list[f.i + 1], room = (next ? next.q : S.edit.total) - q;
  if (g ? (slotIn(g, f.n.q) + 1 >= g[0] || room < f.n.d - 1e-3) : room < 0.25) return;      // inside a triplet: only into its next free place
  remember(part);
  const n = { q, d: g ? f.n.d : Math.min(f.n.d, room), p: Array.isArray(f.n.p) ? [...f.n.p] : f.n.p };
  if (g) n.t = [...g];
  if (f.n.c) n.c = f.n.c;
  f.list.splice(f.i + 1, 0, n);
  E.sel = { part, q, p: E.sel.p }; E.ins = g ? slotQ(g, slotIn(g, q) + 1) : q + n.d;
  hear(E.sel.p + S.edit.t); changed(part); showSel();
}
function edValue(how) {            // [ and ] halve and double the length, . adds or drops a dot
  const f = selNote(); if (!f) return;
  if (f.n.t) { say('Notes inside a triplet or group keep their length.'); return; }
  const next = f.list[f.i + 1], room = (next ? next.q : S.edit.total) - f.n.q, d0 = f.n.d;
  const u0 = Math.round(d0 * 4);              // the length counted in 64th notes, the shortest note there is
  const dotted = u0 % 3 === 0 && ((u0 / 3) & (u0 / 3 - 1)) === 0;
  let u = u0;
  if (how === 'half') u = u0 % 2 ? u0 : u0 / 2;
  else if (how === 'double') u = u0 * 2;
  else u = dotted ? u0 * 2 / 3 : (u0 % 2 ? u0 : u0 * 1.5);
  const d = u / 4;
  if (how === 'half' && u === u0) { say('A 64th note is the shortest note.'); return; }
  if (d === d0 || d < 0.25 || d > room + 1e-6) return;
  remember(E.sel.part); f.n.d = d; if (E.ins != null) E.ins = f.n.q + d; changed(E.sel.part);
}
function edTie() {                 // , draws a tie from this note to the same note right after it; again takes it away
  const f = selNote(); if (!f) return;
  const next = f.list[f.i + 1], part = E.sel.part;
  if (!next || !near(next.q, f.n.q + f.n.d) || !samePitches(next, f.n)) { say('A tie needs the same note right after this one. Press R to repeat the note, then tie.'); return; }
  remember(part);
  if (f.n.tie) delete f.n.tie; else f.n.tie = true;
  changed(part);
}
const COLOURS = [['', 'Black'], ['#D62828', 'Red'], ['#E8590C', 'Orange'], ['#2B9348', 'Green'], ['#0A9396', 'Teal'], ['#1E90FF', 'Blue'], ['#7B2CBF', 'Purple'], ['#D63384', 'Pink'], ['#8D5524', 'Brown']];
function edColour(hex) {           // the colour of every note picked; black takes the colour away
  if (!E.sel) return;
  const one = selNote(), ns = isMany() ? rangeNotes() : (one ? [one.n] : []);
  if (!ns.length) return;
  remember(E.sel.part);
  ns.forEach((n) => { if (hex) n.c = hex; else delete n.c; });
  changed(E.sel.part);
}
COLOURS.forEach(([hex, name]) => {
  const b = document.createElement('button');
  b.style.background = hex || '#000'; b.title = name; b.setAttribute('aria-label', name + ' notes'); b.disabled = true;
  b.addEventListener('click', () => { edColour(hex); b.blur(); });
  $('colours').appendChild(b);
});
function openWord() {              // type the word right under the note
  const f = selNote(); if (!f) return;
  if (f.i > 0 && f.list[f.i - 1].tie) { say('A note tied from the one before carries no word.'); return; }
  E.wording = true; paintSel();
  const b = $('edWord'); b.focus(); b.select();
}
function edAccidental(k) {         // - flat, + sharp, = natural, counted from the plain letter
  const f = selNote(); if (!f) return;
  const t = S.edit.t, d = diatOf(E.sel.p + t), nat = NAT[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + 1);
  const to = nat + (k === '-' ? -1 : k === '+' ? 1 : 0) - t, ps = pitchesOf(f.n);
  if (to === E.sel.p || ps.includes(to)) return;
  remember(E.sel.part);
  const out = ps.map((p) => (p === E.sel.p ? to : p)).sort((a, b) => a - b);
  f.n.p = out.length === 1 ? out[0] : out; E.sel.p = to; hear(to + t); changed(E.sel.part);
}
function edOctave(dir) {
  if (isMany()) { edMany((m) => m + 12 * dir); return; }
  const f = selNote(); if (!f) return;
  const to = E.sel.p + 12 * dir, ps = pitchesOf(f.n);
  if (to < 0 || to > 127 || ps.includes(to)) return;
  remember(E.sel.part);
  const out = ps.map((p) => (p === E.sel.p ? to : p)).sort((a, b) => a - b);
  f.n.p = out.length === 1 ? out[0] : out; E.sel.p = to; hear(to + S.edit.t); changed(E.sel.part); showSel();
}
function editKey(e) {              // true when the key was used
  const cmd = e.metaKey || e.ctrlKey, k = e.key;
  if (cmd && (k === 'z' || k === 'Z')) { if (e.shiftKey) edRedo(); else edUndo(); showSel(); return true; }
  if (cmd && (k === 'y' || k === 'Y')) { edRedo(); showSel(); return true; }
  if (!E.sel) return false;
  if (k === 'Escape') { E.sel = null; E.ins = null; paintSel(); return true; }
  if (cmd && (k === 'c' || k === 'C')) { edCopy(false); return true; }
  if (cmd && (k === 'x' || k === 'X')) { edCopy(true); return true; }
  if (cmd && (k === 'v' || k === 'V')) { edPaste(); return true; }
  if (cmd && (k === 'l' || k === 'L')) { openWord(); return true; }
  if ((k === 'k' || k === 'K') && !e.altKey) { openChord(); return true; }
  if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { const dir = e.code === 'ArrowUp' ? 1 : -1; if (cmd) edOctave(dir); else { edPitch(dir, e.shiftKey); showSel(); } return true; }
  if (cmd || e.altKey) return false;
  if (e.code === 'ArrowLeft') { if (e.shiftKey) edExtend(-1); else moveSel(-1); return true; }
  if (e.code === 'ArrowRight') { if (e.shiftKey) edExtend(1); else moveSel(1); return true; }
  if (/^[a-gA-G]$/.test(k)) { edLetter('cdefgab'.indexOf(k.toLowerCase()), e.shiftKey); return true; }
  if (k === 'n' || k === 'N') { edRest(false); return true; }
  if (k === 'r' || k === 'R') { edRepeat(); return true; }
  if (k === 'Delete' || k === 'Backspace') { edRest(true); return true; }
  if (k === '[' || k === '(') { edValue('half'); return true; }
  if (k === ']' || k === ')') { edValue('double'); return true; }
  if (k === '.') { edValue('dot'); return true; }
  if (k === ',') { edTie(); return true; }
  if (k === '~') { edRoll(); return true; }
  if (k === '-' || k === '+' || k === '=') { edAccidental(k); return true; }
  return false;
}
/* words, Noteflight's way: Space ends the word and goes to the next note, - carries the word on to the next note */
$('edWord').addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); edWord(); $('edWord').blur(); return; }
  if (e.key !== ' ' && e.key !== '-' && e.key !== '_') return;
  e.preventDefault();
  const f = selNote(); if (!f) return;
  const words = partWords(E.sel.part), key = wordKey(f.n.q), text = $('edWord').value.trim(), goesOn = e.key === '-';
  const kind = E.midWord ? (goesOn ? 'middle' : 'end') : (goesOn ? 'begin' : 'single');
  if (text && ((words[key] || {}).t !== text || (words[key] || {}).s !== kind)) { remember(E.sel.part); words[key] = { s: kind, t: text }; E.pend[E.sel.part + ':' + key] = text + (goesOn ? '-' : ''); changed(E.sel.part); }
  E.midWord = goesOn && !!text;
  let j = f.i + 1; while (f.list[j] && f.list[j - 1].tie) j++;      // a tied note is the same note: the next word goes after it
  const next = f.list[j];
  if (!next) { $('edWord').blur(); return; }
  E.sel = { part: E.sel.part, q: next.q, p: pitchesOf(next)[pitchesOf(next).length - 1] }; E.ins = null;
  $('edWord').value = (words[wordKey(next.q)] || {}).t || ''; $('edWord').select();
  showSel();
});
function edLength(dir) {
  const f = selNote(); if (!f) return;
  if (f.n.t) return;
  const step = S.edit.step, next = f.list[f.i + 1], d = f.n.d + dir * step;
  if (d < step || f.n.q + d > (next ? next.q : S.edit.total)) return;
  remember(E.sel.part); f.n.d = d; changed(E.sel.part);
}
function edOut() {
  if (isMany()) { edRest(true); return; }
  const f = selNote(); if (!f) return;
  const part = E.sel.part;
  remember(part);
  const ps = pitchesOf(f.n).filter((p) => p !== E.sel.p);
  if (ps.length) { f.n.p = ps.length === 1 ? ps[0] : ps; E.sel.p = ps[0]; }
  else { f.list.splice(f.i, 1); delete partWords(E.sel.part)[String(f.n.q)]; E.sel = null; }     // a word never stays where there is no note
  changed(part);
}
function edWord() {
  const f = selNote(); if (!f) return;
  const words = partWords(E.sel.part), k = wordKey(f.n.q), text = $('edWord').value.trim();
  if (((words[k] || {}).t || '') === text) return;
  remember(E.sel.part);
  if (text) { words[k] = { s: (words[k] || {}).s || 'single', t: text }; E.pend[E.sel.part + ':' + k] = text; } else { delete words[k]; delete E.pend[E.sel.part + ':' + k]; }
  changed(E.sel.part);
}
function snap(part) { return { part, notes: JSON.stringify(partNotes(part)), words: JSON.stringify(partWords(part)), chords: JSON.stringify(S.doc.chords || []), texts: JSON.stringify(S.doc.texts || []), sel: E.sel && { ...E.sel } }; }
function putBack(u) {
  S.doc.parts[u.part] = JSON.parse(u.notes); partWords(u.part); S.doc.lyrics[u.part] = JSON.parse(u.words);
  if (u.chords != null && u.chords !== JSON.stringify(S.doc.chords || [])) { S.doc.chords = JSON.parse(u.chords); E.chordsDirty = true; Object.keys(E.pend).forEach((k) => { if (k.startsWith('chord:')) delete E.pend[k]; }); }
  if (u.texts != null && u.texts !== JSON.stringify(S.doc.texts || [])) { S.doc.texts = JSON.parse(u.texts); E.textsDirty = true; Object.keys(E.pend).forEach((k) => { if (k.startsWith('text:')) delete E.pend[k]; }); }
  E.sel = u.sel; E.ins = null; changed(u.part);
}
function edUndo() {
  const u = E.undo.pop(); if (!u || !S.doc) return;
  E.redo.push(snap(u.part)); putBack(u);
}
function edRedo() {
  const u = E.redo.pop(); if (!u || !S.doc) return;
  E.undo.push(snap(u.part)); putBack(u);
}
/* ---------- chord names: typed in, or worked out from the notes that are highlighted ---------- */
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function pcName(pc) { const sp = S.edit.spell[mod12(pc + S.edit.t)]; return 'CDEFGAB'[sp[0]] + (sp[1] > 0 ? '♯' : sp[1] < 0 ? '♭' : ''); }
function chordText(c) { return pcName(c.root) + (c.quality || '') + (c.bass != null ? '/' + pcName(c.bass) : ''); }
function chordAtQ(q) { return (S.doc.chords || []).find((c) => c.q === q); }
function parseChord(text) {         // "F#m7/A" -> the root, the kind of chord as typed, the bass note. null when it does not start with a note name
  const m = /^([A-Ga-g])([#♯b♭]?)(.*?)(?:\/([A-Ga-g])([#♯b♭]?))?$/.exec(text.trim());
  if (!m || !/^[A-Za-z0-9#+()\/ø°Δ♭♯-]{0,16}$/.test(m[3])) return null;
  const acc = (a) => (a === '#' || a === '♯' ? 1 : a === 'b' || a === '♭' ? -1 : 0), t = S.edit.t;
  const out = { root: mod12(PC[m[1].toUpperCase()] + acc(m[2]) - t), quality: m[3] };
  if (m[4]) out.bass = mod12(PC[m[4].toUpperCase()] + acc(m[5]) - t);
  return out;
}
function setChord(q, c) {          // c = null takes the chord away
  const part = E.sel.part, old = chordAtQ(q);
  if (!c && !old) return;
  if (c && old && old.root === c.root && (old.quality || '') === c.quality && (old.bass == null ? null : old.bass) === (c.bass == null ? null : c.bass)) return;
  remember(part);
  S.doc.chords = (S.doc.chords || []).filter((x) => x.q !== q);
  if (c) { S.doc.chords.push({ q, ...c }); S.doc.chords.sort((a, b) => a.q - b.q); E.pend['chord:' + q] = chordText(c); } else delete E.pend['chord:' + q];
  E.chordsDirty = true; changed(part);
}
function openChord() {             // type the chord name right over the spot that is picked
  if (!E.sel) return;
  if (isMany()) E.sel = { part: E.sel.part, q: E.sel.q, p: E.sel.p };
  E.chording = true;
  const c = chordAtQ(E.sel.q), b = $('edChord');
  b.value = c ? chordText(c).replace('♯', '#').replace('♭', 'b') : '';
  paintSel(); b.focus(); b.select();
}
function commitChord() {           // true when the box held a chord name, or was empty
  const text = $('edChord').value.trim();
  if (!E.sel) return true;
  if (!text) { setChord(E.sel.q, null); return true; }
  const c = parseChord(text);
  if (!c) { say('A chord name starts with a note, like F#m7 or Bb/D.'); return false; }
  setChord(E.sel.q, c); return true;
}
$('edChord').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); E.chording = false; $('edChord').hidden = true; $('edChord').blur(); return; }
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  if (!commitChord()) return;
  if (e.key === 'Enter') { E.chording = false; $('edChord').blur(); paintSel(); return; }
  const to = nextSlot(E.sel.part, E.sel.q, 1);          // Space: on to the next note or rest
  if (to == null) { E.chording = false; $('edChord').blur(); paintSel(); return; }
  const n = noteAt(partNotes(E.sel.part), to);
  E.sel = { part: E.sel.part, q: to, p: n ? pitchesOf(n)[pitchesOf(n).length - 1] : null }; E.ins = null;
  const c = chordAtQ(to); $('edChord').value = c ? chordText(c).replace('♯', '#').replace('♭', 'b') : '';
  showSel(); $('edChord').select();
});
$('edChord').addEventListener('blur', () => { if (!E.chording) return; E.chording = false; commitChord(); paintSel(); });
const CHORD_SHAPES = [['', [0, 4, 7]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]],
  ['dim', [0, 3, 6]], ['dim7', [0, 3, 6, 9]], ['m7b5', [0, 3, 6, 10]], ['aug', [0, 4, 8]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]], ['add9', [0, 2, 4, 7]], ['9', [0, 2, 4, 7, 10]], ['maj9', [0, 2, 4, 7, 11]], ['m9', [0, 2, 3, 7, 10]], ['5', [0, 7]]];
function nameChord(pitches) {      // the chord that the given notes make; the lowest note is the bass. null when they make no chord this knows
  const pcs = [...new Set(pitches.map(mod12))], bass = mod12(Math.min(...pitches));
  if (pcs.length < 2) return null;
  let best = null;
  for (let root = 0; root < 12; root++) for (let k = 0; k < CHORD_SHAPES.length; k++) {
    const shape = CHORD_SHAPES[k][1].map((v) => mod12(v + root));
    const extra = pcs.filter((p) => !shape.includes(p)).length, missing = shape.filter((p) => !pcs.includes(p)).length;
    if (extra || !pcs.includes(root)) continue;                       // every highlighted note must belong to the chord, and its root must be there
    const score = missing * 100 + (root === bass ? 0 : 10) + k;      // all its notes present first, then the root in the bass, then the plainer chord
    if (!best || score < best.score) best = { score, root, quality: CHORD_SHAPES[k][0] };
  }
  if (!best) return null;
  const out = { root: best.root, quality: best.quality };
  if (bass !== best.root) out.bass = bass;
  return out;
}
function edFindChord() {           // name the chord made by the highlighted notes and write it over where they start
  if (!E.sel) return;
  const one = selNote(), ns = isMany() ? rangeNotes() : (one ? [one.n] : []);
  const c = nameChord(ns.flatMap((n) => pitchesOf(n)));
  if (!c) { say(ns.length ? 'Those notes do not make a chord this knows. Type the name with the Chord button.' : 'Highlight the notes of the chord first.'); return; }
  setChord(E.sel.q, c);
  say('Found ' + chordText(c));
}
/* ---------- sections of the song: a strip under the wave, and the same sections as form markers on the chart ---------- */
S.sections = []; S.secSel = -1;
const WAVE_COLOURS = { intro: '#9FB3C8', verse: '#6FB1F0', chorus: '#F2A93C', bridge: '#B48CF0', rap: '#7ED492', outro: '#9FB3C8' };      // the same families as the strip, strong enough for the dark page
function secKind(label) {         // the kind of section, from its full name or her short names: A1 or V3 = verse, C1 = chorus, Br = bridge, R1 = rap
  const l = label.trim().toLowerCase(), k = ['intro', 'verse', 'chorus', 'bridge', 'rap', 'outro'].find((x) => l.startsWith(x));
  if (k) return k;
  const m = l.match(/^(a|v|c|br|b|r)\s*\d*$/);
  return m ? { a: 'verse', v: 'verse', c: 'chorus', br: 'bridge', b: 'bridge', r: 'rap' }[m[1]] : '';
}
function waveColour(label, s) { return (s && s.color) || WAVE_COLOURS[secKind(label)] || '#E8D48A'; }
const SECTION_COLOURS = { intro: '#C9D6E3', verse: '#BFDDF8', chorus: '#FFD9A8', bridge: '#D9C8F2', rap: '#CFEBD2', outro: '#C9D6E3' };
function secColour(label, s) { return (s && s.color) || SECTION_COLOURS[secKind(label)] || '#F3E9C6'; }
async function loadSections() {
  const id = S.song.id;
  let list = [];
  try { list = await (await fetch('/api/songs/' + id + '/sections', { cache: 'no-store' })).json(); } catch (e) {}
  if (!S.song || S.song.id !== id) return;
  S.sections = Array.isArray(list) ? list : []; S.secSel = -1; drawSections();
}
function drawSections() {
  const box = $('arr'), dur = S.len / S.sr;
  box.innerHTML = '';
  if (!dur) return;
  S.sections.forEach((s, i) => {
    const end = i + 1 < S.sections.length ? S.sections[i + 1].t : dur, b = document.createElement('button');
    b.className = 'sec' + (i === S.secSel ? ' on' : '');
    b.style.left = (100 * s.t / dur) + '%'; b.style.width = (100 * Math.max(0, end - s.t) / dur) + '%'; b.style.background = secColour(s.label, s);
    b.textContent = s.label; b.title = s.label + ', from ' + fmt(s.t);
    b.addEventListener('click', () => { S.secSel = i; loopSection({ a: s.t, b: end }); drawSections(); });      // one click: that section loops
    box.appendChild(b);
  });
  const s = S.sections[S.secSel];
  $('arrLabel').disabled = !s; $('arrMove').disabled = !s; $('arrDel').disabled = !s;
  $('arrColour').disabled = !s; $('arrColour').value = s ? secColour(s.label, s).toLowerCase() : '#f3e9c6'; swPaint();
  if (document.activeElement !== $('arrLabel')) $('arrLabel').value = s ? s.label : '';
  $('arrHint').textContent = S.sections.length ? '' : 'No sections yet.';
}
let secTimer = null;
function saveSections() {
  clearTimeout(secTimer);
  const id = S.song.id;
  secTimer = setTimeout(async () => {
    try {
      const r = await fetch('/api/songs/' + id + '/sections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S.sections.filter((s) => s.label.trim())) });
      if (!r.ok) throw new Error((await r.json()).error || 'Those sections could not be saved.');
      $('arrHint').textContent = '';
      if (S.song && S.song.id === id && sheetShown) { sheetShown = ''; await showSheet(); }       // the chart is redrawn with its form markers
      Object.keys(E.pend).forEach((k) => { if (k.startsWith('mark:')) delete E.pend[k]; }); paintSel();
    } catch (e) { $('arrHint').textContent = String(e.message || e); }
  }, 500);
}
function sectionLabel(type) {      // Verse and Chorus are numbered as they are added
  if (type !== 'Verse' && type !== 'Chorus') return type || 'Section';
  return type + ' ' + (S.sections.filter((s) => s.label.startsWith(type)).length + 1);
}
function putSection(t, label) {
  t = Math.round(Math.max(0, t) * 1000) / 1000;
  S.sections = S.sections.filter((s) => Math.abs(s.t - t) > 0.05);
  const s = { t, label }; S.sections.push(s); S.sections.sort((a, b) => a.t - b.t);
  S.secSel = S.sections.indexOf(s); drawSections(); saveSections();
}
$('arrAdd').addEventListener('click', () => { $('arrAdd').blur(); if (!S.song) return; putSection(S.pos / S.sr, sectionLabel($('arrType').value)); if (!$('arrType').value) { $('arrLabel').focus(); $('arrLabel').select(); } });
$('arrLabel').addEventListener('input', () => { const s = S.sections[S.secSel]; if (!s) return; s.label = $('arrLabel').value.slice(0, 40); drawSections(); if (s.label.trim()) saveSections(); });
$('arrColour').addEventListener('input', () => { const s = S.sections[S.secSel]; if (!s) return; s.color = $('arrColour').value.toUpperCase(); drawSections(); });
$('arrColour').addEventListener('change', () => { if (S.sections[S.secSel]) saveSections(); });
$('arrLabel').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') $('arrLabel').blur(); });
$('arrMove').addEventListener('click', () => { $('arrMove').blur(); const s = S.sections[S.secSel]; if (!s) return; s.t = Math.round((S.pos / S.sr) * 1000) / 1000; S.sections.sort((a, b) => a.t - b.t); S.secSel = S.sections.indexOf(s); drawSections(); saveSections(); });
$('arrDel').addEventListener('click', () => { $('arrDel').blur(); if (S.secSel < 0) return; S.sections.splice(S.secSel, 1); S.secSel = -1; drawSections(); saveSections(); });
function qOfTime(n, t) {           // where a moment of the recording falls in the chart, in 16th notes from bar 1
  const grid = n.grid, qpm = n.qpm;
  if (!grid || !grid.length) return (t - n.bar1_time) * qpm / 60 * 4;
  if (t <= grid[0]) return (t - grid[0]) * qpm / 60 * 4;
  const last = grid.length - 1;
  if (t >= grid[last]) return (last + (t - grid[last]) * qpm / 60) * 4;
  let i = 0; while (i < last && grid[i + 1] <= t) i++;
  return (i + (t - grid[i]) / (grid[i + 1] - grid[i])) * 4;
}
function barOfSection(s) { return Math.max(0, Math.min(S.edit.total / S.edit.bar - 1, Math.round(qOfTime(S.doc, s.t) / S.edit.bar))); }
function openMark() {              // type a form marker right over the bar that is picked
  if (!E.sel) return;
  if (isMany()) E.sel = { part: E.sel.part, q: E.sel.q, p: E.sel.p };
  const bar = Math.floor(E.sel.q / S.edit.bar), s = S.sections.find((x) => barOfSection(x) === bar);
  E.marking = true; $('edMark').value = s ? s.label : '';
  paintSel(); $('edMark').focus(); $('edMark').select();
}
function commitMark() {            // an empty box takes the marker away
  if (!E.sel) return;
  const bar = Math.floor(E.sel.q / S.edit.bar), q = bar * S.edit.bar, text = $('edMark').value.trim().slice(0, 40);
  const i = S.sections.findIndex((x) => barOfSection(x) === bar);
  if (!text && i < 0) return;
  if (text && i >= 0 && S.sections[i].label === text) return;
  if (!text) { S.sections.splice(i, 1); delete E.pend['mark:' + q]; }
  else {
    if (i >= 0) S.sections[i].label = text;
    else { S.sections.push({ t: Math.round(Math.max(0, timeOfQ(S.doc, q)) * 1000) / 1000, label: text }); S.sections.sort((a, b) => a.t - b.t); }
    E.pend['mark:' + q] = text;
  }
  S.secSel = -1; drawSections(); saveSections();
}
$('edMark').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); E.marking = false; $('edMark').hidden = true; $('edMark').blur(); return; }
  if (e.key === 'Enter') { e.preventDefault(); $('edMark').blur(); }
});
$('edMark').addEventListener('blur', () => { if (!E.marking) return; E.marking = false; commitMark(); paintSel(); });
/* ---------- triplets and other groups, and rit. ---------- */
function edGroup(k) {              // the picked note becomes a group of k notes in its time: its first note, then empty places to type into
  const f = selNote(); if (!f) return;
  const part = E.sel.part, n = f.n, bar = S.edit.bar;
  if (n.t) { say('That note is already inside a group. Delete its notes to take the group away.'); return; }
  if (![2, 4, 8, 12, 16].includes(n.d) || (n.q % bar) + n.d > bar) { say('A group fills one plain note inside one bar: an eighth, a quarter, a half, or a whole bar. Make the note that long first, then press the button.'); return; }
  remember(part);
  n.t = [k, n.q, n.d]; n.d = R4(n.d / k); delete n.tie;
  E.ins = slotQ(n.t, 1);
  say('Now type the other ' + (k - 1) + ' notes (A to G), or R to repeat this one.');
  changed(part); showSel();
}
async function edRoll() {          // a roll: the wavy line on a chord, slashes through the stem on one note or a drum hit; again takes it away
  if (!E.sel && E.drum) {
    const h = noteAt(partNotes('drums'), E.drum.q); if (!h || !S.song) return;
    if (Object.keys(E.dirty).length || E.saving) { say('Wait for "Saved", then press Roll again.'); return; }
    if (h.roll) delete h.roll; else h.roll = true;
    paintSel(); say('Saving');
    try {
      const r = await fetch('/api/songs/' + S.song.id + '/part', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ part: 'drums', rolls: partNotes('drums').filter((x) => x.roll).map((x) => x.q) }) });
      if (!r.ok) throw new Error((await r.json()).error || 'That change could not be saved.');
      say('Saved. Redrawing the page'); sheetShown = ''; await showSheet(); say('Saved');
    } catch (e) { say(String(e.message || e)); }
    return;
  }
  const f = selNote(); if (!f) return;
  if (f.n.t) { say('Notes inside a triplet or group cannot be rolled.'); return; }
  remember(E.sel.part);
  if (f.n.roll) delete f.n.roll; else f.n.roll = true;
  changed(E.sel.part);
}
function edRit() {                 // rit. over the picked spot; again takes it away
  if (!E.sel) return;
  const part = E.sel.part, g = groupAt(part, E.sel.q), q = g ? g[1] : Math.round(E.sel.q), had = (S.doc.texts || []).some((t) => t.q === q);
  remember(part);
  S.doc.texts = (S.doc.texts || []).filter((t) => t.q !== q);
  if (!had) { S.doc.texts.push({ q, text: 'rit.' }); S.doc.texts.sort((a, b) => a.q - b.q); E.pend['text:' + q] = 'rit.'; } else delete E.pend['text:' + q];
  E.textsDirty = true; changed(part);
}
async function edFold() {          // highlight the bars, press Repeat: they are written once and played again. On a repeat, it takes it away.
  if (!E.sel || !S.doc || !S.song) return;
  if (Object.keys(E.dirty).length || E.saving) { say('Wait for "Saved", then press Repeat again.'); return; }
  const bar = S.edit.bar, r = selRange(), a = Math.floor(r.a / bar + 1e-6), b = Math.floor((r.b - 0.01) / bar) + 1;
  const list = (S.doc.repeats || []).map((x) => ({ ...x })), had = list.findIndex((x) => x.a <= a && a < x.a + x.n);
  let msg;
  if (had >= 0) { list.splice(had, 1); msg = 'The repeat is taken away. Every bar is written out again.'; }
  else { const times = +$('repTimes').value; list.push({ a, n: b - a, times }); msg = 'Bars ' + shownBar(a) + ' to ' + shownBar(b - 1) + ' are written once and played ' + times + ' times.'; }
  try {
    const x = await fetch('/api/songs/' + S.song.id + '/repeats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(list) });
    const j = await x.json();
    if (!x.ok) throw new Error(j.error || 'That repeat could not be set.');
    E.undo = []; E.redo = []; E.verse = 0; E.sel = { part: E.sel.part, q: E.sel.q, p: E.sel.p };      // Undo does not reach back across a fold
    sheetShown = ''; await showSheet();
    say(msg + (j.dropped_words ? ' ' + j.dropped_words + ' words in the later times through had no note and were dropped.' : ''));
  } catch (e) { say(String(e.message || e)); }
}
$('edRep').addEventListener('click', () => { $('edRep').blur(); edFold(); });
$('wordLine').addEventListener('change', () => { E.verse = +$('wordLine').value; $('wordLine').blur(); paintSel(); });
$('edRoll').addEventListener('click', () => { $('edRoll').blur(); edRoll(); });
$('edTrip').addEventListener('click', () => { $('edTrip').blur(); edGroup(3); });
$('edQuad').addEventListener('click', () => { $('edQuad').blur(); edGroup(4); });
$('edRit').addEventListener('click', () => { $('edRit').blur(); edRit(); });
$('edMarkBtn').addEventListener('click', () => { $('edMarkBtn').blur(); openMark(); });
$('edChordBtn').addEventListener('click', () => { $('edChordBtn').blur(); openChord(); });
$('edFind').addEventListener('click', () => { $('edFind').blur(); edFindChord(); });
$('showAll').addEventListener('change', updateSheetLinks);
/* the Jazz font is the standard look; the tick box changes the chart to standard notation */
try { $('standardFont').checked = localStorage.getItem('standardFont') === '1'; } catch (e) {}
$('standardFont').addEventListener('change', () => { try { localStorage.setItem('standardFont', $('standardFont').checked ? '1' : '0'); } catch (e) {} updateSheetLinks(); });
$('edTie').addEventListener('click', () => { edTie(); $('edTie').blur(); });
$('edUndo').addEventListener('click', () => { edUndo(); $('edUndo').blur(); });
$('edWord').addEventListener('change', edWord);
$('edWord').addEventListener('blur', () => { if (!E.wording) return; E.wording = false; edWord(); $('edWord').hidden = true; });

/* ---------- SoundCheck: sing a line into the microphone with the track, see which notes were right ---------- */
function pitchOf(buf, sr) {        // the note being sung in this slice of sound (0 when there is none), and how loud it is
  const N = buf.length;
  let e = 0; for (let i = 0; i < N; i++) e += buf[i] * buf[i];
  const rms = Math.sqrt(e / N);
  if (rms < 0.006) return { f: 0, rms };
  const maxLag = Math.min(N >> 1, Math.floor(sr / 70)), minLag = Math.floor(sr / 1100), W = N - maxLag;
  const c = new Float32Array(maxLag + 1); c[0] = 1;
  let run = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    let s = 0; for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + lag]; s += x * x; }
    run += s; c[lag] = run > 0 ? s * lag / run : 1;
  }
  let best = -1;
  for (let lag = minLag; lag <= maxLag; lag++) if (c[lag] < 0.2) { while (lag + 1 <= maxLag && c[lag + 1] < c[lag]) lag++; best = lag; break; }
  if (best < 0) return { f: 0, rms };
  let x = best;
  if (best > 1 && best < maxLag) { const a = c[best - 1], b = c[best], d = c[best + 1], den = a - 2 * b + d; if (den) x = best + (a - d) / (2 * den); }
  return { f: sr / x, rms };
}
function gradeLine(doc, part, samples, shift) {     // samples: [{t: song time, m: sung note as a midi number, 0 = silence}]
  const out = { part, notes: [], right: 0, wrong: 0, none: 0 };
  if (!samples.length) return out;
  let t0 = Infinity, t1 = -Infinity; for (const x of samples) { if (x.t < t0) t0 = x.t; if (x.t > t1) t1 = x.t; }
  const all = chains(doc.parts[part] || []);
  all.forEach((c, ci) => {
    const s = timeOfQ(doc, c.q), e = timeOfQ(doc, c.q + c.d);
    if (s < t0 - 0.03 || e > t1 + 0.03) return;          // only notes that were wholly inside what was sung
    const a = s + Math.min(0.15, (e - s) * 0.3);           // the very start of a note is the singer finding it
    const sm = samples.filter((x) => x.t >= a && x.t <= e), voiced = sm.filter((x) => x.m > 0);
    let grade = 'none', off = 0, pm = c.p[c.p.length - 1], dt = null, timing = '';
    if (sm.length && voiced.length >= Math.max(2, sm.length * 0.2)) {      // a fifth of the note heard is enough
      let bestAbs = Infinity;
      for (const p of c.p) {                               // any octave counts; a chord is right on any of its notes
        const ds = voiced.map((x) => { const v = x.m - (p + shift); return v - 12 * Math.round(v / 12); }).sort((x, y) => x - y);
        const med = ds[ds.length >> 1];
        if (Math.abs(med) < bestAbs) { bestAbs = Math.abs(med); off = med; pm = p; }
      }
      grade = bestAbs <= 0.5 ? 'ok' : 'bad';               // within a quarter tone either side
      /* HER ASK 11/18: coming in early or late is an error too. The entry is the first moment the sung pitch settles on what was sung for this note */
      const pv = all[ci - 1], joined = pv && near(pv.q + pv.d, c.q) && JSON.stringify(pv.p) === JSON.stringify(c.p);      // the same note again straight after: no entry to hear
      if (!joined) {
        const lo = Math.max(s - 0.35, pv ? (timeOfQ(doc, pv.q) + timeOfQ(doc, pv.q + pv.d)) / 2 : -Infinity), hi = Math.min(e - 0.02, s + 0.45);
        const fit = (x) => { if (!(x.m > 0)) return false; const v = x.m - (pm + shift) - off; return Math.abs(v - 12 * Math.round(v / 12)) <= 0.6; };
        const w = samples.filter((x) => x.t >= lo && x.t <= hi);
        for (let i = 0; i + 1 < w.length; i++) if (fit(w[i]) && fit(w[i + 1])) { dt = w[i].t - s; break; }
        const tol = Math.max(0.09, 0.6 * (timeOfQ(doc, c.q + 1) - s));      // about half a 16th note, never under 90 ms
        if (dt != null && dt < -tol) timing = 'early'; else if (dt != null && dt > tol) timing = 'late';
        if (timing) grade = 'bad';
      }
    }
    out.notes.push({ q: c.q, d: c.d, p: c.p, pm, notes: c.notes, grade, off: Math.round(off * 100) / 100, dt: dt == null ? null : Math.round(dt * 1000) / 1000, timing, pitchOff: grade === 'bad' && Math.abs(off) > 0.5 });
    out[grade === 'ok' ? 'right' : grade === 'bad' ? 'wrong' : 'none']++;
  });
  return out;
}
function lineLabel(part) {
  if (part.startsWith('@')) return part.slice(1);
  if (S.doc && S.doc.lead && part === S.doc.lead) return 'L';      // HER RULE 11/16: the lead line is L
  if (part === 'rap') return 'R';
  const base = part.startsWith('vocals') ? 'V' + (part.slice(6) || '1') : part === 'bass' ? 'B' : 'K';
  if (part.startsWith('vocals')) return base;
  if (base === 'K' && S.song && S.song.other_short) return S.song.other_short;      // Come With Me: Vb
  const named = renamedStems(stemOfPart(part));      // a renamed stem: its line goes by that name too
  return named.length ? base + ' (' + named.join(' and ') + ')' : base;
}
function fillCheckLines() {
  const pick = $('scLine'), keep = pick.value;
  pick.innerHTML = '';
  if (!S.doc) return;
  const codes = staffCodes();
  for (const c of codes) if (staffSounds(c)) { const o = document.createElement('option'); o.value = '@' + c; o.textContent = c; pick.appendChild(o); }      // Come With Me: the staves
  const together = S.song && S.song.band === 'together';      // Come With Me: the instruments are one Vb line
  Object.keys(S.doc.parts).filter((p) => p !== 'drums' && p !== 'rap' && S.doc.parts[p].length && lineSounds(p) && !(codes.length && p.startsWith('vocals'))).sort().forEach((p) => {      // a muted line is not offered
    if (together && p === 'other_lo') return;
    const o = document.createElement('option'); o.value = together && p === 'other_hi' ? ['other_hi', 'other_lo'].filter((x) => (S.doc.parts[x] || []).length).join(',') : p; o.textContent = lineLabel(p); pick.appendChild(o);
  });
  if ([...pick.options].some((o) => o.value === keep)) pick.value = keep;
  else if (codes.includes('L') && staffSounds('L')) pick.value = '@L';
  else if ([...pick.options].some((o) => o.value === (S.doc.lead || 'vocals'))) pick.value = S.doc.lead || 'vocals';      // start on the lead line
  if (S.section === 'evaluate') updateSheetLinks();
}
$('scLine').addEventListener('change', () => { $('scLine').blur(); updateSheetLinks(); });
async function scStart() {
  if (!S.song || !S.ctx) return;
  if (!S.doc) await loadChart();
  const part = $('scLine').value;
  if (!part || !S.doc) { $('scSay').textContent = 'This song has no line to check yet.'; return; }
  try { SC.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
  catch (e) { $('scSay').textContent = 'The browser did not let this page use the microphone.'; return; }
  await S.ctx.resume();
  SC.src = S.ctx.createMediaStreamSource(SC.stream); SC.an = S.ctx.createAnalyser(); SC.an.fftSize = 2048;
  SC.gain = S.ctx.createGain(); SC.gain.gain.value = 4; SC.src.connect(SC.gain); SC.gain.connect(SC.an);      // HER ASK 11/18: more sensitive, the mic is turned up 4 times before it is heard
  SC.chunks = []; SC.rec = null; SC.recAt = new Date();      // HER ASK 11/18: each SoundCheck is recorded so it can be played back
  /* HER ASK 11/18: the take has the music in it too, as it was heard, so the singer hears how the voice sits with the band.
     The music is held back by the trip to the ears and back so the two line up. */
  SC.mixDest = S.ctx.createMediaStreamDestination();
  SC.mDelay = S.ctx.createDelay(1); SC.mDelay.delayTime.value = Math.min(0.9, (S.ctx.outputLatency || 0) + (S.ctx.baseLatency || 0) + 0.03);
  SC.mGain = S.ctx.createGain(); SC.mGain.gain.value = 0.8; SC.vGain = S.ctx.createGain(); SC.vGain.gain.value = 1.6;
  S.node.connect(SC.mDelay); if (typeof noteBus !== 'undefined' && noteBus) noteBus.connect(SC.mDelay);
  SC.mDelay.connect(SC.mGain); SC.mGain.connect(SC.mixDest); SC.src.connect(SC.vGain); SC.vGain.connect(SC.mixDest);
  try { SC.rec = new MediaRecorder(SC.mixDest.stream); SC.rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) SC.chunks.push(ev.data); }; SC.rec.start(); } catch (e) { SC.rec = null; }
  SC.buf = new Float32Array(2048); SC.samples = []; SC.part = part; SC.result = null; SC.heard = 0; SC.last = -1; SC.began = performance.now(); SC.on = true;
  $('scGo').textContent = 'Stop SoundCheck'; $('scGo').classList.add('on'); $('scMeter').hidden = false; $('scClear').hidden = true;
  $('scSay').textContent = 'Listening. Sing ' + lineLabel(part) + ' with the track. Wear headphones so the microphone hears only you.';
  paintSel();
  if (!S.playing) await setPlaying(true);
  SC.timer = setInterval(scTick, 25);
}
function scTick() {
  if (!SC.on) return;
  SC.an.getFloatTimeDomainData(SC.buf);
  const r = pitchOf(SC.buf, S.ctx.sampleRate), t = S.pos / S.sr - ((S.ctx.outputLatency || 0) + 0.03) * S.tempo;
  $('scMeter').firstChild.style.width = Math.min(100, Math.round(r.rms * 600)) + '%';
  if (r.rms >= 0.006) SC.heard++;
  if (SC.last >= 0 && t < SC.last - 0.5) { scStop(); return; }          // the loop came round: one pass is checked
  SC.last = t;
  SC.samples.push({ t, m: r.f ? 69 + 12 * Math.log2(r.f / 440) : 0 });
  if (!S.playing && performance.now() - SC.began > 800) { scStop(); return; }
  if (!SC.heard && performance.now() - SC.began > 4000) $('scSay').textContent = 'The microphone is silent. Check which microphone the browser is using.';
}
function scStop(quiet) {
  if (!SC.on) return;
  SC.on = false; clearInterval(SC.timer);
  const rec = SC.rec, chunks = SC.chunks, at = SC.recAt, part = SC.part;
  if (rec && rec.state !== 'inactive') { rec.onstop = () => { if (!quiet && chunks.length) addTake(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), at, part); }; try { rec.stop(); } catch (e) {} }
  try { S.node.disconnect(SC.mDelay); } catch (e) {} try { noteBus && noteBus.disconnect(SC.mDelay); } catch (e) {}
  try { SC.src.disconnect(); SC.gain && SC.gain.disconnect(); SC.vGain && SC.vGain.disconnect(); SC.mGain && SC.mGain.disconnect(); SC.mDelay && SC.mDelay.disconnect(); SC.stream.getTracks().forEach((tr) => tr.stop()); } catch (e) {}
  $('scGo').textContent = 'SoundCheck'; $('scGo').classList.remove('on'); $('scMeter').hidden = true;
  if (quiet === true) return;
  setPlaying(false);
  const R = gradeLine(SC.part.startsWith('@') ? Object.assign({}, S.doc, { parts: { [SC.part]: staffNotes(SC.part.slice(1)) } })
    : SC.part.includes(',') ? Object.assign({}, S.doc, { parts: { [SC.part]: SC.part.split(',').flatMap((p) => (S.doc.parts[p] || []).map((n) => Object.assign({}, n, { _part: p }))).sort((x, y) => x.q - y.q) } }) : S.doc, SC.part, SC.samples, S.semis + S.cents / 100), n = R.notes.length;
  SC.result = R;
  $('scSay').textContent = !n ? 'No whole note of ' + lineLabel(SC.part) + ' was inside what you sang. Start before the line comes in.'
    : (SC.heard ? '' : 'The microphone heard nothing. ') + lineLabel(SC.part) + ': ' + R.right + ' of ' + n + ' notes right (' + Math.round(100 * R.right / n) + '%).'
      + (R.wrong ? ' ' + R.wrong + ' off pitch.' : '') + (R.none ? ' ' + R.none + ' not sung.' : '');
  $('scClear').hidden = !n;
  paintSel();
  if (CAL.on && n && S.song && S.song.warmup) saveScore({ line: lineLabel(SC.part), right: R.right, notes: n, wrong: R.wrong, none: R.none, key: S.semis, speed: Math.round(S.tempo * 100) });
}
$('scGo').addEventListener('click', () => { $('scGo').blur(); if (SC.on) scStop(); else $('scAsk').showModal(); });      // the headphones reminder comes first, every time
$('scYes').addEventListener('click', () => { $('scAsk').close(); scStart(); });
$('scNo').addEventListener('click', () => $('scAsk').close());
$('scClear').addEventListener('click', () => { SC.result = null; $('scClear').hidden = true; $('scSay').textContent = ''; paintSel(); });

/* ---------- the header: the four sections, Import File, Export MIDI ---------- */
function showSection(name) {
  if (!['calibrate', 'navigate', 'isolate', 'notate', 'evaluate', 'demonstrate'].includes(name)) name = 'navigate';
  if (name !== 'demonstrate' && !(DM && DM.rec)) dmCamera(false);
  // HER ASK 11/27: Calibrate has Practice Warmup (the warmup app) and Evaluate Warmup (the warmups scroll, SoundCheck keeps the score)
  const calEval = name === 'calibrate' && !!CAL && CAL.mode === 'evaluate';
  if (calEval) calEnter(); else if (S.section === 'evaluate' && CAL && CAL.on && name !== 'calibrate') calLeave();
  $('evWarmupLbl').hidden = !calEval; $('wuScores').hidden = !calEval;
  $('calPractice').classList.toggle('primary', !calEval); $('calEvaluate').classList.toggle('primary', calEval);
  $('warmupFrame').hidden = calEval;
  const cal = name === 'calibrate' && !calEval, wf = $('warmupFrame');      // Practice Warmup: only the Vocal Warmup app shows
  $('calibrateCard').style.overflow = calEval ? 'visible' : 'hidden';
  $('calibrateCard').hidden = name !== 'calibrate'; $('songCard').classList.toggle('cal-off', cal); $('player').classList.toggle('cal-off', cal);
  if (cal && !wf.src) wf.src = wf.dataset.src;
  document.querySelectorAll('#sectionNav button').forEach((b) => b.setAttribute('aria-selected', b.dataset.section === name ? 'true' : 'false'));
  const tab = name; if (calEval) name = 'evaluate';      // the Evaluate page's parts, under the Calibrate tab
  document.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = !el.dataset.panel.split(' ').includes(name); });
  $('sheetCard').classList.toggle('evalmode', name === 'evaluate');
  S.section = name; if (S.song) updateSheetLinks();
  placeSongMenu();
  applyView();      // Evaluate shows the chart without the writing tools, as a scroll; Notate as Page or Scroll
  try { localStorage.setItem('section', tab); } catch (e) {}
  sendGains(); if (name === 'demonstrate' && DM) { dmEnter(); DM.now = -1; }
  window.dispatchEvent(new Event('resize'));          // the wave is drawn to the width it has now
  window.scrollTo(0, 0);
}
document.querySelectorAll('#sectionNav button').forEach((b) => b.addEventListener('click', () => { b.blur(); showSection(b.dataset.section); }));
{ let s = 'navigate'; try { s = localStorage.getItem('section') || s; } catch (e) {} showSection(s); }
/* HER ASK 11/16: "Ornithology" grows until its y ends where the a of "Media" ends (same letter spacing, only a bigger font),
   and the icon is the height of the two lines together */
function fitBrand() {
  const w = document.querySelector('.wordmark'), by = document.querySelector('.byline'), mark = document.querySelector('.brand-mark');
  if (!w || !by) return;
  const words = document.querySelector('.brand-words');
  // HER ASK 11/27 (second note): the icon matches the 2 lines of the text logo again
  if (mark && words) mark.style.width = mark.style.height = words.getBoundingClientRect().height + 'px';
  headerHeight();
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBrand);
window.addEventListener('load', fitBrand);
function headerHeight() { document.documentElement.style.setProperty('--hdr', document.querySelector('.livebar').offsetHeight + 'px'); }
window.addEventListener('resize', headerHeight); headerHeight();
$('hdrImport').addEventListener('click', () => { $('hdrImport').blur(); $('anyFile').click(); });
/* the Vocal splitter (Isolate): a change splits the voices again with it. The notes are not rewritten. */
$('setLead').addEventListener('change', async () => {
  if (!S.song) return;
  const id = S.song.id; $('setLead').blur();
  $('splitHint').textContent = 'Splitting the voices again. This takes a few minutes.';
  try {
    const r = await fetch('/api/songs/' + id + '/split', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lead_model: $('setLead').value }) }), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'not started');
    watch(id);
  } catch (e) { $('splitHint').textContent = 'The voices were not split again: ' + (e.message || e); }
});
/* one Add a file button: a wav or mp3 is a recording, a MIDI file or a PDF is a chart */
async function importScore(f) {
  const song = S.song;
  $('sheetHint').textContent = 'Bringing in the notes and words from ' + f.name + '.';
  try {
    const r = await fetch('/api/songs/' + song.id + '/import-score', { method: 'POST', body: f, headers: { 'X-Filename': encodeURIComponent(f.name) } }), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'not read');
    if (S.song === song) { await loadChart(); sheetShown = ''; updateSheetLinks(); }
    $('sheetHint').textContent = 'Brought in from ' + f.name + '. ' + (j.report || []).join(' ');
  } catch (e) { $('sheetHint').textContent = 'The file was not brought in: ' + (e.message || e); }
}
$('anyFile').addEventListener('change', () => {
  const f = $('anyFile').files[0]; $('anyFile').value = '';
  if (!f) return;
  const ext = (f.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
  // HER RULE 11/16: notes and words come in (and go out) as MusicXML. With a song open, the file's notes and words
  // take the place of that song's (a copy of the old ones is kept); with no song open it becomes a new chart.
  if (['.musicxml', '.xml', '.mxl'].includes(ext) && S.song && !S.song.chart_only) return importScore(f);
  const to = ['.mp3', '.wav'].includes(ext) ? 'file' : ['.pdf', '.musicxml', '.xml', '.mxl'].includes(ext) ? 'pdf' : '';
  if (!to) return status('That file is not a wav, mp3, MusicXML or PDF.', true);
  const dt = new DataTransfer(); dt.items.add(f);
  $(to).files = dt.files; $(to).dispatchEvent(new Event('change'));
});
/* Export: a menu. PDF and MIDI follow the key (MIDI the speed too); WAV is the music as it sounds now. */
function exportMenu(open) { $('exportMenu').hidden = !open; $('hdrExport').setAttribute('aria-expanded', open ? 'true' : 'false'); }
$('hdrExport').addEventListener('click', (ev) => { ev.stopPropagation(); $('hdrExport').blur(); exportMenu($('exportMenu').hidden); });
document.addEventListener('click', () => exportMenu(false));
document.querySelectorAll('#exportMenu button').forEach((b) => b.addEventListener('click', () => {
  exportMenu(false);
  if (!S.song) return;
  if (b.dataset.export === 'wav') return exportWav();
  if (b.dataset.export === 'rap') { ornNav('/api/songs/' + S.song.id + '/sheet?kind=one&parts=rap&transpose=' + S.semis + '&fmt=xml'); return; }      // only the rap, for Noteflight
  const a = document.querySelector('a.dl[data-fmt="' + b.dataset.export + '"]'); if (a && a.href) a.click();
}));
function wavFile(L, R, sr) {       // 16-bit stereo
  const n = L.length, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf), put = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  put(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); put(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) {
    v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))), true); v.setInt16(o + 2, Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767))), true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
let exporting = false;
async function exportWav() {
  if (exporting || !S.song || !S.ctx) return;
  if (S.song.chart_only) return status('This chart has no recording to save as a WAV.', true);
  exporting = true;
  const song = S.song, lbl = $('hdrExport').querySelector('.btn-label'), say = (t) => { lbl.textContent = t; };
  try {
    say('Loading');
    const bufs = await Promise.all(STEMS.map(async (st) => S.ctx.decodeAudioData(await (await fetch(st.url)).arrayBuffer())));
    const len = Math.min(...bufs.map((b) => b.length));
    const stems = bufs.map((b) => ({ L: b.getChannelData(0).slice(0, len), R: b.numberOfChannels > 1 ? b.getChannelData(1).slice(0, len) : b.getChannelData(0).slice(0, len) }));
    const sr = S.ctx.sampleRate, e = new StretchEngine(sr), ratio = Math.pow(2, (S.semis + S.cents / 100) / 12), anySolo = S.mix.some((m) => m.solo);
    e.load(stems, len); e.speed = S.tempo / ratio; e.ratio = ratio;
    e.setGains(S.mix.map((m) => (anySolo ? (m.solo ? m.vol : 0) : m.mute ? 0 : m.vol)));
    e.seek(0); e.g = 1; e.gTarget = 1;
    const total = Math.ceil(len / S.tempo) + sr, L = new Float32Array(total), R = new Float32Array(total), bl = new Float32Array(128), br = new Float32Array(128);
    let n = 0, alive = true, last = performance.now();
    while (alive && n + 128 <= total) {
      alive = e.render(bl, br, 128); L.set(bl, n); R.set(br, n); n += 128;
      if (performance.now() - last > 60) { say(Math.round(100 * n / total) + '%'); await new Promise((r) => setTimeout(r)); last = performance.now(); }
    }
    let end = n; while (end > 0 && Math.abs(L[end - 1]) < 1e-5 && Math.abs(R[end - 1]) < 1e-5) end--;      // no silent tail
    end = Math.min(n, end + Math.round(sr * 0.3));
    const tag = (S.semis ? ' key ' + (S.semis > 0 ? '+' : '') + S.semis : '') + (S.hz !== 440 ? ' A' + S.hz : '') + (S.tempo !== 1 ? ' speed ' + Math.round(S.tempo * 100) : '');
    const a = document.createElement('a'); a.href = URL.createObjectURL(wavFile(L.subarray(0, end), R.subarray(0, end), sr)); a.download = song.title + tag + '.wav';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    status('Saved ' + a.download);
  } catch (err) { status('The WAV could not be made: ' + (err.message || err), true); }
  say('Export'); exporting = false;
}

/* ---------- Evaluate: sing a line, see each note you sang and which way to go ---------- */
function evPaint() {
  const box = $('evList'), R = SC.result; box.innerHTML = '';
  if (!R || !S.doc) return;
  const perBar = (S.doc.beats || 4) * 4;
  for (const g of R.notes) {
    const row = document.createElement('div'); row.className = 'fix-row ' + g.grade;
    const top = g.p[g.p.length - 1], name = noteName(top), a = Math.abs(g.off);
    const far = a < 0.75 ? 'a little' : a < 1.5 ? 'about a half step' : a < 2.5 ? 'about a whole step' : 'about ' + Math.round(a) + ' half steps';
    const ms = g.dt == null ? '' : Math.round(Math.abs(g.dt) * 1000) + ' ms';
    const body = g.grade === 'ok' ? 'Chart is ' + name + '. In tune, on time.'
      : g.grade === 'bad' ? 'Chart is ' + name + '.' + (g.pitchOff ? ' You sang ' + far + (g.off > 0 ? ' over it.' : ' under it.') : ' In tune.') + (g.timing ? ' You came in ' + ms + ' ' + g.timing + '.' : '')
      : 'Chart is ' + name + '. Not sung, or too quiet to hear.';
    const act = g.grade === 'ok' ? '✓ Right' : g.grade === 'bad' ? [g.pitchOff ? (g.off > 0 ? '↓ Lower' : '↑ Higher') : '', g.timing === 'early' ? '→ Later' : g.timing === 'late' ? '← Sooner' : ''].filter(Boolean).join('  ') : 'Not heard';
    const cells = [['dot', ''], ['where', 'Bar ' + (Math.floor(g.q / perBar) + 1) + ', beat ' + (Math.round(((g.q % perBar) / 4 + 1) * 100) / 100)], ['', body], ['do', act]];
    for (const [cls, text] of cells) { const sp = document.createElement('span'); if (cls) sp.className = cls; sp.textContent = text; row.appendChild(sp); }
    box.appendChild(row);
  }
}
new MutationObserver(evPaint).observe($('scSay'), { childList: true, characterData: true, subtree: true });      // SoundCheck lives only here, in Evaluate
window.__sc = { SC, E, pitchOf, gradeLine, chains, timeOfQ, nameChord, parseChord, lineSounds, stemOfPart, partsOfStem };

/* ---------- sheet music ---------- */
let sheetCursor = [], cursorAt = -1, cursorSystem = '';
// sheetCursor rows: [song time, page, x, top, bottom], positions as a share of the page
function moveCursor() {
  const pts = sheetCursor;
  if (!pts.length) return;
  const t = S.pos / S.sr;
  let lo = 0, hi = pts.length - 1, i = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (pts[mid][0] <= t) { i = mid; lo = mid + 1; } else hi = mid - 1; }
  const wraps = document.querySelectorAll('.pagewrap');
  if (i < 0) { wraps.forEach((w) => (w.lastChild.style.display = 'none')); return; }
  const p = pts[i], n = pts[i + 1];
  let x = p[2];
  if (n && n[1] === p[1] && n[3] === p[3] && n[0] > p[0]) x += (n[2] - p[2]) * Math.min(1, (t - p[0]) / (n[0] - p[0]));   // glide to the next note on the same line
  wraps.forEach((w, k) => {
    const c = w.lastChild;
    if (k !== p[1]) { c.style.display = 'none'; return; }
    c.style.display = 'block';
    c.style.left = (x * 100) + '%'; c.style.top = (p[3] * 100) + '%'; c.style.height = ((p[4] - p[3]) * 100) + '%';
  });
  const strip = $('pages');
  if (strip.classList.contains('scroll')) {      // the sideways view on Evaluate: the strip moves so the play line stays about a third of the way across
    const w = wraps[p[1]];
    if (w && S.playing && strip.clientWidth) {
      const at = w.offsetLeft - strip.offsetLeft + x * w.offsetWidth, left = at - strip.scrollLeft;
      if (left > strip.clientWidth * 0.6 || left < strip.clientWidth * 0.1) strip.scrollLeft = at - strip.clientWidth * 0.3;
    }
    return;
  }
  const system = p[1] + ':' + p[3];
  if (system !== cursorSystem) {
    cursorSystem = system;
    const w = wraps[p[1]];
    if (w && S.playing && $('follow').checked) {
      const box = $('pages').getBoundingClientRect();
      if (box.top < window.innerHeight && box.bottom > 0) {      // only while the sheet music is on screen
        const r = w.getBoundingClientRect();
        window.scrollBy({ top: r.top + r.height * (p[3] + p[4]) / 2 - window.innerHeight / 2, behavior: 'smooth' });
      }
    }
  }
}
function jumpFromPage(wrap, page, ev) {
  const r = wrap.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
  let best = null, bestD = Infinity;
  for (const p of sheetCursor) {
    if (p[1] !== page) continue;
    const dy = y < p[3] ? p[3] - y : y > p[4] ? y - p[4] : 0;
    const d = dy * 10 + (x >= p[2] ? x - p[2] : (p[2] - x) * 3);     // the note at or just left of the click, on the clicked line
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) seek(best[0] + 0.001);
}

let sheetKind = 'lead', sheetShown = '';
/* HER RULE 11/16, Pitch Color: all black or coloured; all pitches or harmony only; which lines. A piano player may want
   only Vb coloured, a singer only the harmonies. Remembered on this computer. */
S.pc = { on: false, harmony: false, off: [] };
try { Object.assign(S.pc, JSON.parse(localStorage.getItem('pitchColor') || '{}')); } catch (e) {}
function savePc() { try { localStorage.setItem('pitchColor', JSON.stringify(S.pc)); } catch (e) {} }
function buildPcLines() {
  const box = $('pcLines'); box.innerHTML = '';
  for (const l of S.labels || []) {
    if (l === 'D' || l === 'P') continue;          // drums have no pitch
    const lb = document.createElement('label'), c = document.createElement('input');
    c.type = 'checkbox'; c.checked = !S.pc.off.includes(l); c.disabled = !S.pc.on;
    c.addEventListener('change', () => { S.pc.off = c.checked ? S.pc.off.filter((x) => x !== l) : [...S.pc.off, l]; savePc(); updateSheetLinks(); });
    lb.append(c, ' ' + l); box.appendChild(lb);
  }
  $('pcScope').disabled = !S.pc.on;
}
function pcQuery() {
  if (!S.pc.on) return '';
  const lines = (S.labels || []).filter((l) => !S.pc.off.includes(l));
  return '&pc=1' + (S.pc.harmony ? '&pch=1' : '') + '&pcs=' + encodeURIComponent(lines.join(','));
}
$('pcOn').value = S.pc.on ? '1' : '0'; $('pcScope').value = S.pc.harmony ? 'harmony' : 'all';
$('pcOn').addEventListener('change', () => { S.pc.on = $('pcOn').value === '1'; savePc(); buildPcLines(); updateSheetLinks(); });
$('pcScope').addEventListener('change', () => { S.pc.harmony = $('pcScope').value === 'harmony'; savePc(); updateSheetLinks(); });
buildPcLines();
function sheetQuery() { return sheetQuery0() + (S.section === 'evaluate' ? (S.tempo !== 1 ? '&speed=' + S.tempo : '') : pcQuery()) +      /* HER ASK 11/23: Evaluate's tempo mark follows the speed */      /* HER ASK 11/18: in SoundCheck the notes are black */ (S.section === 'notate' && S.view === 'scroll' ? '&view=scroll' : '') + ($('showAll').checked ? '&all=1' : '') + ($('standardFont').checked ? '' : '&jazz=1'); }
function sheetQuery0() {
  // HER RULE 11/15: on Evaluate only one line shows, the one being checked
  const codes = staffCodes(), vocalParts = S.doc ? Object.keys(S.doc.parts).filter((p) => p.startsWith('vocals') || p === 'rap') : [];
  if (S.section === 'evaluate' && $('scLine').value.startsWith('@')) {      // one vocal staff by itself
    const c = $('scLine').value.slice(1);
    return 'kind=one&parts=' + vocalParts.join(',') + '&hide=' + codes.filter((x) => x !== c).concat(c === 'L' ? [] : ['R']).join(',') + '&transpose=' + S.semis + '&view=scroll';
  }
  if (S.section === 'evaluate' && $('scLine').value) return 'kind=one&parts=' + $('scLine').value + '&transpose=' + S.semis + '&view=scroll';
  const unshown = (id) => STEMS.some((st, i) => st.id === id && S.shown[i] === false);      // Instrumentation: a stem left off the chart
  const hide = codes.filter((c) => !staffSounds(c) || unshown(c === 'L' ? 'lead' : 'harmonies')).flatMap((c) => (c === 'L' ? ['L', 'R'] : [c])), hq = hide.length ? '&hide=' + hide.join(',') : '';
  const withVoices = (list) => (codes.length && hide.filter((c) => c !== 'R').length < codes.length ? [...new Set([...list.filter((p) => !p.startsWith('vocals')), ...vocalParts])] : list);
  // a line on Solo is the only line drawn; the others are hidden until Solo is off
  const soloed = [...new Set(STEMS.flatMap((st, i) => (S.mix[i] && S.mix[i].solo ? partsOfStem(st.id) : [])))];
  if (soloed.length) return 'kind=one&parts=' + withVoices(soloed).join(',') + hq + '&transpose=' + S.semis;
  if (sheetKind === 'one') return 'kind=one&parts=' + partsOfStem(stemOfPart($('linePick').value)).join(',') + '&transpose=' + S.semis;
  const off = (i) => S.mix[i].mute || S.shown[i] === false;
  if (sheetKind !== 'one' && STEMS.some((st, i) => off(i))) {      // HER RULE 11/15: a line on Mute is not drawn; guitar, keys and other instruments share a line, hidden when all three are muted
    const lead = (S.doc && S.doc.lead) || 'vocals', picked = sheetKind === 'lead' ? ['vocals'] : [...document.querySelectorAll('#partPicks input:checked')].map((c) => c.value);
    const inPick = (p) => picked.includes(p.startsWith('vocals') || p === 'rap' ? 'vocals' : p.startsWith('other') ? 'other' : p);
    const keep = [...new Set(STEMS.flatMap((st, i) => (off(i) ? [] : partsOfStem(st.id))))].filter(inPick).filter((p) => sheetKind !== 'lead' || p === lead);
    return 'kind=one&parts=' + ((sheetKind === 'lead' ? keep : withVoices(keep)).join(',') || 'none') + (sheetKind === 'lead' ? '' : hq) + '&transpose=' + S.semis;
  }
  const parts = [...document.querySelectorAll('#partPicks input:checked')].map((c) => c.value).join(',');
  return 'kind=' + sheetKind + '&parts=' + parts + (sheetKind === 'lead' ? '' : hq) + '&transpose=' + S.semis;
}
function updateSheetLinks() {
  if (!S.song) return;
  const q = sheetQuery();
  document.querySelectorAll('a.dl').forEach((a) => { a.href = '/api/songs/' + S.song.id + '/sheet?' + q + '&fmt=' + a.dataset.fmt + (a.dataset.fmt === 'mid' ? '&speed=' + S.tempo : ''); });
  if (sheetShown !== S.song.id + q) { clearTimeout(sheetTimer); sheetTimer = setTimeout(showSheet, 600); }   // redraw on its own
}
let sheetTimer = null;
async function showSheet() {
  if (!S.song) return;
  const q = sheetQuery(), want = S.song.id + q;
  $('showSheet').disabled = true;
  $('sheetHint').textContent = 'Drawing the pages';
  try {
    const r = await fetch('/api/songs/' + S.song.id + '/pages?' + q);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Could not draw the pages');
    if (j.labels && j.labels.join() !== (S.labels || []).join()) { S.labels = j.labels; buildPcLines(); }
    const box = $('pages');
    box.innerHTML = '';
    j.pages.forEach((src, i) => {
      const wrap = document.createElement('div'); wrap.className = 'pagewrap'; wrap.dataset.page = i;
      const im = document.createElement('img'); im.src = src; im.alt = 'Sheet music page ' + (i + 1);
      const cur = document.createElement('div'); cur.className = 'cursor';
      const logo = document.createElement('img'); logo.className = 'pagelogo'; logo.src = 'logo-mono-black.png'; logo.alt = '';      // HER RULE: the black logo, bottom left, on every page
      wrap.appendChild(im); wrap.appendChild(logo); wrap.appendChild(cur); box.appendChild(wrap);
      wrap.addEventListener('click', (ev) => { editClick(wrap, i, ev); if (!ev.shiftKey) jumpFromPage(wrap, i, ev); });      // a click picks the note and puts the music there

    });
    sheetCursor = j.cursor || []; cursorAt = -1;
    S.edit = j.edit || null;
    document.querySelectorAll('.pagewrap').forEach((w) => { const b = document.createElement('div'); b.className = 'sel'; w.insertBefore(b, w.lastChild); });
    if ($('pages').classList.contains('scroll') && S.edit) document.querySelectorAll('.pagewrap').forEach((w, k) => { w.hidden = !S.edit.staves.some((st) => st.page === k); });      // a strip with no music on it is not shown
    paintSel();
    $('sheetBar').hidden = !j.pages.length;
    loadChart();      // the notes may have changed since the last drawing
    sheetShown = want;
    $('sheetHint').textContent = j.pages.length + (j.pages.length === 1 ? ' page' : ' pages') + ' in the key you set above.';
  } catch (e) { $('sheetHint').textContent = String(e.message || e); }
  $('showSheet').disabled = false;
}
function setSheetKind(k) {
  sheetKind = k;
  $('tabLead').classList.toggle('on', k === 'lead'); $('tabFull').classList.toggle('on', k === 'full'); $('tabOne').classList.toggle('on', k === 'one');
  $('linePick').hidden = k !== 'one';
  soloOnly(k === 'one' ? stemOfPart($('linePick').value) : null);
  updateSheetLinks();
}
/* One line: only that staff on the page and only that stem in the ears */
/* every line of the chart belongs to one stem, and so to that stem's M and S buttons */
const ALL_LINES = ['vocals', 'vocals2', 'vocals3', 'vocals4', 'rap', 'other_hi', 'other_lo', 'bass', 'drums'];
function stemOfPart(part) {
  const has = (id) => STEMS.some((st) => st.id === id);
  if (part === 'rap') { const ls = STEMS.find((st) => st.lead); return ls ? ls.id : stemOfPart('vocals'); }      // the rap is in the lead singer's recording
  if (part.startsWith('vocals')) {
    const leadStem = STEMS.find((st) => st.lead), leadPart = S.doc && S.doc.lead;
    if (leadStem && leadPart && has('harmonies')) return part === leadPart ? leadStem.id : 'harmonies';      // the harmonies on one track: every harmony line goes with it
    if (leadStem && leadPart) {          // the chart's lead line goes with the lead singer's stem; the other lines with the other voices, lowest first
      if (part === leadPart) return leadStem.id;
      const mid = (p) => { const ps = (S.doc.parts[p] || []).flatMap(pitchesOf).sort((x, y) => x - y); return ps.length ? ps[ps.length >> 1] : 999; };
      const others = ['vocals', 'vocals2', 'vocals3', 'vocals4'].filter((p) => p !== leadPart && (S.doc.parts[p] || []).length).sort((x, y) => mid(x) - mid(y));      // lowest line with the lowest voice
      const rest = STEMS.filter((st) => /^voice\d$/.test(st.id) && !st.lead);
      const i = others.indexOf(part); return rest[i] ? rest[i].id : null;
    }
    const v = 'voice' + (part.slice(6) || '1'); return has(v) ? v : (has('vocals') ? 'vocals' : null);
  }
  if (part === 'other_hi' || part === 'other_lo') return has('other') || has('keys') ? 'other' : null;
  return has(part) ? part : null;
}
const groupOf = (id) => (['guitar', 'keys', 'other_rest'].includes(id) ? 'other' : id);      // guitar, keys and other instruments share the one guitar-and-keys line of the chart
function partsOfStem(id) { return id ? ALL_LINES.filter((p) => stemOfPart(p) === groupOf(id)) : []; }
function soloOnly(stemId) {
  STEMS.forEach((st, i) => { if (S.mix[i]) S.mix[i].solo = stemId !== null && groupOf(st.id) === groupOf(stemId); });
  paintMix(); sendGains();
}
function fillLinePick() {
  const pick = $('linePick'), keep = pick.value;
  pick.innerHTML = '';
  STEMS.forEach((st) => {
    const line = partsOfStem(st.id)[0];
    if (!line) return;
    if ([...pick.options].some((x) => x.value === line)) return;      // guitar, keys and other instruments share one line
    const o = document.createElement('option'); o.value = line; o.textContent = groupOf(st.id) === 'other' ? (renamedStems('other').length ? STEMS.filter((x) => groupOf(x.id) === 'other' && x.id !== 'other_rest').map((x) => x.name).join(' and ') : 'Guitar and keys') : st.name; pick.appendChild(o);
  });
  const want = new URLSearchParams(location.search).get('line') || keep;
  if (want && [...pick.options].some((o) => o.value === want)) pick.value = want;
  $('tabOne').hidden = !pick.options.length;
}
/* HER ASK 11/16: Save a copy. A new version of this song (same recording and stems) to set in another key or time */
$('saveCopy').addEventListener('click', async () => {
  $('saveCopy').blur();
  if (!S.song) return;
  const name = window.prompt('Name for the copy', S.song.title + ' (copy)');
  if (name === null) return;
  $('saveCopy').disabled = true; $('copyHint').textContent = 'Saving a copy.';
  try {
    const r = await fetch('/api/songs/' + S.song.id + '/copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: name }) }), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'not saved');
    await refreshSongs(j.id);
    $('songSelect').value = j.id; $('songSelect').dispatchEvent(new Event('change'));
    $('copyHint').textContent = 'Saved as ' + j.title + '. This copy is open now.';
  } catch (e) { $('copyHint').textContent = 'The copy was not saved: ' + (e.message || e); }
  $('saveCopy').disabled = false;
});
function showSetup() {
  const st = S.song.setup || { voices: 1, keys: true, bass: true, beats: 4, smallest: 'eighth', key: 'auto' };
  $('setVoices').value = st.voices; $('setKeys').checked = st.keys; $('setBass').checked = st.bass;
  $('setLead').value = st.lead_model || 'mdx';
  $('setBeats').value = st.beats; $('setSmallest').value = st.smallest; $('setKey').value = st.key; $('setShift').value = st.shift || 0;
}
$('rewrite').addEventListener('click', async () => {
  if (!S.song) return;
  const id = S.song.id;
  $('rewrite').disabled = true;
  $('sheetHint').textContent = 'Writing out the notes again. This takes about half a minute.';
  try {
    const r = await fetch('/api/songs/' + id + '/setup', { method: 'POST', body: JSON.stringify({ voices: +$('setVoices').value, lead_model: $('setLead').value, keys: $('setKeys').checked, bass: $('setBass').checked, beats: +$('setBeats').value, smallest: $('setSmallest').value, key: $('setKey').value, shift: +$('setShift').value }) });
    if (!r.ok) throw new Error((await r.json()).error || 'Could not save');
    for (;;) {
      await new Promise((ok) => setTimeout(ok, 1500));
      const s = (await refreshSongs(id)).find((x) => x.id === id);
      if (s.state === 'ready') { if (S.song && S.song.id === id) await loadSong(id); break; }      // the lines may have changed: stems, buttons and chart all start fresh
      if (s.state === 'error') throw new Error(s.message);
    }
  } catch (e) { $('sheetHint').textContent = String(e.message || e); }
  $('rewrite').disabled = false;
});
async function loadWords() {
  $('wordsHint').textContent = '';
  try { $('words').value = (await (await fetch('/api/songs/' + S.song.id + '/lyrics')).json()).text; } catch (e) { $('words').value = ''; }
}
let wordsAsked = '';
$('placeWords').addEventListener('click', async () => {
  if (!S.song) return;
  // the words on this chart came from a score: say what will happen, and do it on the second click
  const from = (S.doc && S.doc.lyrics_source) || '';
  if (/noteflight|score|pdf|midi/i.test(from) && wordsAsked !== S.song.id) {
    wordsAsked = S.song.id;
    $('wordsHint').textContent = 'The words on this chart came from ' + from + '. These lyrics will take their place on every vocal line (a copy of the chart is kept). Click again to go ahead.';
    return;
  }
  wordsAsked = '';
  $('placeWords').disabled = true;
  $('wordsHint').textContent = 'Placing the words. The first time takes a minute or two.';
  try {
    const r = await fetch('/api/songs/' + S.song.id + '/lyrics', { method: 'POST', body: $('words').value });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    $('wordsHint').textContent = j.placed + ' syllables placed on the first vocal line, one per note, from ' + j.source + '.' + (j.unplaced ? ' ' + j.unplaced + ' had no note and were left out.' : '');
    sheetShown = ''; await showSheet();
  } catch (e) { $('wordsHint').textContent = String(e.message || e); }
  $('placeWords').disabled = false;
});
/* ---------- tap along: mark when each line of words starts ---------- */
let taps = [], tapLines = [], tapCount = 0;
function tapOn() { return !$('tapPanel').hidden; }
function drawTapLines() {
  tapLines = [...new Set($('words').value.split('\n').map((l) => l.trim()).filter(Boolean))];
  const box = $('tapLines');
  box.innerHTML = '';
  tapLines.forEach((line, i) => {
    const b = document.createElement('button');
    b.innerHTML = '<b></b><span></span>';
    b.firstChild.textContent = i < 9 ? String(i + 1) : '';
    b.lastChild.textContent = line;
    b.addEventListener('click', () => tap(i));
    box.appendChild(b);
  });
}
function drawTapList() {
  const box = $('tapList');
  box.innerHTML = '';
  if (!taps.length) { box.textContent = 'No taps yet.'; return; }
  taps.forEach((t) => { const s = document.createElement('span'); s.textContent = fmt(t.t) + '  ' + t.text; box.appendChild(s); });
}
function tap(i) {
  if (!S.song || i >= tapLines.length) return;
  taps.push({ t: Math.round((S.pos / S.sr) * 1000) / 1000, text: tapLines[i], n: ++tapCount });
  taps.sort((a, b) => a.t - b.t);
  const b = $('tapLines').children[i];
  b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 180);
  drawTapList();
}
async function loadTaps() {
  try { taps = await (await fetch('/api/songs/' + S.song.id + '/taps')).json(); } catch (e) { taps = []; }
  drawTapList();
}
async function saveTaps() {
  $('tapSave').disabled = true;
  $('wordsHint').textContent = 'Placing the words from your taps.';
  try {
    const r = await fetch('/api/songs/' + S.song.id + '/taps', { method: 'POST', body: JSON.stringify(taps) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    $('wordsHint').textContent = j.taps ? (j.taps + ' taps used. ' + j.placed + ' syllables placed on the first vocal line, one per note.' + (j.unplaced ? ' ' + j.unplaced + ' had no note and were left out.' : ''))
      : 'Taps cleared. Words are placed by what Handy hears.';
    sheetShown = ''; await showSheet();
  } catch (e) { $('wordsHint').textContent = String(e.message || e); }
  $('tapSave').disabled = false;
}
$('tapToggle').addEventListener('click', () => {
  $('tapPanel').hidden = !$('tapPanel').hidden;
  $('tapToggle').classList.toggle('on', tapOn());
  if (tapOn()) { drawTapLines(); drawTapList(); }
});
$('words').addEventListener('input', () => { if (tapOn()) drawTapLines(); });
$('tapPlay').addEventListener('click', () => setPlaying(!S.playing));
$('tapUndo').addEventListener('click', () => {
  if (!taps.length) return;
  let last = 0;                                   // the tap made most recently, wherever it sits in time
  taps.forEach((t, i) => { if ((t.n || 0) >= (taps[last].n || 0)) last = i; });
  taps.splice(last, 1); drawTapList();
});
$('tapClear').addEventListener('click', () => { taps = []; drawTapList(); });
$('tapSave').addEventListener('click', saveTaps);
document.addEventListener('keydown', (e) => {
  if (!tapOn() || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (/^[1-9]$/.test(e.key)) { e.preventDefault(); tap(+e.key - 1); }
});

$('tabLead').addEventListener('click', () => setSheetKind('lead'));
$('tabFull').addEventListener('click', () => setSheetKind('full'));
$('tabOne').addEventListener('click', () => setSheetKind('one'));
$('linePick').addEventListener('change', () => setSheetKind('one'));
$('showSheet').addEventListener('click', showSheet);
document.querySelectorAll('#partPicks input').forEach((c) => c.addEventListener('change', updateSheetLinks));

/* ---------- drawing ---------- */
function fit(canvas) {
  const dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h };
}
let waveBase = null;
function drawWaveBase() {
  const c = $('wave'), dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (!w || !S.peaks) return;
  waveBase = document.createElement('canvas');
  waveBase.width = Math.round(w * dpr); waveBase.height = Math.round(h * dpr);
  const g = waveBase.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = css('--accent'); g.globalAlpha = 0.9;
  const n = S.peaks.length, mid = h / 2;
  for (let x = 0; x < w; x++) {
    const a = Math.floor((x / w) * n), b = Math.max(a + 1, Math.floor(((x + 1) / w) * n));
    let pk = 0; for (let i = a; i < b && i < n; i++) if (S.peaks[i] > pk) pk = S.peaks[i];
    const bar = Math.max(1, pk * (h - 12));
    g.fillRect(x, mid - bar / 2, 1, bar);
  }
}
function drawWave() {
  const { g, w, h } = fit($('wave'));
  g.clearRect(0, 0, w, h);
  if (!waveBase || waveBase.width !== $('wave').width) drawWaveBase();
  if (waveBase) g.drawImage(waveBase, 0, 0, w, h);
  const dur = S.len / S.sr || 1, L = drag.active ? drag.preview : S.loop;
  if (L && L.a != null) {
    const xa = (L.a / dur) * w, xb = L.b != null ? (L.b / dur) * w : xa;
    g.fillStyle = L.on || drag.active ? css('--loop') : css('--loop-off');
    g.fillRect(xa, 0, Math.max(1, xb - xa), h);
    g.fillStyle = css('--bright'); g.fillRect(xa, 0, 2, h); if (L.b != null) g.fillRect(xb - 2, 0, 2, h);
  }
  g.fillStyle = css('--white'); g.fillRect((S.pos / S.sr / dur) * w - 1, 0, 2, h);
}
function drawRibbon() {
  const { g, w, h } = fit($('ribbon'));
  g.clearRect(0, 0, w, h);
  const a = S.analysis; if (!a) return;
  const t = S.pos / S.sr, span = 12, left = t - span * 0.25, pxs = w / span;
  const X = (s) => (s - left) * pxs;
  g.fillStyle = css('--faint');
  for (const b of a.beats) { if (b < left) continue; if (b > left + span) break; g.fillRect(X(b), h - 10, 1, 10); }
  g.font = "700 22px 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"; g.textBaseline = 'middle';
  const now = chordAt(t);
  a.chords.forEach((c, i) => {
    if (c.t1 < left || c.t0 > left + span || c.root < 0) return;
    const x0 = X(c.t0), x1 = X(c.t1);
    g.fillStyle = i === now ? css('--accent') : css('--card');
    g.beginPath(); g.roundRect(x0 + 1, 10, Math.max(2, x1 - x0 - 2), h - 30, 8); g.fill();
    g.save(); g.beginPath(); g.rect(x0 + 1, 10, Math.max(2, x1 - x0 - 2), h - 30); g.clip();
    g.fillStyle = i === now ? css('--btn-text') : css('--white');
    g.fillText(chordName(c), Math.max(x0, 0) + 10, 10 + (h - 30) / 2);
    g.restore();
  });
  g.fillStyle = css('--white'); g.fillRect(w * 0.25 - 1, 0, 2, h);
}
function frame() {
  if (S.analysis && !$('player').hidden) {
    const t = S.pos / S.sr, i = chordAt(t), cs = S.analysis.chords;
    $('chordNow').textContent = (i >= 0 && chordName(cs[i])) || ' ';
    let nx = '';
    for (let j = (i >= 0 ? i : cs.findIndex((c) => c.t0 > t) - 1) + 1; j < cs.length && j >= 0; j++) { if (cs[j].root >= 0 && cs[j].t0 > t) { nx = chordName(cs[j]); break; } }
    $('chordNext').textContent = nx || ' ';
    $('time').textContent = fmt(t) + ' / ' + fmt(S.len / S.sr);
    $('sheetTime').textContent = $('isoTime').textContent = $('evTime').textContent = $('dmTime').textContent = $('time').textContent;
    if (S.section === 'demonstrate' && !dmOff()) { dmFollow(t); drawDmWave(t); dmTimer(); }
    $('tapTime').textContent = fmt(t);
    moveCursor();
    drawRibbon(); drawWave(); drawStemWaves();
  }
  requestAnimationFrame(frame);
}

/* ---------- click and drag on the wave ---------- */
const drag = { active: false, down: false, x0: 0, preview: null };
function waveTime(ev) { const r = ev.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (S.len / S.sr); }
/* HER ASK 11/16: on Navigate and Evaluate one click loops the whole section clicked; dragging still loops any stretch */
function sectionAt(t) {
  const dur = S.len / S.sr;
  for (let i = S.sections.length - 1; i >= 0; i--) if (t >= S.sections[i].t) return { i, a: S.sections[i].t, b: i + 1 < S.sections.length ? S.sections[i + 1].t : dur };
  return null;
}
function loopSection(s) { if (!s) return false; setLoop(s.a, s.b, true); seek(s.a); return true; }
function waveDrag(c, bySection) {  // the big wave and every stem's wave: click to jump (or loop the section), drag across to loop
  c.addEventListener('pointerdown', (ev) => { drag.down = true; drag.active = false; drag.x0 = ev.clientX; drag.t0 = waveTime(ev); c.setPointerCapture(ev.pointerId); });
  c.addEventListener('pointermove', (ev) => {
    if (!drag.down) return;
    if (!drag.active && Math.abs(ev.clientX - drag.x0) > 5) drag.active = true;
    if (drag.active) { const t = waveTime(ev); drag.preview = { a: Math.min(drag.t0, t), b: Math.max(drag.t0, t), on: true }; }
  });
  c.addEventListener('pointerup', (ev) => {
    if (!drag.down) return;
    drag.down = false;
    if (drag.active) { const p = drag.preview; drag.active = false; setLoop(p.a, p.b, true); seek(p.a); }
    else if (!(bySection && loopSection(sectionAt(waveTime(ev))))) seek(waveTime(ev));
  });
}
waveDrag($('wave'), true);
window.addEventListener('resize', drawWaveBase);

/* ---------- start ---------- */
(async function start() {
  try {
    const songs = await refreshSongs();
    const working = songs.find((s) => !['ready', 'error'].includes(s.state));
    if (working) { $('songSelect').value = working.id; watch(working.id); }
    else if (!songs.length) status('Add an mp3 or wav to begin.');
    else status('Choose a song.');
  } catch (e) { status('The song player is not running. Double-click start.command in the app folder.', true); }
  requestAnimationFrame(frame);
})();

/* ---------- SoundCheck takes (HER ASK 11/18): play back what was sung; Download as MP3. Kept only while the song is open ---------- */
const TAKES = [];
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/* HER ASK 11/27: "Title - Ornithology - Demonstrate - DDMONYY - HHMM", saved by the app's server into ~/Downloads/Ornithology */
function recName(title, kind, at, ext) {
  const p2 = (n) => String(n).padStart(2, '0');
  return title + ' - Ornithology - ' + kind + ' - ' + p2(at.getDate()) + MON[at.getMonth()] + p2(at.getFullYear() % 100) + ' - ' + p2(at.getHours()) + p2(at.getMinutes()) + '.' + ext;
}
async function recSave(blob, kind, name, mp3) {
  const r = await fetch('/api/save?kind=' + kind + '&name=' + encodeURIComponent(name) + (mp3 ? '&mp3=1' : ''), { method: 'POST', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'not saved');
  return j;
}
function takeName(at) { const d = String(at.getDate()).padStart(2, '0'), y = String(at.getFullYear() % 100).padStart(2, '0'); return ((S.song && S.song.title) || 'SoundCheck') + '_' + d + MON[at.getMonth()] + y + '.mp3'; }
function clearTakes() { TAKES.forEach((t) => URL.revokeObjectURL(t.url)); TAKES.length = 0; paintTakes(); }
function addTake(blob, at, part) {
  const R = SC.result, n = R && R.part === part ? R.notes.length : 0;
  TAKES.unshift({ blob, at, url: URL.createObjectURL(blob), line: lineLabel(part), score: n ? R.right + ' of ' + n + ' right' : '' });
  paintTakes();
}
function paintTakes() {
  const box = $('evTakes'); if (!box) return;
  box.hidden = !TAKES.length; $('takeRows').innerHTML = '';
  TAKES.forEach((t, i) => {
    const row = document.createElement('div'); row.className = 'take-row';
    const lab = document.createElement('span'); lab.className = 'where';
    lab.textContent = 'Take ' + (TAKES.length - i) + ', ' + t.line + ', ' + t.at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + (t.score ? ', ' + t.score : '');
    const au = document.createElement('audio'); au.controls = true; au.src = t.url; au.preload = 'metadata';
    const dl = document.createElement('button'); dl.className = 'small'; dl.textContent = 'Download';
    dl.addEventListener('click', async () => {
      dl.blur(); dl.disabled = true; dl.textContent = 'Making the MP3';
      try {
        const wu = !!(S.song && S.song.warmup);      // HER ASK 11/27: warmup takes in Ornithology/Warmup, the rest in Ornithology/Evaluate
        const j = await recSave(t.blob, wu ? 'warmup' : 'evaluate', recName((S.song && S.song.title) || 'SoundCheck', wu ? 'Warmup' : 'Evaluate', t.at, 'mp3'), true);
        status('Saved ' + j.name + ' in Downloads/' + j.folder + '.');
        dl.textContent = 'Download';
      } catch (e) { dl.textContent = 'Try again'; status('The MP3 was not made: ' + (e.message || e), true); }
      dl.disabled = false;
    });
    row.append(lab, au, dl); $('takeRows').appendChild(row);
  });
}


/* ---------- HER ASK 11/27: Calibrate's two buttons ---------- */
var CAL = { mode: 'practice', on: false, prev: '' };
try { CAL.mode = localStorage.getItem('calMode') === 'evaluate' ? 'evaluate' : 'practice'; } catch (e) {}
function calEnter() {
  if (!CAL.on) { CAL.on = true; CAL.prev = S.song && !S.song.warmup ? S.song.id : CAL.prev; }
  if (!(S.song && S.song.warmup)) {      // open the first warmup
    const w = (S.songs || []).filter((x) => x.warmup && x.state === 'ready').sort((a, b) => a.warmup - b.warmup)[0];
    if (w) { $('songSelect').value = w.id; $('songSelect').dispatchEvent(new Event('change')); }
  }
  showScores();
}
function calLeave() {      // back to the song that was open before the warmups
  CAL.on = false;
  if (CAL.prev && S.song && S.song.warmup) { $('songSelect').value = CAL.prev; $('songSelect').dispatchEvent(new Event('change')); }
}
function calMode(m) { CAL.mode = m; try { localStorage.setItem('calMode', m); } catch (e) {} if (m === 'practice' && CAL.on) calLeave(); showSection('calibrate'); }
$('calPractice').addEventListener('click', () => { $('calPractice').blur(); calMode('practice'); });
$('calEvaluate').addEventListener('click', () => { $('calEvaluate').blur(); calMode('evaluate'); });
async function showScores() {
  const box = $('wuScores'); box.innerHTML = '';
  if (!S.song || !S.song.warmup) return;
  let sc = []; try { sc = await (await fetch('/api/songs/' + S.song.id + '/scores')).json(); } catch (e) {}
  if (!sc.length) { box.innerHTML = '<span class="hint" style="margin:0">No tries kept yet for this warmup. Press SoundCheck, sing, then stop; the score is kept here.</span>'; return; }
  const rows = sc.slice(-10).reverse().map((x) => '<tr><td>' + new Date(x.at * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '</td><td><b>' + Math.round(100 * x.right / x.notes) + '%</b></td><td>' + x.right + ' of ' + x.notes + ' right</td><td>key ' + (x.key > 0 ? '+' : '') + x.key + ', speed ' + x.speed + '%</td></tr>');
  box.innerHTML = '<div style="font-weight:600;margin-bottom:4px">Accuracy, last tries</div><table>' + rows.join('') + '</table>';
}
async function saveScore(o) {
  try { await fetch('/api/songs/' + S.song.id + '/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }); } catch (e) {}
  showScores();
}

/* ---------- HER ASK 11/27: Background parts (ticked on Isolate) and the lead wave ---------- */
function leadIndex() {
  const ids = STEMS.map((st) => st.id), pref = ['lead', 'vocals', 'voice1', 'voice', 'harmonies'];
  for (const p of pref) { const i = ids.indexOf(p); if (i >= 0 && !(S.bg && S.bg[i])) return i; }
  const i = S.bg ? S.bg.findIndex((b) => !b) : 0; return i < 0 ? 0 : i;
}
function setBackground(song) {
  const lead = ['lead', 'vocals', 'voice1'].map((x) => STEMS.findIndex((st) => st.id === x)).find((i) => i >= 0);
  S.bg = Array.isArray(song.background) ? STEMS.map((st) => song.background.includes(st.id))
    : STEMS.map((st, i) => !/^(lead|vocals|voice\d*|harmonies)$/.test(st.id) && i !== lead);      // first time: everything but the voices
}
async function saveBackground() {
  if (!S.song) return;
  const ids = STEMS.filter((st, i) => S.bg[i]).map((st) => st.id);
  S.song.background = ids; sendGains();
  try { await fetch('/api/songs/' + S.song.id + '/background', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }); } catch (e) {}
}

/* ---------- HER ASK 11/27: Navigate Lyrics (with bold, italics, underline, crossed out, colour) ---------- */
var DM = { lines: [], now: -1, stream: null, show: [], dur: {}, rec: null };
try { DM.show = JSON.parse(localStorage.getItem('show') || '[]'); } catch (e) {}
const DM_EMO = [['😊', 'Happy'], ['😢', 'Sad'], ['🤩', 'Excited'], ['😨', 'Scared'], ['😠', 'Angry'], ['🔥', 'Fire'], ['', 'None']];
const DM_VOL = ['', 'Soft', 'Medium', 'Loud'];
const escH = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function hexOf(c) {
  if (!c) return ''; if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/); return m ? '#' + [m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, '0')).join('') : '';
}
function lyInline(n) {      // one piece of a line, written back with only the five styles
  if (n.nodeType === 3) return escH(n.nodeValue);
  if (n.nodeType !== 1 || n.tagName === 'BR') return '';
  if (n.tagName === 'R') return '<r></r>';
  let h = [...n.childNodes].map(lyInline).join(''); if (!h) return '';
  const t = n.tagName, st = n.style || {}, dec = (st.textDecorationLine || st.textDecoration || '');
  const colour = hexOf(t === 'FONT' ? n.getAttribute('color') : st.color);
  if (colour) h = '<span style="color:' + colour + '">' + h + '</span>';
  if (/line-through/.test(dec) || ['S', 'STRIKE', 'DEL'].includes(t)) h = '<s>' + h + '</s>';
  if (/underline/.test(dec) || t === 'U') h = '<u>' + h + '</u>';
  if (/overline/.test(dec) || t === 'O') h = '<o>' + h + '</o>';
  if (st.fontStyle === 'italic' || ['I', 'EM'].includes(t)) h = '<i>' + h + '</i>';
  if (/bold|[6-9]00/.test(st.fontWeight || '') || ['B', 'STRONG'].includes(t)) h = '<b>' + h + '</b>';
  return h;
}
function lyLines(root) {
  const out = []; let cur = '';
  const flush = () => { const d = document.createElement('div'); d.innerHTML = cur.replace(/<r><\/r>/g, 'そ'); const text = d.textContent.trim(); if (text) out.push({ text, html: cur.trim() }); cur = ''; };
  const walk = (node) => { for (const c of node.childNodes) {
    if (c.nodeType === 1 && ['DIV', 'P', 'LI'].includes(c.tagName)) { flush(); walk(c); flush(); }
    else if (c.nodeType === 1 && c.tagName === 'BR') flush();
    else cur += lyInline(c);
  } };
  walk(root); flush(); return out;
}
function lyShow() { $('navLyrics').innerHTML = DM.lines.map((l) => '<div>' + (l.html || escH(l.text)) + '</div>').join(''); DM.edited = false; }
async function loadPrompter() {
  DM.lines = []; $('navLyricsHint').textContent = '';
  if (!S.song) return;
  try { DM.lines = (await (await fetch('/api/songs/' + S.song.id + '/prompter')).json()).lines || []; } catch (e) {}
  lyShow(); dmBuild();
}
async function savePrompter(say) {
  if (!S.song) return;
  try {
    const r = await fetch('/api/songs/' + S.song.id + '/prompter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines: DM.lines }) });
    if (!r.ok) throw new Error((await r.json()).error || 'not saved');
    if (say) $('navLyricsHint').textContent = 'Saved. ' + DM.lines.length + ' lines.';
  } catch (e) { $('navLyricsHint').textContent = 'Not saved: ' + (e.message || e); }
}
function lyTake() {      // a line keeps its emotion, volume and time when its words did not change
  const old = DM.lines.map((o) => Object.assign({}, o));
  DM.lines = lyLines($('navLyrics')).map((ln, i) => {
    const same = (old[i] && old[i].text === ln.text && !old[i]._u) ? old[i] : old.find((o, j) => o.text === ln.text && !o._u && Math.abs(j - i) < 4);
    if (same) same._u = true;
    return same ? Object.assign(ln, { emoji: same.emoji, vol: same.vol, t: same.t }) : ln;
  });
}
$('navLyricsSave').addEventListener('click', () => { lyTake(); dmBuild(); savePrompter(true); DM.edited = false; });
$('navLyrics').addEventListener('input', () => { DM.edited = true; $('navLyricsHint').textContent = 'Not saved yet.'; });
$('navLyrics').addEventListener('blur', () => { if (DM.edited) $('navLyricsSave').click(); });
$('navLyrics').addEventListener('keydown', (e) => e.stopPropagation());      // Space types a space here, it does not play
let lyRange = null;
document.addEventListener('selectionchange', () => { const sl = getSelection(); if (sl.rangeCount && $('navLyrics').contains(sl.anchorNode)) lyRange = sl.getRangeAt(0).cloneRange(); });
function lyApply(cmd, val) {
  if (lyRange) { const sl = getSelection(); sl.removeAllRanges(); sl.addRange(lyRange); }
  const sl = getSelection(), rg = sl.rangeCount ? sl.getRangeAt(0) : null, ed = $('navLyrics');
  if (!rg || !ed.contains(rg.commonAncestorContainer)) return;
  const unwrap = (el) => { while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el); el.remove(); };
  if (cmd === 'rest') {      // a rest mark at the cursor
    const r = document.createElement('r'); rg.collapse(false); rg.insertNode(r);
    rg.setStartAfter(r); rg.collapse(true); sl.removeAllRanges(); sl.addRange(rg);
  } else if (cmd === 'overline') {      // no built-in overline: wrap the picked words, or take it off when they already have it
    let up = rg.commonAncestorContainer; while (up && up !== ed && up.tagName !== 'O') up = up.parentNode;
    if (up && up !== ed) unwrap(up);
    else if (!rg.collapsed) { const o = document.createElement('o'); o.appendChild(rg.extractContents()); rg.insertNode(o); }
  } else {
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(cmd, false, val);
    if (cmd === 'removeFormat') ed.querySelectorAll('o').forEach((o) => { if (rg.intersectsNode(o)) unwrap(o); });
  }
  DM.edited = true; $('navLyricsHint').textContent = 'Not saved yet.';
  if (sl.rangeCount) lyRange = sl.getRangeAt(0).cloneRange();
}
document.querySelectorAll('#lyTools button[data-fmt]').forEach((b) => {
  b.addEventListener('mousedown', (e) => e.preventDefault());      // keep the picked words picked
  b.addEventListener('click', () => lyApply(b.dataset.fmt));
});
$('lyColour').addEventListener('input', () => lyApply('foreColor', $('lyColour').value));
$('lyColour').addEventListener('change', () => $('navLyrics').focus());

/* ---------- HER ASK 11/27: Demonstrate ----------
   The lyrics scroll with the line being sung in the middle; the lead's wave moves left under a play line in the middle;
   what plays is the Background. Lines with no start time are spread evenly between the ones that have one. */
function dmSpeaker(v) {
  const w = ['', '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/>', '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M18 7a7 7 0 0 1 0 10"/>',
    '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M18 7a7 7 0 0 1 0 10"/><path d="M20.5 4.5a10.5 10.5 0 0 1 0 15"/>'][v || 0];
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/>' + w + '</svg>';
}
function dmTimes() {
  const dur = S.len / S.sr || 1, n = DM.lines.length, ts = DM.lines.map((l) => (typeof l.t === 'number' ? l.t : null));
  const an = [[0, 0]]; ts.forEach((t, i) => { if (t != null) an.push([i, t]); }); an.push([n, dur]);
  for (let a = 0; a < an.length - 1; a++) {
    const [i0, t0] = an[a], [i1, t1] = an[a + 1];
    for (let i = i0; i < i1; i++) if (ts[i] == null) ts[i] = t0 + ((i - i0) / (i1 - i0)) * (t1 - t0);
  }
  return ts;
}
function dmBuild() {
  const box = $('dmLines'); box.innerHTML = ''; DM.now = -1;
  if (dmOff()) { box.innerHTML = '<div class="dmLine now"><span></span><span class="txt">Add a song to the show</span><span></span></div>'; return; }
  if (!DM.lines.length) { box.innerHTML = '<div class="dmLine now"><span></span><span class="txt">Type the lyrics on Navigate</span><span></span></div>'; return; }
  DM.lines.forEach((l, i) => {
    const row = document.createElement('div'); row.className = 'dmLine';
    const emo = document.createElement('button'); emo.type = 'button';
    const paintEmo = () => { emo.textContent = l.emoji || '🙂'; emo.classList.toggle('empty', !l.emoji); emo.title = 'Emotion: ' + ((DM_EMO.find((e) => e[0] === l.emoji) || [])[1] || 'not set'); };
    paintEmo(); emo.addEventListener('click', (e) => { e.stopPropagation(); dmPickEmo(i, paintEmo, emo); });
    const txt = document.createElement('span'); txt.className = 'txt'; txt.innerHTML = l.html || escH(l.text);
    txt.title = 'While the song plays, click to start this line here';
    txt.addEventListener('click', () => {
      const t = S.pos / S.sr;
      if (S.playing) { l.t = Math.round(t * 100) / 100; savePrompter(); $('dmHint').textContent = 'Line ' + (i + 1) + ' starts at ' + fmt(t) + '.'; DM.now = -1; }
      else seek(dmTimes()[i]);
    });
    const vol = document.createElement('button'); vol.type = 'button';
    const paintVol = () => { vol.innerHTML = dmSpeaker(l.vol); vol.title = 'Volume: ' + (DM_VOL[l.vol || 0] || 'not set'); vol.classList.toggle('empty', !l.vol); };
    paintVol(); vol.addEventListener('click', () => { l.vol = ((l.vol || 0) + 1) % 4 || undefined; paintVol(); savePrompter(); });
    row.append(emo, txt, vol); box.appendChild(row);
  });
  dmSize();
}
function dmPickEmo(i, paint, btn) {
  const pk = $('dmEmoPick'); pk.innerHTML = '';
  DM_EMO.forEach(([e, name]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = e || '✕'; b.title = name;
    b.addEventListener('click', () => { DM.lines[i].emoji = e || undefined; paint(); pk.hidden = true; savePrompter(); });
    pk.appendChild(b);
  });
  const r = btn.getBoundingClientRect(); pk.style.left = r.left + 'px'; pk.style.top = (r.bottom + 6) + 'px'; pk.hidden = false;
}
document.addEventListener('click', (e) => { if (!$('dmEmoPick').hidden && !$('dmEmoPick').contains(e.target)) $('dmEmoPick').hidden = true; });
function dmSize() { document.querySelectorAll('.dmLine .txt').forEach((x) => { x.style.fontSize = $('dmSize').value + 'px'; }); DM.now = -1; }
$('dmSize').addEventListener('input', dmSize);
function dmLineAt(t) { const ts = dmTimes(); let k = 0; for (let i = 0; i < ts.length; i++) if (ts[i] <= t + 0.05) k = i; return k; }
function dmFollow(t) {
  if (!DM.lines.length) return;
  const k = dmLineAt(t);
  if (k === DM.now) return;
  DM.now = k;
  const rows = $('dmLines').children; [...rows].forEach((r, i) => r.classList.toggle('now', i === k));
  const row = rows[k], vh = $('dmPrompter').clientHeight;      // the line being sung sits in the middle
  if (row) $('dmLines').style.transform = 'translateY(' + Math.round(vh / 2 - row.offsetTop - row.offsetHeight / 2) + 'px)';
}
const DM_SPAN = 12;      // seconds of the lead shown across the moving wave
function drawDmWave(t) {
  const c = $('dmWave'); if (!c.clientWidth || !S.dense) return;
  const { g, w, h } = fit(c), pk = S.dense[leadIndex()]; if (!pk) return;
  if (!pk._top) pk._top = Math.max(0.02, ...pk);
  g.clearRect(0, 0, w, h);
  const secs = S.sections || [], mid = h / 2, per = DM_SPAN / w;
  for (let x = 0; x < w; x++) {
    const ta = t + (x - w / 2) * per; if (ta < 0 || ta > S.len / S.sr) continue;
    let k = -1; for (let j = 0; j < secs.length && secs[j].t <= ta; j++) k = j;
    g.fillStyle = secs.length ? (k < 0 ? WAVE_COLOURS.intro : waveColour(secs[k].label, secs[k])) : css('--accent');
    const a = Math.floor(ta * 50), e = Math.max(a + 1, Math.floor((ta + per) * 50));
    let v = 0; for (let q = a; q < e && q < pk.length; q++) if (pk[q] > v) v = pk[q];
    const bar = Math.max(1, (v / pk._top) * (h - 10)); g.fillRect(x, mid - bar / 2, 1, bar);
  }
  g.fillStyle = css('--white'); g.fillRect(w / 2 - 1, 0, 2, h);
}
$('dmWave').addEventListener('click', (ev) => { const r = $('dmWave').getBoundingClientRect(); seek(Math.max(0, S.pos / S.sr + (ev.clientX - r.left - r.width / 2) * DM_SPAN / r.width)); DM.now = -1; });

/* the show: songs one after another, and the time left */
function dmSaveShow() { try { localStorage.setItem('show', JSON.stringify(DM.show)); } catch (e) {} }
const REST_FONT = "'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif";      // HER ASK 11/27: the rest is そ in a sans that sits with the teleprompter font
function dmIsWarmup(id) { const s = (S.songs || []).find((x) => x.id === id); return !!(s && s.warmup); }
function dmOff() { return !S.song || dmIsWarmup(S.song.id); }   // a warmup never plays on Demonstrate
async function dmEnter() {
  if (S.song && dmIsWarmup(S.song.id)) {
    setPlaying(false);
    if (DM.show.length) { $('songSelect').value = DM.show[0]; placeSongMenu(); await loadSong(DM.show[0]); }
    else { dmBuild(); const c = $('dmWave'); if (c.clientWidth) { const { g, w, h } = fit(c); g.clearRect(0, 0, w, h); } $('dmLeft').textContent = ''; }
  }
  dmShowRender();
}
function dmFillAdd() {
  const sel = $('dmAdd'); sel.innerHTML = '<option value="">Add a song</option>';
  // HER RULE 11/27: no warmups on the Demonstrate page
  (S.songs || []).filter((x) => x.state === 'ready' && !x.warmup).forEach((x) => { const o = document.createElement('option'); o.value = x.id; o.textContent = x.title; sel.appendChild(o); });
  DM.show = DM.show.filter((id) => (S.songs || []).some((x) => x.id === id && !x.warmup));
}
$('dmAdd').addEventListener('change', () => {
  const id = $('dmAdd').value; $('dmAdd').value = ''; $('dmAdd').blur(); if (!id) return;
  if (!DM.show.length && S.song && S.song.id !== id && !dmIsWarmup(S.song.id)) DM.show.push(S.song.id);      // the open song is the first one
  DM.show.push(id); dmSaveShow(); dmShowRender();
});
async function dmShowRender() {
  const box = $('dmShow'); box.innerHTML = '';
  const list = DM.show.length ? DM.show : (S.song && !dmIsWarmup(S.song.id) ? [S.song.id] : []);
  list.forEach((id, i) => {
    const sg = (S.songs || []).find((x) => x.id === id); if (!sg) return;
    const c = document.createElement('span'); c.className = 'dmChip' + (S.song && S.song.id === id ? ' now' : '');
    c.innerHTML = '<span style="cursor:pointer">' + (i + 1) + '. ' + escH(sg.warmup_name || sg.title) + '</span>';
    c.firstChild.addEventListener('click', () => { if (!S.song || S.song.id !== id) { $('songSelect').value = id; $('songSelect').dispatchEvent(new Event('change')); setTimeout(dmShowRender, 50); } });
    if (DM.show.length) {
      if (i > 0) { const up = document.createElement('button'); up.className = 'small'; up.textContent = '←'; up.title = 'Earlier in the show'; up.addEventListener('click', () => { DM.show.splice(i - 1, 0, DM.show.splice(i, 1)[0]); dmSaveShow(); dmShowRender(); }); c.appendChild(up); }
      const x = document.createElement('button'); x.className = 'small'; x.textContent = '✕'; x.title = 'Take it out of the show'; x.addEventListener('click', () => { DM.show.splice(i, 1); dmSaveShow(); dmShowRender(); }); c.appendChild(x);
    }
    box.appendChild(c);
  });
  for (const id of list) if (DM.dur[id] == null) { try { DM.dur[id] = (await (await fetch('/songs/' + id + '/analysis.json')).json()).duration || 0; } catch (e) { DM.dur[id] = 0; } }
}
function dmTimer() {
  const sp = S.tempo || 1, here = Math.max(0, (S.len - S.pos) / S.sr);
  const i = S.song ? DM.show.indexOf(S.song.id) : -1;
  const after = i < 0 ? 0 : DM.show.slice(i + 1).reduce((a, id) => a + (DM.dur[id] || 0), 0);
  $('dmLeft').textContent = fmt((here + after) / sp);
}
async function dmNext() {
  const i = S.song ? DM.show.indexOf(S.song.id) : -1, next = i >= 0 ? DM.show[i + 1] : null;
  if (!next) { if (DM.rec) dmRecord(false); return; }
  $('songSelect').value = next; placeSongMenu();
  await loadSong(next); dmShowRender(); DM.now = -1;
  setPlaying(true);
}

/* the camera, and recording: camera + microphone + Background, with the lyrics, dynamics and emotions if ticked */
async function dmCamera(on) {
  if (!DM) return;
  if (!on) { if (DM.stream) DM.stream.getTracks().forEach((t) => t.stop()); DM.stream = null; $('dmCam').srcObject = null; $('dmCamBtn').textContent = 'Camera on'; return; }
  try {
    DM.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
    $('dmCam').srcObject = DM.stream; $('dmCamBtn').textContent = 'Camera off'; $('dmHint').textContent = '';
  } catch (e) { $('dmHint').textContent = 'The camera did not start: ' + (e.message || e); }
}
$('dmCamBtn').addEventListener('click', () => { $('dmCamBtn').blur(); if (DM.rec) return; dmCamera(!DM.stream); });
$('dmPlay').addEventListener('click', () => { $('dmPlay').blur(); if (dmOff()) { $('dmHint').textContent = 'Add a song to the show.'; return; } pressPlay(false); });
function dmRuns(html) {      // a styled line as pieces of text with their styles, for drawing on the video
  const d = document.createElement('div'); d.innerHTML = html; const out = [];
  const walk = (n, st) => { for (const c of n.childNodes) {
    if (c.nodeType === 3) { if (c.nodeValue) out.push(Object.assign({ text: c.nodeValue }, st)); continue; }
    if (c.nodeType !== 1) continue;
    if (c.tagName === 'R') { out.push(Object.assign({ text: '', rest: 1 }, st)); continue; }
    const s2 = Object.assign({}, st), t = c.tagName; if (t === 'O') s2.o = 1;
    if (t === 'B') s2.b = 1; if (t === 'I') s2.i = 1; if (t === 'U') s2.u = 1; if (t === 'S') s2.s = 1; if (c.style && c.style.color) s2.c = c.style.color;
    walk(c, s2);
  } };
  walk(d, {}); return out;
}
function dmDrawFrame() {
  const R = DM.rec; if (!R) return;
  const c = R.canvas, g = c.getContext('2d'), W = c.width, H = c.height, v = $('dmCam');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (v.videoWidth) {      // mirrored, filling the frame
    const sc = Math.max(W / v.videoWidth, H / v.videoHeight), vw = v.videoWidth * sc, vh = v.videoHeight * sc;
    g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(v, (W - vw) / 2, (H - vh) / 2, vw, vh); g.restore();
  }
  const wl = $('dmWithLyrics').checked, wv = $('dmWithVol').checked, we = $('dmWithEmo').checked;
  if ((wl || wv || we) && DM.lines.length) {
    const k = dmLineAt(S.pos / S.sr), fs = Math.round(+$('dmSize').value * H / 720), lh = fs * 1.5;
    if (wl) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(.42, 'rgba(0,0,0,.15)'); gr.addColorStop(.58, 'rgba(0,0,0,.15)'); gr.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    for (let j = k - 4; j <= k + 4; j++) {
      const l = DM.lines[j]; if (!l) continue;
      const y = H / 2 + (j - k) * lh; if (y < -lh || y > H + lh) continue;
      g.globalAlpha = j === k ? 1 : 0.45;
      if (j === k && wl) { g.fillStyle = 'rgba(229,169,60,.18)'; g.fillRect(0, y - lh / 2, W, lh); }
      if (we && l.emoji) { g.font = Math.round(fs * 0.9) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.emoji, fs * 1.4, y); }
      if (wv && l.vol) { const img = DM.vimg[l.vol]; if (img && img.complete) g.drawImage(img, W - fs * 2.1, y - fs * 0.7, fs * 1.4, fs * 1.4); }
      if (wl) {
        const runs = dmRuns(l.html || escH(l.text)); g.textBaseline = 'middle'; g.textAlign = 'left';
        const fam = getComputedStyle(document.body).fontFamily, fontOf = (r) => r.rest ? '700 ' + fs + 'px ' + REST_FONT : (r.i ? 'italic ' : '') + (r.b ? '800 ' : '700 ') + fs + 'px ' + fam;      // HER NOTE 11/27: the teleprompter keeps the old font
        let tot = 0; runs.forEach((r) => { g.font = fontOf(r); r.w = r.rest ? g.measureText('そ').width + fs * 0.24 : g.measureText(r.text).width; tot += r.w; });
        let x = (W - tot) / 2;
        g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 6;
        runs.forEach((r) => {
          g.font = fontOf(r); g.fillStyle = r.c || '#fff';
          if (r.rest) g.fillText('そ', x + fs * 0.12, y);      // the rest: そ, the same as on screen, in the line's colour
          else g.fillText(r.text, x, y);
          if (r.o) g.fillRect(x, y - fs * 0.48, r.w, Math.max(2, fs / 14));      // just above its own word
          if (r.u) g.fillRect(x, y + fs * 0.55, r.w, Math.max(2, fs / 14));
          if (r.s) g.fillRect(x, y, r.w, Math.max(2, fs / 14));
          x += r.w;
        });
        g.shadowBlur = 0;
      }
    }
    g.globalAlpha = 1;
  }
  if (R.on) R.raf = requestAnimationFrame(dmDrawFrame);
}
async function dmRecord(on) {
  if (!on) {
    const R = DM.rec; if (!R) return;
    R.on = false; cancelAnimationFrame(R.raf); try { R.mr.stop(); } catch (e) {}
    return;
  }
  if (!S.song) return;
  if (!DM.stream) await dmCamera(true);
  if (!DM.stream) return;
  try {
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const W = 1280, H = 720, canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const dest = S.ctx.createMediaStreamDestination(), micSrc = S.ctx.createMediaStreamSource(mic);
    S.node.connect(dest); micSrc.connect(dest);
    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6000000 }), chunks = [];
    DM.vimg = [null, 1, 2, 3].map((v) => { if (!v) return null; const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(dmSpeaker(v).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, '#E5A93C')); return im; });
    const R = DM.rec = { on: true, canvas, mr, mic, dest, micSrc, at: new Date(), title: S.song.title };
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      try { S.node.disconnect(dest); } catch (e) {} try { micSrc.disconnect(); } catch (e) {} mic.getTracks().forEach((t) => t.stop());
      const ext = /mp4/.test(type) ? 'mp4' : 'webm', d = R.at, p2 = (n) => String(n).padStart(2, '0');
      $('dmHint').textContent = 'Saving the video.';
      recSave(new Blob(chunks, { type }), 'demonstrate', recName(R.title, 'Demonstrate', d, ext))
        .then((j) => { $('dmHint').textContent = 'Saved ' + j.name + ' in Downloads/' + j.folder + '.'; })
        .catch((e) => { $('dmHint').textContent = 'The video was not saved: ' + (e.message || e); });
      DM.rec = null; $('dmRec').classList.remove('on'); $('dmRec').textContent = '● Record';
    };
    mr.start(1000); dmDrawFrame();
    $('dmRec').classList.add('on'); $('dmRec').textContent = '■ Stop'; $('dmHint').textContent = 'Recording.';
    if (!S.playing) setPlaying(true);
  } catch (e) { $('dmHint').textContent = 'The recording did not start: ' + (e.message || e); DM.rec = null; }
}
$('dmRec').addEventListener('click', () => { $('dmRec').blur(); if (!DM.rec && dmOff()) { $('dmHint').textContent = 'Add a song to the show.'; return; } dmRecord(!DM.rec); });

/* 11/27 fix: the page opens on the saved tab before Calibrate's and Demonstrate's code above has loaded, so those two open again here */
{ let s = 'navigate'; try { s = localStorage.getItem('section') || s; } catch (e) {} if (s === 'calibrate' || s === 'demonstrate') showSection(s); }

/* HER ASK 11/27: the Navigate colour choices are named colours, each with its light version, instead of colour codes */
const SWATCHES = [['Red', '#D93A3A', '#F6B3B3'], ['Orange', '#F28A1E', '#FFD19A'], ['Yellow', '#E8C21A', '#FFF0A3'], ['Green', '#43A047', '#BDE5A8'],
  ['Blue', '#2F78D0', '#B5D8F5'], ['Purple', '#8A4FC7', '#D9C6F2'], ['Grey', '#6E6E6E', '#D0D0D0']];
function swPaint() {
  document.querySelectorAll('.swatches').forEach((box) => {
    const inp = $(box.dataset.for), v = (inp.value || '').toUpperCase();
    box.classList.toggle('off', inp.disabled);
    box.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.c === v));
  });
}
document.querySelectorAll('.swatches').forEach((box) => {
  const inp = $(box.dataset.for);
  [1, 2].forEach((k) => SWATCHES.forEach(([name, ...c]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.c = c[k - 1]; b.style.background = c[k - 1];
    b.title = (k === 2 ? 'Light ' + name.toLowerCase() : name);
    b.addEventListener('mousedown', (e) => e.preventDefault());      // keep the picked words picked
    b.addEventListener('click', () => {
      inp.value = b.dataset.c; inp.dispatchEvent(new Event('input')); inp.dispatchEvent(new Event('change')); swPaint();
    });
    box.appendChild(b);
  }));
});
swPaint();
