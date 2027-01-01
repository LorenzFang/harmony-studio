import {
  INSTRUMENTS,
  ALL_GM_INSTRUMENTS,
  TEXTURES,
  RealDawAudioEngine,
  WavMicRecorder,
} from "./sampler-engine.js";
import { FX_CATALOG } from "./fx-rack.js";
import { PROJECT_TEMPLATES, CLASSIC_PROGRESSIONS } from "./daw-templates.js";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const TRACK_COLORS = ["#f59e0b", "#38bdf8", "#a78bfa", "#34d399", "#fb7185", "#fb923c", "#2dd4bf"];
const QUICK_CHORDS = [
  "C", "Cmaj7", "Dm", "Dm7", "Em", "Em7", "F", "Fmaj7",
  "G", "G7", "Am", "Am7", "Am9", "Bb", "E7", "Cm",
];

function midiToName(m) {
  return `${NOTE_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

const els = {
  templateSelect: document.getElementById("templateSelect"),
  btnRewind: document.getElementById("btnRewind"),
  btnPlay: document.getElementById("btnPlay"),
  btnLoop: document.getElementById("btnLoop"),
  btnMetro: document.getElementById("btnMetro"),
  lcdPos: document.getElementById("lcdPos"),
  lcdKey: document.getElementById("lcdKey"),
  timeSigSelect: document.getElementById("timeSigSelect"),
  bpmInput: document.getElementById("bpmInput"),
  barsSelect: document.getElementById("barsSelect"),
  btnHumRecord: document.getElementById("btnHumRecord"),
  humFileInput: document.getElementById("humFileInput"),
  btnExportMidi: document.getElementById("btnExportMidi"),
  statusDot: document.getElementById("statusDot"),
  statusText: document.getElementById("statusText"),
  cmdInput: document.getElementById("cmdInput"),
  btnRunCmd: document.getElementById("btnRunCmd"),
  btnAddTrack: document.getElementById("btnAddTrack"),
  barRuler: document.getElementById("barRuler"),
  arrangerLane: document.getElementById("arrangerLane"),
  chordLane: document.getElementById("chordLane"),
  tracksContainer: document.getElementById("tracksContainer"),
  selectedTrackLabel: document.getElementById("selectedTrackLabel"),
  noteDurSelect: document.getElementById("noteDurSelect"),
  btnRegenTrack: document.getElementById("btnRegenTrack"),
  btnClearTrack: document.getElementById("btnClearTrack"),
  pianoRollCanvas: document.getElementById("pianoRollCanvas"),
  humSummaryText: document.getElementById("humSummaryText"),
  humOptionsGrid: document.getElementById("humOptionsGrid"),
  classicProgGrid: document.getElementById("classicProgGrid"),
  mixerConsole: document.getElementById("mixerConsole"),
  chordPopover: document.getElementById("chordPopover"),
  cpTitle: document.getElementById("cpTitle"),
  cpInput: document.getElementById("cpInput"),
  cpApply: document.getElementById("cpApply"),
  cpClose: document.getElementById("cpClose"),
  cpQuick: document.getElementById("cpQuick"),
  fxRackGrid: document.getElementById("fxRackGrid"),
  atTonic: document.getElementById("atTonic"),
  atScale: document.getElementById("atScale"),
  atStrength: document.getElementById("atStrength"),
  atStrengthVal: document.getElementById("atStrengthVal"),
  atHumanize: document.getElementById("atHumanize"),
  atHumanizeVal: document.getElementById("atHumanizeVal"),
  btnAtRecord: document.getElementById("btnAtRecord"),
  atFileInput: document.getElementById("atFileInput"),
  btnAtHardPreset: document.getElementById("btnAtHardPreset"),
  btnAtNaturalPreset: document.getElementById("btnAtNaturalPreset"),
  btnAtPlay: document.getElementById("btnAtPlay"),
  btnAtDownload: document.getElementById("btnAtDownload"),
  atStatusText: document.getElementById("atStatusText"),
  atCanvas: document.getElementById("atCanvas"),
  browserSearch: document.getElementById("browserSearch"),
  browserCount: document.getElementById("browserCount"),
  browserGrid: document.getElementById("browserGrid"),
  smpFileInput: document.getElementById("smpFileInput"),
  btnSmpRec: document.getElementById("btnSmpRec"),
  smpSepMode: document.getElementById("smpSepMode"),
  stemTabs: document.getElementById("stemTabs"),
  smpRangeLabel: document.getElementById("smpRangeLabel"),
  smpWaveCanvas: document.getElementById("smpWaveCanvas"),
  btnSmpReverse: document.getElementById("btnSmpReverse"),
  smpPitch: document.getElementById("smpPitch"),
  smpPitchVal: document.getElementById("smpPitchVal"),
  smpSpeed: document.getElementById("smpSpeed"),
  smpSpeedVal: document.getElementById("smpSpeedVal"),
  btnSmpProcessPlay: document.getElementById("btnSmpProcessPlay"),
  btnSmpSavePad: document.getElementById("btnSmpSavePad"),
  btnSmpDownload: document.getElementById("btnSmpDownload"),
  smpStatusText: document.getElementById("smpStatusText"),
  btnAutoChop: document.getElementById("btnAutoChop"),
  mpcGrid: document.getElementById("mpcGrid"),
  btnAiBrain: document.getElementById("btnAiBrain"),
  theoryBadge: document.getElementById("theoryBadge"),
  aiModal: document.getElementById("aiModal"),
  aiClose: document.getElementById("aiClose"),
  aiStatusNote: document.getElementById("aiStatusNote"),
  aiProvider: document.getElementById("aiProvider"),
  aiApiKey: document.getElementById("aiApiKey"),
  aiBaseUrl: document.getElementById("aiBaseUrl"),
  aiModel: document.getElementById("aiModel"),
  aiSave: document.getElementById("aiSave"),
};

let latestTheory = null;

// DAW Project State
let project = {
  title: "肖邦式夜曲",
  bpm: 76,
  beatsPerBar: 3,
  totalBars: 8,
  humanize: 0.35,
  masterReverb: 0.3,
  masterVolume: 0.88,
  keyLabel: "A 小调 (A minor)",
  arranger: [],
  chordTrack: [],
  tracks: [],
};

let selectedTrackId = null;
let editingChordIndex = -1;
let humOptions = [];

function setStatus(msg, color = "#34d399") {
  els.statusText.textContent = msg;
  els.statusDot.style.background = color;
}

const audio = new RealDawAudioEngine(
  (status) => setStatus(status, status.includes("加载") ? "#f59e0b" : "#34d399"),
  (beat, playing) => updatePlayheads(beat, playing)
);
audio.getTracks = () => project.tracks;

// ---- Backend music21 Chord-Following Arrangement ----
async function refreshFollowTrack(track) {
  if (!track.followChords || track.texture === "free") return;
  try {
    const res = await fetch("/api/arrange-chords", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chordTrack: project.chordTrack,
        texture: track.texture,
        beatsPerBar: project.beatsPerBar,
        humanize: project.humanize,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      track.notes = data.notes;
    }
  } catch (err) {
    setStatus(`和弦声部推导失败：${err.message}`, "#f43f5e");
  }
}

async function refreshAllFollowingTracks() {
  await Promise.all(project.tracks.filter((t) => t.followChords).map((t) => refreshFollowTrack(t)));
  renderTracks();
  renderPianoRoll();
  await refreshTheoryAudit();
  syncLiveStateToServer();
}

async function refreshTheoryAudit() {
  try {
    const res = await fetch("/api/theory/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chordTrack: project.chordTrack,
        tracks: project.tracks,
        keyLabel: project.keyLabel,
      }),
    });
    const data = await res.json();
    if (data.ok && data.theory) {
      applyTheoryBadge(data.theory);
    }
  } catch {}
}

function applyTheoryBadge(theory) {
  latestTheory = theory;
  if (!els.theoryBadge) return;
  const warn = !theory.rigorous || theory.range_issues?.length > 0;
  els.theoryBadge.classList.toggle("warn", warn);
  els.theoryBadge.textContent = `乐理 ${theory.voice_leading_score}分 · ${theory.cadence.split(" ")[0]}${theory.range_issues?.length ? " · ⚠音域越界" : " ✓"}`;
  els.theoryBadge.title = [
    `调性: ${theory.key}`,
    `终止式: ${theory.cadence}`,
    `声部连接平滑度: ${theory.voice_leading_score}% (均跳 ${theory.avg_voice_leap_semitones} 半音)`,
    `平行五/八度: ${theory.parallel_5th_8th_count}`,
    ...(theory.range_issues || ["所有声部均在真实乐器演奏音域内"]),
  ].join("\n");
  renderGlobalLanes();
}

function syncLiveStateToServer() {
  fetch("/api/live/state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(project),
  }).catch(() => {});
}

// ---- Load Project Template ----
async function loadTemplate(templateId) {
  const tpl = PROJECT_TEMPLATES[templateId] || PROJECT_TEMPLATES.chopin_nocturne;
  audio.stop(true);
  els.btnPlay.textContent = "▶ 播放";
  els.btnPlay.classList.remove("playing");

  project = {
    title: tpl.name,
    bpm: tpl.bpm,
    beatsPerBar: tpl.beatsPerBar,
    totalBars: tpl.totalBars,
    humanize: 0.35,
    masterReverb: 0.3,
    masterVolume: 0.88,
    keyLabel: tpl.keyLabel,
    arranger: structuredClone(tpl.arranger),
    chordTrack: structuredClone(tpl.chordTrack),
    tracks: structuredClone(tpl.tracks),
  };

  selectedTrackId = project.tracks[0]?.id || null;
  syncTopControls();
  renderGlobalLanes();
  await refreshAllFollowingTracks();
  renderMixer();
  setStatus(`已载入工程：${tpl.name} · 点击播放试听真实乐器采样`, "#38bdf8");
}

function syncTopControls() {
  audio.bpm = project.bpm;
  audio.beatsPerBar = project.beatsPerBar;
  audio.totalBars = project.totalBars;
  els.bpmInput.value = String(project.bpm);
  els.timeSigSelect.value = String(project.beatsPerBar);
  els.barsSelect.value = String(project.totalBars);
  els.lcdKey.textContent = project.keyLabel;
  els.lcdPos.textContent = "01.1";
}

// ---- Render Global Lanes (Ruler, Arranger, Chord Track) ----
function renderGlobalLanes() {
  // Bar Ruler
  els.barRuler.innerHTML = "";
  for (let b = 0; b < project.totalBars; b++) {
    const el = document.createElement("div");
    el.className = "ruler-bar";
    el.textContent = `${b + 1}`;
    el.addEventListener("click", () => {
      const targetBeat = b * project.beatsPerBar;
      audio.playheadBeat = targetBeat;
      audio.scheduledUpToBeat = targetBeat - 0.001;
      updatePlayheads(targetBeat, audio.isPlaying);
    });
    els.barRuler.appendChild(el);
  }

  // Arranger Track
  els.arrangerLane.innerHTML = "";
  for (const sec of project.arranger) {
    const el = document.createElement("div");
    el.className = "arranger-block";
    el.style.flex = `${sec.lengthBars} 0 0`;
    el.style.background = sec.color || "#60a5fa";
    el.textContent = `${sec.name} (${sec.lengthBars}小节)`;
    els.arrangerLane.appendChild(el);
  }

  // Chord Track (Studio One signature clickable chord blocks + music21 Roman Numerals)
  els.chordLane.innerHTML = "";
  const romanMap = new Map((latestTheory?.roman_analysis || []).map((r) => [r.bar, r]));
  project.chordTrack.forEach((ch, idx) => {
    const el = document.createElement("button");
    el.className = "chord-block";
    el.style.flex = `${ch.lengthBars} 0 0`;
    const rInfo = romanMap.get(ch.bar);
    el.innerHTML = `<span>${ch.symbol}</span>${rInfo ? `<span class="chord-roman">${rInfo.roman} · ${rInfo.function.slice(-1)}</span>` : ""}`;
    el.title = `第 ${ch.bar + 1} 小节: ${ch.symbol}${rInfo ? ` (${rInfo.roman} / ${rInfo.function})` : ""} · 点击修改，所有跟随轨道自动重配`;
    el.addEventListener("click", () => openChordPopover(idx));
    els.chordLane.appendChild(el);
  });
}

// ---- Render Multi-Track Arrangement ----
function renderTracks() {
  els.tracksContainer.innerHTML = "";
  for (const tr of project.tracks) {
    const row = document.createElement("div");
    row.className = `track-row ${tr.id === selectedTrackId ? "selected" : ""}`;
    row.style.setProperty("--track-color", tr.color);

    // Header
    const header = document.createElement("div");
    header.className = "track-header";
    header.addEventListener("click", (e) => {
      if (["SELECT", "INPUT", "BUTTON"].includes(e.target.tagName)) return;
      selectTrack(tr.id);
    });

    const instOptions = INSTRUMENTS.map(
      (i) => `<option value="${i.id}" ${i.id === tr.instrument ? "selected" : ""}>${i.name}</option>`
    ).join("");
    const texOptions = TEXTURES.map(
      (t) => `<option value="${t.id}" ${t.id === tr.texture ? "selected" : ""}>${t.name}</option>`
    ).join("");

    header.innerHTML = `
      <div class="th-top">
        <span class="th-dot"></span>
        <input class="th-name" value="${tr.name}" />
        <button class="th-mini-btn ${tr.followChords ? "f-on" : ""}" data-act="follow" title="跟随顶部和弦轨 (Follow Chords)">🔗</button>
        <button class="th-mini-btn ${tr.muted ? "m-on" : ""}" data-act="mute" title="静音">M</button>
        <button class="th-mini-btn ${tr.solo ? "s-on" : ""}" data-act="solo" title="独奏">S</button>
        <button class="th-mini-btn" data-act="del" title="删除轨道">✕</button>
      </div>
      <div class="th-selects">
        <select data-act="inst">${instOptions}</select>
        <select data-act="tex">${texOptions}</select>
      </div>
      <div class="th-bottom">
        <input type="range" min="0" max="1" step="0.01" value="${tr.volume}" data-act="vol" />
      </div>
    `;

    // Bind header events
    header.querySelector(".th-name").addEventListener("input", (e) => {
      tr.name = e.target.value;
      if (tr.id === selectedTrackId) els.selectedTrackLabel.textContent = `当前轨道：${tr.name}`;
      renderMixer();
    });
    header.querySelector('[data-act="follow"]').addEventListener("click", async () => {
      tr.followChords = !tr.followChords;
      if (tr.followChords && tr.texture === "free") tr.texture = "classical_arpeggio";
      await refreshFollowTrack(tr);
      renderTracks();
      renderPianoRoll();
    });
    header.querySelector('[data-act="mute"]').addEventListener("click", () => {
      tr.muted = !tr.muted;
      audio.syncTrackMix(project.tracks);
      renderTracks();
      renderMixer();
    });
    header.querySelector('[data-act="solo"]').addEventListener("click", () => {
      tr.solo = !tr.solo;
      audio.syncTrackMix(project.tracks);
      renderTracks();
      renderMixer();
    });
    header.querySelector('[data-act="del"]').addEventListener("click", () => {
      if (project.tracks.length <= 1) return setStatus("至少保留 1 条乐器轨道。", "#f59e0b");
      project.tracks = project.tracks.filter((x) => x.id !== tr.id);
      if (selectedTrackId === tr.id) selectedTrackId = project.tracks[0].id;
      renderTracks();
      renderPianoRoll();
      renderMixer();
    });
    header.querySelector('[data-act="inst"]').addEventListener("change", async (e) => {
      tr.instrument = e.target.value;
      await audio.ensureSampler(tr).catch(() => {});
      renderMixer();
    });
    header.querySelector('[data-act="tex"]').addEventListener("change", async (e) => {
      tr.texture = e.target.value;
      tr.followChords = tr.texture !== "free";
      if (tr.followChords) await refreshFollowTrack(tr);
      renderTracks();
      renderPianoRoll();
    });
    header.querySelector('[data-act="vol"]').addEventListener("input", (e) => {
      tr.volume = Number(e.target.value);
      audio.syncTrackMix(project.tracks);
      renderMixer();
    });

    // Clip lane with miniature MIDI preview
    const lane = document.createElement("div");
    lane.className = "track-clip-lane";
    lane.addEventListener("click", () => selectTrack(tr.id));

    const canvas = document.createElement("canvas");
    canvas.className = "clip-canvas";
    canvas.width = 920;
    canvas.height = 80;
    drawMiniClip(canvas, tr);

    const ph = document.createElement("div");
    ph.className = "playhead-line";
    ph.style.left = `${(audio.playheadBeat / (project.totalBars * project.beatsPerBar)) * 100}%`;

    lane.append(canvas, ph);
    row.append(header, lane);
    els.tracksContainer.appendChild(row);
  }
}

function drawMiniClip(canvas, track) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Bar grid lines
  const totalBeats = project.totalBars * project.beatsPerBar;
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  for (let b = 0; b <= project.totalBars; b++) {
    const x = (b / project.totalBars) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Subtle clip background
  if (track.notes?.length) {
    ctx.fillStyle = `${track.color}22`;
    ctx.fillRect(2, 6, w - 4, h - 12);
    ctx.strokeStyle = `${track.color}88`;
    ctx.strokeRect(2, 6, w - 4, h - 12);

    const midis = track.notes.map((n) => n.midi);
    const minM = Math.min(...midis) - 3;
    const maxM = Math.max(...midis) + 3;
    const span = Math.max(12, maxM - minM);

    ctx.fillStyle = track.color;
    for (const n of track.notes) {
      const x = (n.startBeat / totalBeats) * w;
      const nw = Math.max(4, (n.durationBeats / totalBeats) * w - 1);
      const y = h - 10 - ((n.midi - minM) / span) * (h - 20);
      ctx.fillRect(x, y - 2, nw, 4);
    }
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.font = "12px sans-serif";
    ctx.fillText("空白轨 · 点右上角「● 哼唱作曲」或在下方钢琴卷帘自由画音符", 14, h / 2 + 4);
  }
}

function selectTrack(trackId) {
  selectedTrackId = trackId;
  const tr = project.tracks.find((t) => t.id === trackId);
  if (tr) els.selectedTrackLabel.textContent = `当前轨道：${tr.name}`;
  renderTracks();
  renderPianoRoll();
}

function getSelectedTrack() {
  return project.tracks.find((t) => t.id === selectedTrackId) || project.tracks[0];
}

// ---- Chord-Aware Studio One Piano Roll ----
const PR_HIGH = 84; // C6
const PR_LOW = 40;  // E2
const PR_ROW_H = 14;
const PR_KEY_W = 52;
const PR_BEAT_W = 56;

function renderPianoRoll() {
  const tr = getSelectedTrack();
  if (!tr) return;
  els.selectedTrackLabel.textContent = `当前轨道：${tr.name}（${tr.notes.length} 音符）`;

  const totalBeats = project.totalBars * project.beatsPerBar;
  const rows = PR_HIGH - PR_LOW + 1;
  const canvas = els.pianoRollCanvas;
  canvas.width = PR_KEY_W + totalBeats * PR_BEAT_W;
  canvas.height = rows * PR_ROW_H;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let m = PR_HIGH; m >= PR_LOW; m--) {
    const rowIdx = PR_HIGH - m;
    const y = rowIdx * PR_ROW_H;
    const isBlack = [1, 3, 6, 8, 10].includes(m % 12);

    // Row background
    ctx.fillStyle = isBlack ? "#11141b" : "#171b24";
    ctx.fillRect(PR_KEY_W, y, canvas.width - PR_KEY_W, PR_ROW_H);

    // Left piano key
    ctx.fillStyle = isBlack ? "#1e222c" : "#d8dee9";
    ctx.fillRect(0, y, PR_KEY_W - 2, PR_ROW_H - 1);
    if (m % 12 === 0 || m % 12 === 5 || m % 12 === 9) {
      ctx.fillStyle = isBlack ? "#94a3b8" : "#111";
      ctx.font = "9.5px monospace";
      ctx.fillText(midiToName(m), 6, y + 10);
    }

    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.beginPath();
    ctx.moveTo(PR_KEY_W, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Beat & Bar vertical lines
  for (let b = 0; b <= totalBeats * 2; b++) {
    const beat = b * 0.5;
    const x = PR_KEY_W + beat * PR_BEAT_W;
    const isBar = Math.abs(beat % project.beatsPerBar) < 1e-4;
    const isWholeBeat = Math.abs(beat % 1) < 1e-4;
    ctx.strokeStyle = isBar
      ? "rgba(56, 189, 248, 0.32)"
      : isWholeBeat
      ? "rgba(255,255,255,0.1)"
      : "rgba(255,255,255,0.035)";
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  // Draw notes
  for (const n of tr.notes || []) {
    if (n.midi < PR_LOW || n.midi > PR_HIGH) continue;
    const x = PR_KEY_W + n.startBeat * PR_BEAT_W;
    const nw = Math.max(8, n.durationBeats * PR_BEAT_W - 2);
    const y = (PR_HIGH - n.midi) * PR_ROW_H + 1;

    ctx.fillStyle = tr.color || "#38bdf8";
    ctx.fillRect(x, y, nw, PR_ROW_H - 2);
    ctx.strokeStyle = "#ffffffaa";
    ctx.strokeRect(x, y, nw, PR_ROW_H - 2);
    if (nw > 24) {
      ctx.fillStyle = "#081018";
      ctx.font = "bold 9px monospace";
      ctx.fillText(n.name || midiToName(n.midi), x + 3, y + 9);
    }
  }
}

// Click on Piano Roll to add / erase / audition notes
els.pianoRollCanvas.addEventListener("click", async (e) => {
  const tr = getSelectedTrack();
  if (!tr) return;
  const rect = els.pianoRollCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const midi = PR_HIGH - Math.floor(y / PR_ROW_H);
  if (midi < PR_LOW || midi > PR_HIGH) return;

  if (x < PR_KEY_W) {
    // Audition piano key on real sampled instrument!
    await audio.auditionNote(tr, midi, 0.85, 0.78);
    return;
  }

  const rawBeat = (x - PR_KEY_W) / PR_BEAT_W;
  const snapBeat = Math.floor(rawBeat * 2) / 2; // snap to 8th note

  // Check if clicking an existing note -> delete
  const hitIdx = tr.notes.findIndex(
    (n) => n.midi === midi && rawBeat >= n.startBeat && rawBeat <= n.startBeat + n.durationBeats
  );
  if (hitIdx >= 0) {
    tr.notes.splice(hitIdx, 1);
  } else {
    const dur = Number(els.noteDurSelect.value) || 1;
    tr.notes.push({
      startBeat: snapBeat,
      durationBeats: dur,
      midi,
      name: midiToName(midi),
      velocity: 0.78,
    });
    tr.notes.sort((a, b) => a.startBeat - b.startBeat);
    await audio.auditionNote(tr, midi, Math.min(1.2, dur * (60 / project.bpm)), 0.78);
  }
  renderPianoRoll();
  renderTracks();
});

// ---- Console Mixer ----
function renderMixer() {
  els.mixerConsole.innerHTML = "";
  for (const tr of project.tracks) {
    const strip = document.createElement("div");
    strip.className = "mix-strip";
    strip.innerHTML = `
      <div class="mix-title" style="color:${tr.color}">${tr.name}</div>
      <div class="mix-sub">${tr.instrument.replace(/_/g, " ")}</div>
      <label class="mix-fader-wrap"><span>音量 ${Math.round(tr.volume * 100)}%</span><input type="range" min="0" max="1" step="0.01" value="${tr.volume}" data-m="vol" /></label>
      <label class="mix-fader-wrap"><span>声像 ${tr.pan > 0 ? "R" : tr.pan < 0 ? "L" : "C"}</span><input type="range" min="-1" max="1" step="0.05" value="${tr.pan}" data-m="pan" /></label>
      <div style="display:flex;gap:6px">
        <button class="th-mini-btn ${tr.muted ? "m-on" : ""}" data-m="mute">M</button>
        <button class="th-mini-btn ${tr.solo ? "s-on" : ""}" data-m="solo">S</button>
      </div>
    `;
    strip.querySelector('[data-m="vol"]').addEventListener("input", (e) => {
      tr.volume = Number(e.target.value);
      audio.syncTrackMix(project.tracks);
      strip.querySelector(".mix-fader-wrap span").textContent = `音量 ${Math.round(tr.volume * 100)}%`;
    });
    strip.querySelector('[data-m="pan"]').addEventListener("input", (e) => {
      tr.pan = Number(e.target.value);
      audio.syncTrackMix(project.tracks);
    });
    strip.querySelector('[data-m="mute"]').addEventListener("click", () => {
      tr.muted = !tr.muted; audio.syncTrackMix(project.tracks); renderTracks(); renderMixer();
    });
    strip.querySelector('[data-m="solo"]').addEventListener("click", () => {
      tr.solo = !tr.solo; audio.syncTrackMix(project.tracks); renderTracks(); renderMixer();
    });
    els.mixerConsole.appendChild(strip);
  }

  // Master Console Strip
  const master = document.createElement("div");
  master.className = "mix-strip master";
  master.innerHTML = `
    <div class="mix-title" style="color:#38bdf8">MASTER 总线</div>
    <div class="mix-sub">音乐厅混响 &amp; 拟人度</div>
    <label class="mix-fader-wrap"><span>总音量</span><input type="range" min="0" max="1" step="0.01" value="${project.masterVolume}" id="mVol" /></label>
    <label class="mix-fader-wrap"><span>音乐厅混响</span><input type="range" min="0" max="0.8" step="0.01" value="${project.masterReverb}" id="mRev" /></label>
    <label class="mix-fader-wrap"><span>拟人呼吸感</span><input type="range" min="0" max="1" step="0.05" value="${project.humanize}" id="mHum" /></label>
  `;
  master.querySelector("#mVol").addEventListener("input", (e) => {
    project.masterVolume = Number(e.target.value);
    audio.setMasterVolume(project.masterVolume);
  });
  master.querySelector("#mRev").addEventListener("input", (e) => {
    project.masterReverb = Number(e.target.value);
    audio.setMasterReverb(project.masterReverb);
  });
  master.querySelector("#mHum").addEventListener("change", async (e) => {
    project.humanize = Number(e.target.value);
    await refreshAllFollowingTracks();
  });
  els.mixerConsole.appendChild(master);
}

// ---- Chord Assistant & Classic Progressions ----
function renderHarmonyAssistant() {
  els.classicProgGrid.innerHTML = "";
  for (const prog of CLASSIC_PROGRESSIONS) {
    const card = document.createElement("button");
    card.className = "prog-card";
    card.innerHTML = `
      <div class="prog-name">${prog.name}</div>
      <div class="prog-desc">${prog.desc}</div>
      <div class="prog-chords">${prog.chords.join(" · ")}</div>
    `;
    card.addEventListener("click", async () => {
      project.totalBars = prog.chords.length;
      project.keyLabel = prog.key;
      project.chordTrack = prog.chords.map((sym, i) => ({ bar: i, lengthBars: 1, symbol: sym }));
      syncTopControls();
      renderGlobalLanes();
      await refreshAllFollowingTracks();
      setStatus(`已套用「${prog.name}」到全局和弦轨，所有跟随声部已用 music21 自动重配！`, "#38bdf8");
    });
    els.classicProgGrid.appendChild(card);
  }

  els.humOptionsGrid.innerHTML = "";
  for (const opt of humOptions) {
    const card = document.createElement("button");
    card.className = "prog-card";
    card.innerHTML = `
      <div class="prog-name">✨ ${opt.name}</div>
      <div class="prog-desc">${opt.desc}</div>
      <div class="prog-chords">${opt.chords.map((c) => c.symbol).join(" · ")}</div>
    `;
    card.addEventListener("click", async () => {
      project.chordTrack = structuredClone(opt.chords);
      project.totalBars = Math.max(4, opt.chords.length);
      syncTopControls();
      renderGlobalLanes();
      await refreshAllFollowingTracks();
      setStatus(`已为你的哼唱套用「${opt.name}」和声方案！`, "#34d399");
    });
    els.humOptionsGrid.appendChild(card);
  }
}

// ---- Chord Picker Popover ----
function openChordPopover(idx) {
  editingChordIndex = idx;
  const ch = project.chordTrack[idx];
  els.cpTitle.textContent = `编辑第 ${ch.bar + 1} 小节和弦（全局跟随）`;
  els.cpInput.value = ch.symbol;
  els.chordPopover.classList.remove("hidden");
  els.cpInput.focus();
}

async function commitChordEdit(sym) {
  if (editingChordIndex < 0) return;
  project.chordTrack[editingChordIndex].symbol = sym.trim() || "C";
  els.chordPopover.classList.add("hidden");
  renderGlobalLanes();
  await refreshAllFollowingTracks();
  setStatus(`第 ${editingChordIndex + 1} 小节和弦已改为 ${sym} · 跟随轨已平滑重配声部`, "#38bdf8");
}

els.cpClose.addEventListener("click", () => els.chordPopover.classList.add("hidden"));
els.cpApply.addEventListener("click", () => commitChordEdit(els.cpInput.value));
els.cpInput.addEventListener("keydown", (e) => { if (e.key === "Enter") commitChordEdit(els.cpInput.value); });

for (const sym of QUICK_CHORDS) {
  const b = document.createElement("button");
  b.className = "cp-chip";
  b.textContent = sym;
  b.addEventListener("click", () => commitChordEdit(sym));
  els.cpQuick.appendChild(b);
}

// ---- Playhead UI Sync ----
function updatePlayheads(beat, playing) {
  const bar = Math.floor(beat / project.beatsPerBar) + 1;
  const beatInBar = Math.floor(beat % project.beatsPerBar) + 1;
  els.lcdPos.textContent = `${String(bar).padStart(2, "0")}.${beatInBar}`;

  const pct = (beat / (project.totalBars * project.beatsPerBar)) * 100;
  document.querySelectorAll(".playhead-line").forEach((el) => {
    el.style.left = `${pct}%`;
  });

  if (!playing) {
    els.btnPlay.textContent = "▶ 播放";
    els.btnPlay.classList.remove("playing");
  }
}

// ---- Hum-to-Score (WavMicRecorder -> librosa.pyin + music21) ----
const wavRecorder = new WavMicRecorder((lvl) => {
  if (wavRecorder.isRecording) {
    els.statusDot.style.background = lvl > 0.15 ? "#f43f5e" : "#f59e0b";
  }
});

async function submitAudioToHumToScore(blob, filename = "hum.wav") {
  setStatus("正在用 librosa.pyin 提取哼唱音高 & music21 判调配和声...", "#f59e0b");
  const fd = new FormData();
  fd.append("file", blob, filename);
  fd.append("bpm", String(project.bpm));
  fd.append("beats_per_bar", String(project.beatsPerBar));

  try {
    const res = await fetch("/api/hum-to-score", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setStatus(data.message || data.detail || "未识别到清晰哼唱旋律", "#f43f5e");
      return;
    }

    // Write melody into melody track (or selected non-following track)
    let target = project.tracks.find((t) => t.texture === "free") || getSelectedTrack();
    target.notes = data.notes;
    target.muted = false;
    selectedTrackId = target.id;

    // Auto-apply Romantic harmonization to Chord Track & store all 4 options
    project.keyLabel = data.detected_key.label;
    humOptions = data.harmonizations || [];
    const defaultOpt = humOptions[1] || humOptions[0];
    if (defaultOpt) {
      project.chordTrack = structuredClone(defaultOpt.chords);
      project.totalBars = Math.max(4, defaultOpt.chords.length);
    }

    // Ensure at least one accompaniment track is unmuted so the user hears rich harmonization!
    const accomp = project.tracks.find((t) => t.followChords);
    if (accomp) accomp.muted = false;

    syncTopControls();
    renderGlobalLanes();
    await refreshAllFollowingTracks();
    renderHarmonyAssistant();
    els.humSummaryText.textContent = `已识别你的哼唱：${data.notes.length} 个音符 · 判调 ${data.detected_key.label}（置信度 ${data.detected_key.confidence}）。已自动套用「${defaultOpt?.name}」，可随时点击下方卡片切换其他 3 套和声！`;
    setStatus(`✨ 哼唱作曲完成！判调 ${data.detected_key.label}，已自动生成和弦轨与伴奏声部`, "#34d399");
  } catch (err) {
    setStatus(`哼唱分析失败：${err.message}`, "#f43f5e");
  }
}

els.btnHumRecord.addEventListener("click", async () => {
  if (!wavRecorder.isRecording) {
    try {
      await wavRecorder.start();
      els.btnHumRecord.classList.add("recording");
      els.btnHumRecord.textContent = "■ 停止并自动配和声";
      setStatus("正在录制你的哼唱... 自由哼 2–8 秒，停止后 librosa + music21 自动判调并配好钢琴/弦乐和声！", "#f43f5e");
    } catch (err) {
      setStatus(`无法打开麦克风：${err.message}`, "#f43f5e");
    }
  } else {
    const wavBlob = wavRecorder.stop();
    els.btnHumRecord.classList.remove("recording");
    els.btnHumRecord.textContent = "● 哼唱作曲";
    await submitAudioToHumToScore(wavBlob, "hum-recording.wav");
  }
});

els.humFileInput.addEventListener("change", async () => {
  const f = els.humFileInput.files?.[0];
  if (!f) return;
  await submitAudioToHumToScore(f, f.name);
  els.humFileInput.value = "";
});

// ---- Universal AI Conductor (Zero Enumeration! Calls LLM + music21 Atomic Ops) ----
async function applyConductorPayload(data) {
  if (data.project) {
    project = data.project;
    if (!project.tracks.some((t) => t.id === selectedTrackId)) {
      selectedTrackId = project.tracks[0]?.id || null;
    }
    syncTopControls();
    renderTracks();
    renderPianoRoll();
    renderMixer();
  }
  if (Array.isArray(data.fx_updates) && data.fx_updates.length) {
    await audio.ensureContext().catch(() => {});
    for (const fx of data.fx_updates) {
      if (!fx.plugin || !fxUiState[fx.plugin]) continue;
      if (fx.enabled !== undefined) fxUiState[fx.plugin].enabled = Boolean(fx.enabled);
      if (fx.params) Object.assign(fxUiState[fx.plugin], fx.params);
      audio.updateFx(fx.plugin, fxUiState[fx.plugin]);
    }
    renderFxRack();
  }
  if (data.theory) {
    applyTheoryBadge(data.theory);
  } else {
    renderGlobalLanes();
  }
  if (data.explanation) {
    setStatus(`🎼 [${data.engine || "AI"}] ${data.explanation}`, "#34d399");
  }
}

async function executeNaturalCommand(raw) {
  const prompt = String(raw || "").trim();
  if (!prompt) return;
  setStatus(`⏳ AI 编曲师正在按乐理推演：「${prompt}」...`, "#f59e0b");
  els.btnRunCmd.disabled = true;
  try {
    const res = await fetch("/api/ai/compose", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, project }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "AI 编曲接口错误");
    if (data.needs_ai_brain) {
      setStatus(data.explanation, "#f59e0b");
      els.aiModal.classList.remove("hidden");
      return;
    }
    await applyConductorPayload(data);
  } catch (err) {
    setStatus(`AI 编曲失败：${err.message}`, "#f43f5e");
  } finally {
    els.btnRunCmd.disabled = false;
  }
}

// ---- AI Brain Settings Modal & Live SSE Bridge ----
async function refreshAiStatus() {
  try {
    const res = await fetch("/api/ai/status");
    const st = await res.json();
    els.btnAiBrain.textContent =
      st.active_mode === "antigravity-bridge"
        ? "🔑 AI 大脑: Live Bridge"
        : `🔑 AI 大脑: ${st.active_mode}`;
    els.aiStatusNote.textContent =
      st.active_mode === "antigravity-bridge"
        ? "当前为 Live Bridge 模式：你可以填入 Gemini / DeepSeek / Qwen / OpenAI Key，或启动本地 Ollama；也可以直接把自然语言音乐需求发给 Antigravity，实时推入本页面！"
        : `已连接：${st.active_mode} (${st.active_model})${st.ollama_models?.length ? ` · 检测到本地 Ollama: ${st.ollama_models.join(", ")}` : ""}`;
  } catch {}
}

els.btnAiBrain.addEventListener("click", () => {
  refreshAiStatus();
  els.aiModal.classList.remove("hidden");
});
els.aiClose.addEventListener("click", () => els.aiModal.classList.add("hidden"));
els.aiSave.addEventListener("click", async () => {
  const res = await fetch("/api/ai/config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: els.aiProvider.value,
      api_key: els.aiApiKey.value,
      base_url: els.aiBaseUrl.value,
      model: els.aiModel.value,
    }),
  });
  if (res.ok) {
    els.aiModal.classList.add("hidden");
    await refreshAiStatus();
    setStatus("✓ AI 编曲大脑配置已更新，现在可以自由用自然语言指挥整个工作站！", "#34d399");
  }
});

function connectLiveSseBridge() {
  try {
    const es = new EventSource("/api/live/events");
    es.addEventListener("daw_update", (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        applyConductorPayload(payload);
      } catch {}
    });
  } catch {}
}

els.btnRunCmd.addEventListener("click", () => { executeNaturalCommand(els.cmdInput.value); els.cmdInput.value = ""; });
els.cmdInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { executeNaturalCommand(els.cmdInput.value); els.cmdInput.value = ""; } });

// ---- Add Track ----
async function addNewTrack(name = "新增弦乐轨", instrument = "string_ensemble_1", texture = "strings_sustained", followChords = true) {
  const tr = {
    id: `t_${Math.random().toString(36).slice(2, 8)}`,
    name,
    instrument,
    texture,
    followChords,
    color: TRACK_COLORS[project.tracks.length % TRACK_COLORS.length],
    volume: 0.72,
    pan: 0,
    muted: false,
    solo: false,
    notes: [],
  };
  project.tracks.push(tr);
  selectedTrackId = tr.id;
  if (followChords) await refreshFollowTrack(tr);
  renderTracks();
  renderPianoRoll();
  renderMixer();
}

els.btnAddTrack.addEventListener("click", () => addNewTrack("新乐器声部", "orchestral_harp", "classical_arpeggio", true));

// ---- Transport & Dock Event Bindings ----
els.btnPlay.addEventListener("click", async () => {
  if (audio.isPlaying) {
    audio.stop(false);
    els.btnPlay.textContent = "▶ 播放";
    els.btnPlay.classList.remove("playing");
  } else {
    els.btnPlay.textContent = "⏳ 加载采样...";
    await audio.play();
    els.btnPlay.textContent = "❚❚ 暂停";
    els.btnPlay.classList.add("playing");
  }
});

els.btnRewind.addEventListener("click", () => {
  audio.playheadBeat = 0;
  audio.scheduledUpToBeat = -0.001;
  updatePlayheads(0, audio.isPlaying);
});

els.btnLoop.addEventListener("click", () => {
  audio.loop = !audio.loop;
  els.btnLoop.classList.toggle("active", audio.loop);
});

els.btnMetro.addEventListener("click", () => {
  audio.metronome = !audio.metronome;
  els.btnMetro.classList.toggle("active", audio.metronome);
});

els.bpmInput.addEventListener("change", () => {
  project.bpm = Math.max(45, Math.min(180, Number(els.bpmInput.value) || 80));
  audio.bpm = project.bpm;
});

els.timeSigSelect.addEventListener("change", async () => {
  project.beatsPerBar = Number(els.timeSigSelect.value) || 4;
  syncTopControls();
  renderGlobalLanes();
  await refreshAllFollowingTracks();
});

els.barsSelect.addEventListener("change", async () => {
  const nb = Number(els.barsSelect.value) || 8;
  project.totalBars = nb;
  // Expand or trim chordTrack cleanly
  const newChords = [];
  for (let i = 0; i < nb; i++) {
    const existing = project.chordTrack[i % project.chordTrack.length];
    newChords.push({ bar: i, lengthBars: 1, symbol: existing ? existing.symbol : "C" });
  }
  project.chordTrack = newChords;
  project.arranger = [{ name: "整曲段落", bar: 0, lengthBars: nb, color: "#60a5fa" }];
  syncTopControls();
  renderGlobalLanes();
  await refreshAllFollowingTracks();
});

els.btnRegenTrack.addEventListener("click", async () => {
  const tr = getSelectedTrack();
  if (!tr) return;
  if (tr.texture === "free") tr.texture = "classical_arpeggio";
  tr.followChords = true;
  await refreshFollowTrack(tr);
  renderTracks();
  renderPianoRoll();
  setStatus(`已按顶部和弦轨重新生成「${tr.name}」`, "#38bdf8");
});

els.btnClearTrack.addEventListener("click", () => {
  const tr = getSelectedTrack();
  if (!tr) return;
  tr.notes = [];
  renderPianoRoll();
  renderTracks();
});

els.btnExportMidi.addEventListener("click", async () => {
  setStatus("正在用 mido 生成多轨标准 MIDI（可直接拖入 Studio One / Cubase / MuseScore）...", "#38bdf8");
  try {
    const res = await fetch("/api/export-midi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: project.title,
        bpm: project.bpm,
        beatsPerBar: project.beatsPerBar,
        tracks: project.tracks,
      }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "harmony-studio-multitrack.mid";
    a.click();
    URL.revokeObjectURL(url);
    setStatus("✓ 已导出多轨标准 MIDI 文件（harmony-studio-multitrack.mid）", "#34d399");
  } catch (err) {
    setStatus(`导出 MIDI 失败：${err.message}`, "#f43f5e");
  }
});

// Dock Tabs
document.querySelectorAll(".dock-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".dock-tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".dock-pane").forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(`pane-${tab.dataset.tab}`)?.classList.add("active");
  });
});

// Populate template selector
Object.values(PROJECT_TEMPLATES).forEach((tpl) => {
  const opt = document.createElement("option");
  opt.value = tpl.id;
  opt.textContent = tpl.name;
  els.templateSelect.appendChild(opt);
});
els.templateSelect.addEventListener("change", () => loadTemplate(els.templateSelect.value));

// Spacebar play/pause (when not typing)
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
    e.preventDefault();
    els.btnPlay.click();
  }
});

// ---- 10-Plugin Studio One FX Rack UI ----
const fxUiState = {
  pro_eq:       { enabled: true,  low: 1.5, mid: 0, high: 1.5 },
  compressor:   { enabled: true,  threshold: -16, ratio: 3.5 },
  open_air:     { enabled: true,  space: "hall", mix: 0.3 },
  analog_delay: { enabled: false, time: 0.34, feedback: 0.32, mix: 0.18 },
  chorus:       { enabled: false, rate: 1.1, depth: 0.45, mix: 0.28 },
  phaser:       { enabled: false, rate: 0.6, depth: 0.6, mix: 0.32 },
  tape_drive:   { enabled: false, drive: 0.28, tone: 5200 },
  lofi_tone:    { enabled: false, cutoff: 2400, warmth: 0.45 },
  tremolo:      { enabled: false, rate: 3.5, depth: 0.4 },
  limiter:      { enabled: true,  ceiling: -2 },
};

const FX_PRESETS = {
  concert: {
    pro_eq: { enabled: true, low: 1.5, mid: 0, high: 2 },
    compressor: { enabled: true, threshold: -18, ratio: 3 },
    open_air: { enabled: true, space: "hall", mix: 0.38 },
    analog_delay: { enabled: false }, chorus: { enabled: false }, phaser: { enabled: false },
    tape_drive: { enabled: false }, lofi_tone: { enabled: false }, tremolo: { enabled: false },
  },
  dreamy: {
    pro_eq: { enabled: true, low: 0, mid: -1, high: 3 },
    open_air: { enabled: true, space: "cathedral", mix: 0.56 },
    analog_delay: { enabled: true, time: 0.42, feedback: 0.44, mix: 0.3 },
    chorus: { enabled: true, rate: 0.8, depth: 0.6, mix: 0.38 },
    phaser: { enabled: false }, tape_drive: { enabled: false }, lofi_tone: { enabled: false },
  },
  vintage: {
    pro_eq: { enabled: true, low: 2.5, mid: 1, high: -3 },
    open_air: { enabled: true, space: "room", mix: 0.24 },
    tape_drive: { enabled: true, drive: 0.42, tone: 3600 },
    lofi_tone: { enabled: true, cutoff: 2200, warmth: 0.6 },
    chorus: { enabled: true, rate: 0.6, depth: 0.35, mix: 0.2 },
    analog_delay: { enabled: false }, phaser: { enabled: false },
  },
  psychedelic: {
    open_air: { enabled: true, space: "plate", mix: 0.42 },
    analog_delay: { enabled: true, time: 0.36, feedback: 0.52, mix: 0.36 },
    phaser: { enabled: true, rate: 0.8, depth: 0.85, mix: 0.52 },
    tremolo: { enabled: true, rate: 4.0, depth: 0.42 },
    lofi_tone: { enabled: false },
  },
  clean: {
    pro_eq: { enabled: false }, compressor: { enabled: true, threshold: -14, ratio: 2.5 },
    open_air: { enabled: true, space: "room", mix: 0.14 },
    analog_delay: { enabled: false }, chorus: { enabled: false }, phaser: { enabled: false },
    tape_drive: { enabled: false }, lofi_tone: { enabled: false }, tremolo: { enabled: false },
  },
};

function renderFxRack() {
  if (!els.fxRackGrid) return;
  els.fxRackGrid.innerHTML = "";
  for (const fx of FX_CATALOG) {
    const st = fxUiState[fx.id];
    const card = document.createElement("div");
    card.className = `fx-unit ${st.enabled ? "on" : ""}`;
    card.style.setProperty("--fx-color", fx.color);

    let bodyHtml = "";
    if (fx.spaces) {
      const opts = fx.spaces
        .map((sp) => `<option value="${sp.id}" ${sp.id === st.space ? "selected" : ""}>${sp.label}</option>`)
        .join("");
      bodyHtml += `<select class="s1-select" data-fxspace="${fx.id}">${opts}</select>`;
    }
    for (const p of fx.params) {
      bodyHtml += `
        <label class="fx-param">
          <span>${p.label}</span>
          <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${st[p.key]}" data-fx="${fx.id}" data-key="${p.key}" />
          <em>${st[p.key]}${p.unit}</em>
        </label>`;
    }

    card.innerHTML = `
      <div class="fx-unit-head">
        <div>
          <div class="fx-unit-title">${fx.name}</div>
          <div class="fx-unit-tag">${fx.tag}</div>
        </div>
        <button class="fx-power" data-fxpower="${fx.id}">${st.enabled ? "ON" : "OFF"}</button>
      </div>
      ${bodyHtml}
    `;

    card.querySelector(`[data-fxpower="${fx.id}"]`).addEventListener("click", async () => {
      await audio.ensureContext();
      st.enabled = !st.enabled;
      audio.updateFx(fx.id, { enabled: st.enabled });
      renderFxRack();
      setStatus(`效果器 ${fx.name} 已${st.enabled ? "开启" : "旁通"}`, "#38bdf8");
    });

    const spaceSel = card.querySelector(`[data-fxspace="${fx.id}"]`);
    if (spaceSel) {
      spaceSel.addEventListener("change", async () => {
        await audio.ensureContext();
        st.space = spaceSel.value;
        audio.updateFx(fx.id, { space: st.space });
      });
    }

    card.querySelectorAll("input[data-fx]").forEach((inp) => {
      inp.addEventListener("input", async () => {
        await audio.ensureContext();
        const k = inp.dataset.key;
        const val = Number(inp.value);
        st[k] = val;
        const meta = fx.params.find((x) => x.key === k);
        inp.nextElementSibling.textContent = `${val}${meta?.unit || ""}`;
        audio.updateFx(fx.id, { [k]: val });
      });
    });

    els.fxRackGrid.appendChild(card);
  }
}

document.querySelectorAll("[data-fxpreset]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    await audio.ensureContext();
    const preset = FX_PRESETS[btn.dataset.fxpreset];
    if (!preset) return;
    for (const [id, patch] of Object.entries(preset)) {
      Object.assign(fxUiState[id], patch);
      audio.updateFx(id, fxUiState[id]);
    }
    renderFxRack();
    setStatus(`已切换效果器机架预设：${btn.textContent.trim()}`, "#38bdf8");
  });
});

// ---- Auto-Tune Pro Vocal Studio ----
let lastAutotunedBlob = null;
const atRecorder = new WavMicRecorder();

els.atStrength.addEventListener("input", () => {
  els.atStrengthVal.textContent = `${Math.round(Number(els.atStrength.value) * 100)}%`;
});
els.atHumanize.addEventListener("input", () => {
  els.atHumanizeVal.textContent = `${Math.round(Number(els.atHumanize.value) * 100)}%`;
});

els.btnAtHardPreset.addEventListener("click", () => {
  els.atStrength.value = "1";
  els.atHumanize.value = "0.02";
  els.atStrengthVal.textContent = "100%";
  els.atHumanizeVal.textContent = "2%";
  els.atStatusText.textContent = "已设为「⚡ 硬核电音 (T-Pain)」模式：极速锁音到音阶，电音感拉满。";
});

els.btnAtNaturalPreset.addEventListener("click", () => {
  els.atStrength.value = "0.76";
  els.atHumanize.value = "0.42";
  els.atStrengthVal.textContent = "76%";
  els.atHumanizeVal.textContent = "42%";
  els.atStatusText.textContent = "已设为「🎤 自然人声精修」模式：柔和修准跑调，保留呼吸与自然颤音。";
});

function drawAutotuneContour(contour) {
  const canvas = els.atCanvas;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  for (let i = 1; i < 5; i++) {
    const y = (h / 5) * i;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  if (!contour?.length) return;
  const minF = 90; const maxF = 700;
  const mapY = (f) => h - 12 - (Math.log2(f / minF) / Math.log2(maxF / minF)) * (h - 24);

  // Original pitch (dashed slate)
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  let down = false;
  contour.forEach((pt, idx) => {
    const x = (idx / Math.max(1, contour.length - 1)) * w;
    if (pt.orig && pt.orig >= minF && pt.orig <= maxF) {
      const y = mapY(pt.orig);
      if (!down) { ctx.moveTo(x, y); down = true; } else ctx.lineTo(x, y);
    } else down = false;
  });
  ctx.stroke();
  ctx.restore();

  // Auto-Tuned pitch (solid bright blue)
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  down = false;
  contour.forEach((pt, idx) => {
    const x = (idx / Math.max(1, contour.length - 1)) * w;
    if (pt.tuned && pt.tuned >= minF && pt.tuned <= maxF) {
      const y = mapY(pt.tuned);
      if (!down) { ctx.moveTo(x, y); down = true; } else ctx.lineTo(x, y);
    } else down = false;
  });
  ctx.stroke();
}

async function runAutotuneUpload(blob, filename = "vocal.wav") {
  els.atStatusText.textContent = "⏳ 正在进行 librosa Auto-Tune 音高逐帧修音...";
  const fd = new FormData();
  fd.append("file", blob, filename);
  fd.append("tonic", els.atTonic.value);
  fd.append("scale", els.atScale.value);
  fd.append("strength", els.atStrength.value);
  fd.append("humanize", els.atHumanize.value);

  try {
    const res = await fetch("/api/autotune", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.detail || "Auto-Tune 失败");

    const bin = atob(data.audio_base64_wav);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    lastAutotunedBlob = new Blob([bytes], { type: "audio/wav" });

    drawAutotuneContour(data.contour);
    els.btnAtPlay.disabled = false;
    els.btnAtDownload.disabled = false;
    els.atStatusText.textContent = `✓ 修音完成（${data.duration_sec}s · ${data.tonic} ${data.scale}）！点击「▶ 播放修音结果」可听经过 10 款效果器机架处理的成音。`;
    setStatus(`🎯 Auto-Tune 修音完成（${data.tonic} ${data.scale}）`, "#34d399");
  } catch (err) {
    els.atStatusText.textContent = `Auto-Tune 失败：${err.message}`;
  }
}

els.btnAtRecord.addEventListener("click", async () => {
  if (!atRecorder.isRecording) {
    try {
      await atRecorder.start();
      els.btnAtRecord.classList.add("recording");
      els.btnAtRecord.textContent = "■ 停止并立即修音";
      els.atStatusText.textContent = "正在录制你的干声... 唱完后点停止，立即自动 Auto-Tune！";
    } catch (err) {
      els.atStatusText.textContent = `麦克风失败：${err.message}`;
    }
  } else {
    const wav = atRecorder.stop();
    els.btnAtRecord.classList.remove("recording");
    els.btnAtRecord.textContent = "● 录制人声修音";
    await runAutotuneUpload(wav, "vocal-rec.wav");
  }
});

els.atFileInput.addEventListener("change", async () => {
  const f = els.atFileInput.files?.[0];
  if (!f) return;
  await runAutotuneUpload(f, f.name);
  els.atFileInput.value = "";
});

els.btnAtPlay.addEventListener("click", async () => {
  if (!lastAutotunedBlob) return;
  await audio.playAudioBlobThroughFx(lastAutotunedBlob);
  setStatus("▶ 正在通过 10 款效果器机架回放 Auto-Tune 修音人声", "#38bdf8");
});

els.btnAtDownload.addEventListener("click", () => {
  if (!lastAutotunedBlob) return;
  const url = URL.createObjectURL(lastAutotunedBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `autotuned-${els.atTonic.value}-${els.atScale.value}.wav`;
  a.click();
  URL.revokeObjectURL(url);
});

// ---- 128 GM Instrument & SoundFont Browser ----
function renderInstrumentBrowser(filter = "") {
  if (!els.browserGrid) return;
  const q = filter.trim().toLowerCase();
  const list = ALL_GM_INSTRUMENTS.filter((name) => !q || name.toLowerCase().includes(q));
  els.browserCount.textContent = `匹配 ${list.length} / ${ALL_GM_INSTRUMENTS.length} 种 MusyngKite SoundFont 真实乐器`;
  els.browserGrid.innerHTML = "";

  for (const id of list) {
    const curated = INSTRUMENTS.find((x) => x.id === id);
    const display = curated ? curated.name : id.replace(/_/g, " ");
    const card = document.createElement("div");
    card.className = "inst-card";
    card.innerHTML = `
      <span class="inst-card-name" title="${id}">${display}</span>
      <div class="inst-card-btns">
        <button class="inst-mini" data-b="apply">替换当前</button>
        <button class="inst-mini" data-b="add">+新轨</button>
      </div>
    `;
    card.querySelector('[data-b="apply"]').addEventListener("click", async () => {
      const tr = getSelectedTrack();
      if (!tr) return;
      tr.instrument = id;
      await audio.ensureSampler(tr).catch(() => {});
      renderTracks();
      renderMixer();
      setStatus(`已将「${tr.name}」音色切换为 ${display}`, "#38bdf8");
    });
    card.querySelector('[data-b="add"]').addEventListener("click", async () => {
      await addNewTrack(display.slice(0, 14), id, "classical_arpeggio", true);
      setStatus(`已从 128 乐器库新建轨道：${display}`, "#34d399");
    });
    els.browserGrid.appendChild(card);
  }
}

els.browserSearch.addEventListener("input", () => renderInstrumentBrowser(els.browserSearch.value));

// ---- Sample One XT — Stem Slicer, Reverse/Pitch DSP & 8-Pad MPC ----
function b64WavToBlob(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "audio/wav" });
}

const smpState = {
  duration: 0,
  slices: [],
  stems: null, // { original, stem_a, stem_b } with { label, peaks, blob }
  activeStem: "original",
  selStartRatio: 0,
  selEndRatio: 1,
  reverse: false,
  lastProcessedBlob: null,
  selectedPad: 0,
  pads: Array.from({ length: 8 }, (_, i) => ({
    index: i,
    label: `Pad ${i + 1}`,
    blob: null,
    audioBuffer: null,
  })),
};

const smpRecorder = new WavMicRecorder();

function renderMpcPads() {
  if (!els.mpcGrid) return;
  els.mpcGrid.innerHTML = "";
  smpState.pads.forEach((pad, idx) => {
    const btn = document.createElement("button");
    btn.className = `mpc-pad ${pad.blob ? "loaded" : ""} ${idx === smpState.selectedPad ? "selected" : ""}`;
    btn.dataset.pad = String(idx);
    btn.innerHTML = `<span class="mpc-pad-num">[${idx + 1}]</span><span class="mpc-pad-lbl">${pad.label}</span>`;
    btn.addEventListener("click", () => {
      smpState.selectedPad = idx;
      renderMpcPads();
      triggerMpcPad(idx);
    });
    els.mpcGrid.appendChild(btn);
  });
}

async function triggerMpcPad(idx) {
  const pad = smpState.pads[idx];
  const btn = els.mpcGrid?.querySelector(`[data-pad="${idx}"]`);
  if (btn) {
    btn.classList.add("hit");
    setTimeout(() => btn.classList.remove("hit"), 140);
  }
  if (!pad?.blob) return;
  await audio.playAudioBlobThroughFx(pad.blob);
}

function drawSamplerWaveform() {
  const canvas = els.smpWaveCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const stem = smpState.stems?.[smpState.activeStem];
  if (!stem?.peaks?.length) {
    ctx.fillStyle = "rgba(255,255,255,0.24)";
    ctx.font = "12px sans-serif";
    ctx.fillText("点击左上角「↑ 导入歌曲/音频采样」或「● 录音采样」，自动分离声部并显示波形", 16, h / 2 + 4);
    return;
  }

  // Highlighted selection region
  const x0 = Math.min(smpState.selStartRatio, smpState.selEndRatio) * w;
  const x1 = Math.max(smpState.selStartRatio, smpState.selEndRatio) * w;
  ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
  ctx.fillRect(x0, 0, Math.max(2, x1 - x0), h);

  // Waveform bars
  const peaks = stem.peaks;
  const barW = w / peaks.length;
  for (let i = 0; i < peaks.length; i++) {
    const x = i * barW;
    const bh = Math.max(2, peaks[i] * (h - 14));
    const inside = x >= x0 && x <= x1;
    ctx.fillStyle = inside ? "#38bdf8" : "#475569";
    ctx.fillRect(x, (h - bh) / 2, Math.max(1.5, barW - 0.8), bh);
  }

  // Transient slice markers
  if (smpState.duration > 0) {
    ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
    ctx.lineWidth = 1;
    for (const st of smpState.slices) {
      const sx = (st / smpState.duration) * w;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h); ctx.stroke();
    }
  }

  // Selection edges
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, 0); ctx.lineTo(x0, h);
  ctx.moveTo(x1, 0); ctx.lineTo(x1, h);
  ctx.stroke();

  const t0 = (Math.min(smpState.selStartRatio, smpState.selEndRatio) * smpState.duration).toFixed(2);
  const t1 = (Math.max(smpState.selStartRatio, smpState.selEndRatio) * smpState.duration).toFixed(2);
  els.smpRangeLabel.textContent = `选区：${t0}s → ${t1}s（共 ${smpState.duration.toFixed(2)}s）`;
}

// Drag on waveform to frame any detail snippet
let draggingWave = false;
els.smpWaveCanvas.addEventListener("pointerdown", (e) => {
  if (!smpState.stems) return;
  draggingWave = true;
  els.smpWaveCanvas.setPointerCapture(e.pointerId);
  const r = els.smpWaveCanvas.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  smpState.selStartRatio = ratio;
  smpState.selEndRatio = Math.min(1, ratio + 0.04);
  drawSamplerWaveform();
});
els.smpWaveCanvas.addEventListener("pointermove", (e) => {
  if (!draggingWave) return;
  const r = els.smpWaveCanvas.getBoundingClientRect();
  smpState.selEndRatio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  drawSamplerWaveform();
});
els.smpWaveCanvas.addEventListener("pointerup", () => { draggingWave = false; });

async function loadAndSeparateSample(blob, filename = "sample.wav") {
  els.smpStatusText.textContent = "⏳ 正在用 librosa 分离声部并检测瞬态切片点...";
  const fd = new FormData();
  fd.append("file", blob, filename);
  fd.append("mode", els.smpSepMode.value);

  try {
    const res = await fetch("/api/sample/separate", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.detail || "分离失败");

    smpState.duration = data.duration_sec;
    smpState.slices = data.slices || [];
    smpState.stems = {};
    for (const [k, v] of Object.entries(data.stems)) {
      smpState.stems[k] = {
        label: v.label,
        peaks: v.peaks,
        blob: b64WavToBlob(v.audio_base64_wav),
      };
    }
    smpState.activeStem = "original";
    smpState.selStartRatio = 0;
    smpState.selEndRatio = 1;

    // Update stem buttons with real names
    els.stemTabs.querySelectorAll(".stem-btn").forEach((b) => {
      const k = b.dataset.stem;
      b.classList.toggle("active", k === "original");
      if (smpState.stems[k]) b.textContent = smpState.stems[k].label;
    });

    els.btnSmpProcessPlay.disabled = false;
    els.btnSmpSavePad.disabled = false;
    els.btnAutoChop.disabled = false;
    drawSamplerWaveform();
    els.smpStatusText.textContent = `✓ 分离完成（${data.duration_sec}s，检测到 ${smpState.slices.length} 个切片点）！切换上方分轨、框选细节，试试「🌀 倒放反抽」或「⬆️ 高音 Chop (+5)」！`;
    setStatus(`✂️ 采样分离就绪（${filename}）`, "#34d399");
  } catch (err) {
    els.smpStatusText.textContent = `采样分离失败：${err.message}`;
  }
}

els.smpFileInput.addEventListener("change", async () => {
  const f = els.smpFileInput.files?.[0];
  if (!f) return;
  await loadAndSeparateSample(f, f.name);
  els.smpFileInput.value = "";
});

els.btnSmpRec.addEventListener("click", async () => {
  if (!smpRecorder.isRecording) {
    try {
      await smpRecorder.start();
      els.btnSmpRec.classList.add("recording");
      els.btnSmpRec.textContent = "■ 停止并分离采样";
      els.smpStatusText.textContent = "正在录制采样素材（Beatbox / 人声 / 乐器 / 环境音）...";
    } catch (err) {
      els.smpStatusText.textContent = `麦克风失败：${err.message}`;
    }
  } else {
    const wav = smpRecorder.stop();
    els.btnSmpRec.classList.remove("recording");
    els.btnSmpRec.textContent = "● 录音采样";
    await loadAndSeparateSample(wav, "mic-sample.wav");
  }
});

els.stemTabs.querySelectorAll(".stem-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!smpState.stems) return;
    smpState.activeStem = btn.dataset.stem;
    els.stemTabs.querySelectorAll(".stem-btn").forEach((b) => b.classList.toggle("active", b === btn));
    drawSamplerWaveform();
  });
});

els.btnSmpReverse.addEventListener("click", () => {
  smpState.reverse = !smpState.reverse;
  els.btnSmpReverse.classList.toggle("active", smpState.reverse);
  els.btnSmpReverse.textContent = smpState.reverse ? "⏪ 倒放：开" : "⏪ 倒放：关";
});

els.smpPitch.addEventListener("input", () => {
  const v = Number(els.smpPitch.value);
  els.smpPitchVal.textContent = `${v > 0 ? "+" : ""}${v} 半音`;
});
els.smpSpeed.addEventListener("input", () => {
  els.smpSpeedVal.textContent = `${Number(els.smpSpeed.value).toFixed(2)}x`;
});

document.querySelectorAll("[data-smppreset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.smppreset;
    if (id === "rev_swell") {
      smpState.reverse = true;
      els.smpPitch.value = "0";
      els.smpSpeed.value = "0.85";
    } else if (id === "vocal_chop") {
      smpState.reverse = false;
      els.smpPitch.value = "5";
      els.smpSpeed.value = "1.0";
    } else if (id === "dark_drop") {
      smpState.reverse = false;
      els.smpPitch.value = "-5";
      els.smpSpeed.value = "0.8";
    }
    els.btnSmpReverse.classList.toggle("active", smpState.reverse);
    els.btnSmpReverse.textContent = smpState.reverse ? "⏪ 倒放：开" : "⏪ 倒放：关";
    els.smpPitch.dispatchEvent(new Event("input"));
    els.smpSpeed.dispatchEvent(new Event("input"));
    if (smpState.stems) processCurrentSlice(true);
  });
});

async function processCurrentSlice(playAfter = true) {
  const stem = smpState.stems?.[smpState.activeStem];
  if (!stem) return null;

  const startSec = Math.min(smpState.selStartRatio, smpState.selEndRatio) * smpState.duration;
  const endSec = Math.max(smpState.selStartRatio, smpState.selEndRatio) * smpState.duration;

  els.smpStatusText.textContent = "⏳ 正在渲染切片变形（倒放 / 变调 / 变速）...";
  const fd = new FormData();
  fd.append("file", stem.blob, "stem.wav");
  fd.append("start_sec", String(startSec));
  fd.append("end_sec", String(endSec));
  fd.append("reverse", String(smpState.reverse));
  fd.append("pitch_semitones", els.smpPitch.value);
  fd.append("time_stretch", els.smpSpeed.value);

  try {
    const res = await fetch("/api/sample/process", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.detail || "处理失败");
    const blob = b64WavToBlob(data.audio_base64_wav);
    smpState.lastProcessedBlob = blob;
    els.btnSmpDownload.disabled = false;
    els.smpStatusText.textContent = `✓ 处理完成（${data.duration_sec}s · ${data.reverse ? "倒放" : "正放"} · ${data.pitch_semitones >= 0 ? "+" : ""}${data.pitch_semitones}半音 · ${data.time_stretch}x），已直通 10 款效果器机架！`;
    if (playAfter) await audio.playAudioBlobThroughFx(blob);
    return blob;
  } catch (err) {
    els.smpStatusText.textContent = `处理失败：${err.message}`;
    return null;
  }
}

els.btnSmpProcessPlay.addEventListener("click", () => processCurrentSlice(true));

els.btnSmpSavePad.addEventListener("click", async () => {
  const blob = await processCurrentSlice(false);
  if (!blob) return;
  const idx = smpState.selectedPad;
  const tag = `${smpState.reverse ? "⏪" : ""}${Number(els.smpPitch.value) !== 0 ? `${Number(els.smpPitch.value) > 0 ? "+" : ""}${els.smpPitch.value}st` : "Chop"}`;
  smpState.pads[idx].blob = blob;
  smpState.pads[idx].label = `${smpState.activeStem === "original" ? "原" : smpState.activeStem === "stem_a" ? "A" : "B"}·${tag}`;
  renderMpcPads();
  await triggerMpcPad(idx);
  els.smpStatusText.textContent = `📌 已存入 Pad [${idx + 1}]！现在按键盘数字键 ${idx + 1} 就能随时敲击触发！`;
});

els.btnAutoChop.addEventListener("click", async () => {
  const stem = smpState.stems?.[smpState.activeStem];
  if (!stem || !smpState.slices.length) return;
  els.smpStatusText.textContent = "✂️ 正在按瞬态自动切入 8 个 MPC 打击垫...";
  const pts = [...smpState.slices];
  while (pts.length < 8) {
    pts.push(Number(((pts.length / 8) * smpState.duration).toFixed(3)));
  }
  pts.sort((a, b) => a - b);

  for (let i = 0; i < 8; i++) {
    const s0 = pts[i];
    const s1 = i < 7 ? pts[i + 1] : smpState.duration;
    const fd = new FormData();
    fd.append("file", stem.blob, "stem.wav");
    fd.append("start_sec", String(s0));
    fd.append("end_sec", String(Math.max(s0 + 0.18, s1)));
    fd.append("reverse", String(smpState.reverse));
    fd.append("pitch_semitones", els.smpPitch.value);
    fd.append("time_stretch", els.smpSpeed.value);
    try {
      const res = await fetch("/api/sample/process", { method: "POST", body: fd });
      const data = await res.json();
      if (data.ok) {
        smpState.pads[i].blob = b64WavToBlob(data.audio_base64_wav);
        smpState.pads[i].label = `Slice ${i + 1}`;
      }
    } catch {}
  }
  renderMpcPads();
  els.smpStatusText.textContent = "🔥 8 个 MPC 打击垫已全部切好！按键盘 1–8 即可实时敲出 Jabbawockeez 式切片节奏！";
});

els.btnSmpDownload.addEventListener("click", () => {
  if (!smpState.lastProcessedBlob) return;
  const url = URL.createObjectURL(smpState.lastProcessedBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sample-chop-${smpState.reverse ? "rev-" : ""}${els.smpPitch.value}st.wav`;
  a.click();
  URL.revokeObjectURL(url);
});

// Keyboard 1–8 live MPC triggering (when not typing in inputs)
window.addEventListener("keydown", (e) => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
  if (e.key >= "1" && e.key <= "8") {
    const idx = Number(e.key) - 1;
    if (smpState.pads[idx]?.blob) {
      e.preventDefault();
      smpState.selectedPad = idx;
      renderMpcPads();
      triggerMpcPad(idx);
    }
  }
});

// ---- Init ----
renderFxRack();
renderInstrumentBrowser();
renderHarmonyAssistant();
renderMpcPads();
drawSamplerWaveform();
refreshAiStatus();
connectLiveSseBridge();
loadTemplate("chopin_nocturne");
