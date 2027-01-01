/**
 * Harmony Studio — Real Sampled Instrument Engine + 10-Plugin Studio FX Rack
 * Powered by smplr + MusyngKite SoundFonts (128 full GM real sampled instruments)
 * + StudioFxRack (Pro EQ, Compressor, Open AIR Reverb, Analog Delay, Chorus, Phaser,
 *   Redlight Tape Drive, Vinyl Lo-Fi, Auto-Tremolo, Master Limiter)
 * + Auto-Tuned Vocal Audio Track playback through the FX rack.
 */

import { Soundfont, getSoundfontNames } from "./vendor/smplr.mjs";
import { StudioFxRack } from "./fx-rack.js";

export const ALL_GM_INSTRUMENTS = getSoundfontNames();

export const INSTRUMENTS = [
  // 键盘
  { id: "acoustic_grand_piano",  name: "🎹 三角钢琴 (Grand Piano)", category: "键盘" },
  { id: "bright_acoustic_piano", name: "🎹 明亮钢琴 (Bright Piano)", category: "键盘" },
  { id: "electric_piano_1",      name: "🎹 温暖电钢 (Rhodes EP)", category: "键盘" },
  { id: "harpsichord",           name: "🎹 羽管键琴 (Harpsichord)", category: "键盘" },
  { id: "celesta",               name: "🔔 钢片琴 (Celesta)", category: "键盘" },
  { id: "church_organ",          name: "🎹 教堂管风琴 (Pipe Organ)", category: "键盘" },
  { id: "accordion",             name: "🪗 巴黎手风琴 (Accordion)", category: "键盘" },
  // 弦乐
  { id: "string_ensemble_1",     name: "🎻 交响弦乐合奏 (Strings)", category: "弦乐" },
  { id: "cello",                 name: "🎻 独奏大提琴 (Cello)", category: "弦乐" },
  { id: "violin",                name: "🎻 独奏小提琴 (Violin)", category: "弦乐" },
  { id: "viola",                 name: "🎻 中提琴 (Viola)", category: "弦乐" },
  { id: "pizzicato_strings",     name: "🎻 弦乐拨奏 (Pizzicato)", category: "弦乐" },
  { id: "contrabass",            name: "🎻 低音提琴 (Contrabass)", category: "弦乐" },
  { id: "acoustic_bass",         name: "🎻 爵士原声贝斯 (Upright Bass)", category: "弦乐" },
  // 弹拨与吉他
  { id: "acoustic_guitar_nylon", name: "🎸 古典尼龙吉他 (Nylon)", category: "吉他弹拨" },
  { id: "acoustic_guitar_steel", name: "🎸 民谣钢弦吉他 (Steel)", category: "吉他弹拨" },
  { id: "electric_guitar_jazz",  name: "🎸 爵士空心电吉他 (Jazz Guitar)", category: "吉他弹拨" },
  { id: "electric_guitar_clean", name: "🎸 清音电吉他 (Clean Guitar)", category: "吉他弹拨" },
  { id: "orchestral_harp",       name: "🪕 交响竖琴 (Harp)", category: "吉他弹拨" },
  { id: "koto",                  name: "🪕 东方古筝 (Koto/Guzheng)", category: "民族世界" },
  { id: "sitar",                 name: "🪕 西塔琴 (Sitar)", category: "民族世界" },
  { id: "banjo",                 name: "🪕 班卓琴 (Banjo)", category: "民族世界" },
  { id: "shakuhachi",            name: "🪈 尺八 (Shakuhachi)", category: "民族世界" },
  { id: "pan_flute",             name: "🪈 排箫 (Pan Flute)", category: "民族世界" },
  // 管乐与铜管
  { id: "flute",                 name: "🪈 银笛 / 长笛 (Flute)", category: "管乐铜管" },
  { id: "oboe",                  name: "🪈 双簧管 (Oboe)", category: "管乐铜管" },
  { id: "clarinet",              name: "🪈 单簧管 (Clarinet)", category: "管乐铜管" },
  { id: "bassoon",               name: "🪈 巴松管 (Bassoon)", category: "管乐铜管" },
  { id: "french_horn",           name: "🎺 圆号 (French Horn)", category: "管乐铜管" },
  { id: "trumpet",               name: "🎺 小号 (Trumpet)", category: "管乐铜管" },
  { id: "trombone",              name: "🎺 长号 (Trombone)", category: "管乐铜管" },
  { id: "alto_sax",              name: "🎷 中音萨克斯 (Alto Sax)", category: "管乐铜管" },
  { id: "tenor_sax",             name: "🎷 次中音萨克斯 (Tenor Sax)", category: "管乐铜管" },
  // 打击乐与氛围
  { id: "vibraphone",            name: "🔔 颤音琴 (Vibraphone)", category: "打击氛围" },
  { id: "marimba",               name: "🪵 马林巴木琴 (Marimba)", category: "打击氛围" },
  { id: "timpani",               name: "🥁 交响定音鼓 (Timpani)", category: "打击氛围" },
  { id: "choir_aahs",            name: "🎤 交响人声合唱 (Choir)", category: "打击氛围" },
  { id: "pad_2_warm",            name: "✨ 温暖电影铺底 (Warm Pad)", category: "打击氛围" },
];

export const TEXTURES = [
  { id: "free",               name: "自由旋律 / 手绘" },
  { id: "chopin_nocturne",    name: "肖邦式夜曲伴奏" },
  { id: "classical_arpeggio", name: "古典流动琶音" },
  { id: "alberti_bass",       name: "莫扎特阿尔贝蒂低音" },
  { id: "block_warm",         name: "温暖踏板柱式和弦" },
  { id: "strings_sustained",  name: "弦乐温暖长音托底" },
  { id: "cello_counterpoint", name: "大提琴深沉对位低音" },
  { id: "guitar_fingerstyle", name: "原声吉他分解指弹" },
  { id: "jazz_voicing",       name: "原声爵士切分和声" },
  { id: "pentatonic_flow",    name: "东方五声散板拨弦" },
];

export class RealDawAudioEngine {
  constructor(onStatusChange, onPlayhead) {
    this.ctx = null;
    this.fxRack = null;
    this.masterGain = null;
    this.analyser = null;
    this.onStatusChange = onStatusChange || (() => {});
    this.onPlayhead = onPlayhead || (() => {});

    this.trackChannels = new Map();
    this.loadedSamplers = new Map();
    this.loadingPromises = new Map();

    // Auto-Tuned vocal buffer playback
    this.vocalSource = null;

    // Transport state
    this.isPlaying = false;
    this.loop = true;
    this.metronome = false;
    this.bpm = 76;
    this.beatsPerBar = 3;
    this.totalBars = 8;
    this.playheadBeat = 0;
    this.timerId = null;
    this.lastTickMs = 0;
    this.scheduledUpToBeat = -0.001;
    this.getTracks = () => [];
  }

  async ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.fxRack = new StudioFxRack(this.ctx);
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.88;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;

      this.fxRack.output.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();
    return this.ctx;
  }

  updateFx(pluginId, patch) {
    if (this.fxRack) this.fxRack.updatePlugin(pluginId, patch);
  }

  getFxState() {
    return this.fxRack ? this.fxRack.state : null;
  }

  setMasterReverb(val) {
    if (this.fxRack) this.fxRack.updatePlugin("open_air", { enabled: val > 0.01, mix: val });
  }

  setMasterVolume(val) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.03);
    }
  }

  async playAudioBlobThroughFx(blob) {
    await this.ensureContext();
    if (this.vocalSource) {
      try { this.vocalSource.stop(); } catch {}
      this.vocalSource = null;
    }
    const ab = await blob.arrayBuffer();
    const audioBuf = await this.ctx.decodeAudioData(ab);
    const src = this.ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(this.fxRack.input);
    src.start();
    this.vocalSource = src;
    return audioBuf.duration;
  }

  _ensureTrackChannel(track) {
    let ch = this.trackChannels.get(track.id);
    if (!ch) {
      const gain = this.ctx.createGain();
      const panner = this.ctx.createStereoPanner();
      gain.connect(panner);
      panner.connect(this.fxRack.input);
      ch = { gain, panner };
      this.trackChannels.set(track.id, ch);
    }
    return ch;
  }

  syncTrackMix(tracks) {
    if (!this.ctx) return;
    const anySolo = tracks.some((t) => t.solo);
    const now = this.ctx.currentTime;
    for (const tr of tracks) {
      const ch = this._ensureTrackChannel(tr);
      const audible = anySolo ? Boolean(tr.solo) : !tr.muted;
      ch.gain.gain.setTargetAtTime(audible ? (tr.volume ?? 0.8) : 0, now, 0.02);
      ch.panner.pan.setTargetAtTime(tr.pan ?? 0, now, 0.02);
    }
  }

  async ensureSampler(track) {
    await this.ensureContext();
    const key = `${track.id}::${track.instrument}`;
    if (this.loadedSamplers.has(key)) return this.loadedSamplers.get(key);
    if (this.loadingPromises.has(key)) return this.loadingPromises.get(key);

    const ch = this._ensureTrackChannel(track);
    this.onStatusChange(`正在加载真实乐器采样：${track.instrument}...`);

    const p = (async () => {
      const sf = new Soundfont(this.ctx, {
        instrument: track.instrument,
        kit: "MusyngKite",
        destination: ch.gain,
        volume: 100,
      });
      await sf.load;
      this.loadedSamplers.set(key, sf);
      this.loadingPromises.delete(key);
      this.onStatusChange(`真实采样就绪 ✓`);
      return sf;
    })();

    this.loadingPromises.set(key, p);
    return p;
  }

  async preloadTracks(tracks) {
    await this.ensureContext();
    this.syncTrackMix(tracks);
    await Promise.all(tracks.map((tr) => this.ensureSampler(tr).catch(() => null)));
  }

  async auditionNote(track, midi, durationSec = 0.7, velocity = 0.75) {
    const sf = await this.ensureSampler(track);
    this.syncTrackMix([track]);
    sf.start({
      note: midi,
      time: this.ctx.currentTime,
      duration: durationSec,
      velocity: Math.round(velocity * 127),
    });
  }

  _playMetronomeClick(time, accent = false) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = accent ? 1150 : 780;
    g.gain.setValueAtTime(accent ? 0.12 : 0.07, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  async play(startBeat = null) {
    const tracks = this.getTracks();
    await this.preloadTracks(tracks);
    if (startBeat !== null) this.playheadBeat = startBeat;
    const totalBeats = this.totalBars * this.beatsPerBar;
    if (this.playheadBeat >= totalBeats) this.playheadBeat = 0;

    this.isPlaying = true;
    this.scheduledUpToBeat = this.playheadBeat - 0.001;
    this.lastTickMs = performance.now();

    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => this._tick(), 25);
  }

  stop(resetToStart = false) {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const sf of this.loadedSamplers.values()) {
      try { sf.stop(); } catch {}
    }
    if (this.vocalSource) {
      try { this.vocalSource.stop(); } catch {}
      this.vocalSource = null;
    }
    if (resetToStart) this.playheadBeat = 0;
    this.onPlayhead(this.playheadBeat, false);
  }

  _tick() {
    if (!this.isPlaying || !this.ctx) return;
    const nowMs = performance.now();
    const dtSec = (nowMs - this.lastTickMs) / 1000;
    this.lastTickMs = nowMs;

    const beatsPerSec = this.bpm / 60;
    const totalBeats = this.totalBars * this.beatsPerBar;
    this.playheadBeat += dtSec * beatsPerSec;

    if (this.playheadBeat >= totalBeats) {
      if (this.loop) {
        this.playheadBeat %= totalBeats;
        this.scheduledUpToBeat = -0.001;
      } else {
        this.stop(true);
        return;
      }
    }

    const lookaheadBeats = 0.28 * beatsPerSec;
    const windowStart = this.scheduledUpToBeat;
    const windowEnd = Math.min(totalBeats, this.playheadBeat + lookaheadBeats);

    const tracks = this.getTracks();
    this.syncTrackMix(tracks);
    const anySolo = tracks.some((t) => t.solo);
    const secPerBeat = 60 / this.bpm;
    const audioNow = this.ctx.currentTime;

    if (this.metronome) {
      const firstClick = Math.ceil(windowStart + 1e-6);
      for (let b = firstClick; b <= Math.floor(windowEnd); b++) {
        const when = audioNow + Math.max(0, (b - this.playheadBeat) * secPerBeat);
        this._playMetronomeClick(when, b % this.beatsPerBar === 0);
      }
    }

    for (const tr of tracks) {
      const audible = anySolo ? Boolean(tr.solo) : !tr.muted;
      if (!audible) continue;
      const sf = this.loadedSamplers.get(`${tr.id}::${tr.instrument}`);
      if (!sf) continue;

      for (const n of tr.notes || []) {
        if (n.startBeat > windowStart && n.startBeat <= windowEnd) {
          const when = audioNow + Math.max(0, (n.startBeat - this.playheadBeat) * secPerBeat);
          const durSec = Math.max(0.12, n.durationBeats * secPerBeat);
          sf.start({
            note: n.midi,
            time: when,
            duration: durSec,
            velocity: Math.round((n.velocity ?? 0.72) * 118),
          });
        }
      }
    }

    this.scheduledUpToBeat = windowEnd;
    this.onPlayhead(this.playheadBeat, true);
  }
}

export class WavMicRecorder {
  constructor(onLevel) {
    this.onLevel = onLevel || (() => {});
    this.ctx = null;
    this.stream = null;
    this.processor = null;
    this.chunks = [];
    this.sampleRate = 44100;
    this.isRecording = false;
  }

  async start() {
    this.chunks = [];
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
    });
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.sampleRate = this.ctx.sampleRate;
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.processor = this.ctx.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = (ev) => {
      if (!this.isRecording) return;
      const input = ev.inputBuffer.getChannelData(0);
      this.chunks.push(new Float32Array(input));
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
      this.onLevel(Math.min(1, Math.sqrt(sum / input.length) * 6));
    };
    src.connect(this.processor);
    this.processor.connect(this.ctx.destination);
    this.isRecording = true;
  }

  stop() {
    this.isRecording = false;
    this.onLevel(0);
    if (this.processor) { try { this.processor.disconnect(); } catch {} this.processor = null; }
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    if (this.ctx) { this.ctx.close().catch(() => {}); this.ctx = null; }

    const totalLen = this.chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const c of this.chunks) { merged.set(c, offset); offset += c.length; }
    return encodePcmWav(merged, this.sampleRate);
  }
}

function encodePcmWav(samples, sampleRate) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buf);
  const ws = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  ws(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  ws(8, "WAVE");
  ws(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ws(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let pos = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    pos += 2;
  }
  return new Blob([buf], { type: "audio/wav" });
}
