/**
 * Studio One-Inspired Modular FX Plugin Rack (10 Real Web Audio DSP Plugins)
 * - Pro EQ (3-Band Parametric EQ)
 * - Compressor (Studio Dynamics)
 * - Open AIR Reverb (4 Real Algorithmic Concert/Room/Cathedral/Plate Impulse Responses)
 * - Analog Delay (Stereo Feedback Echo)
 * - Chorus Ensemble (LFO Modulated Stereo Widener)
 * - Phaser (4-Stage Cascaded All-Pass Filter)
 * - Redlight Drive (Tube / Tape Saturation WaveShaper)
 * - Vinyl Lo-Fi (Band-Shaped Warm Retro Filter)
 * - Auto-Tremolo (LFO Amplitude Modulation)
 * - Master Limiter (Brickwall Dynamics Limiter)
 */

export const FX_CATALOG = [
  {
    id: "pro_eq", name: "Pro EQ", tag: "均衡器", color: "#38bdf8",
    params: [
      { key: "low", label: "低频 Low", min: -12, max: 12, step: 0.5, def: 1.5, unit: "dB" },
      { key: "mid", label: "中频 Mid", min: -12, max: 12, step: 0.5, def: 0, unit: "dB" },
      { key: "high", label: "高频 High", min: -12, max: 12, step: 0.5, def: 1.5, unit: "dB" },
    ],
  },
  {
    id: "compressor", name: "Compressor", tag: "压缩器", color: "#f59e0b",
    params: [
      { key: "threshold", label: "阈值", min: -40, max: 0, step: 1, def: -16, unit: "dB" },
      { key: "ratio", label: "压缩比", min: 1, max: 12, step: 0.5, def: 3.5, unit: ":1" },
    ],
  },
  {
    id: "open_air", name: "Open AIR Reverb", tag: "空间混响", color: "#a78bfa",
    spaces: [
      { id: "hall", label: "音乐厅 Hall" },
      { id: "room", label: "木质房间 Room" },
      { id: "cathedral", label: "大教堂 Cathedral" },
      { id: "plate", label: "复古板式 Plate" },
    ],
    params: [
      { key: "mix", label: "混响量", min: 0, max: 0.85, step: 0.01, def: 0.3, unit: "" },
    ],
  },
  {
    id: "analog_delay", name: "Analog Delay", tag: "模拟回声", color: "#34d399",
    params: [
      { key: "time", label: "时间", min: 0.08, max: 0.75, step: 0.01, def: 0.34, unit: "s" },
      { key: "feedback", label: "反馈", min: 0, max: 0.72, step: 0.02, def: 0.32, unit: "" },
      { key: "mix", label: "湿声", min: 0, max: 0.7, step: 0.01, def: 0.16, unit: "" },
    ],
  },
  {
    id: "chorus", name: "Chorus Ensemble", tag: "宽广合唱", color: "#06b6d4",
    params: [
      { key: "rate", label: "速度", min: 0.2, max: 5, step: 0.1, def: 1.1, unit: "Hz" },
      { key: "depth", label: "深度", min: 0, max: 1, step: 0.02, def: 0.45, unit: "" },
      { key: "mix", label: "混合", min: 0, max: 0.75, step: 0.01, def: 0.28, unit: "" },
    ],
  },
  {
    id: "phaser", name: "Phaser", tag: "迷幻移相", color: "#ec4899",
    params: [
      { key: "rate", label: "扫描", min: 0.1, max: 4, step: 0.1, def: 0.6, unit: "Hz" },
      { key: "depth", label: "共振", min: 0, max: 1, step: 0.02, def: 0.6, unit: "" },
      { key: "mix", label: "混合", min: 0, max: 0.75, step: 0.01, def: 0.32, unit: "" },
    ],
  },
  {
    id: "tape_drive", name: "Redlight Drive", tag: "磁带饱和", color: "#ef4444",
    params: [
      { key: "drive", label: "过载", min: 0, max: 1, step: 0.02, def: 0.28, unit: "" },
      { key: "tone", label: "音色", min: 900, max: 9500, step: 100, def: 5200, unit: "Hz" },
    ],
  },
  {
    id: "lofi_tone", name: "Vinyl Lo-Fi", tag: "复古滤镜", color: "#eab308",
    params: [
      { key: "cutoff", label: "高频切", min: 700, max: 8500, step: 100, def: 2400, unit: "Hz" },
      { key: "warmth", label: "暖度", min: 0, max: 1, step: 0.02, def: 0.45, unit: "" },
    ],
  },
  {
    id: "tremolo", name: "Auto-Tremolo", tag: "律动颤音", color: "#fb923c",
    params: [
      { key: "rate", label: "频率", min: 0.5, max: 10, step: 0.2, def: 3.5, unit: "Hz" },
      { key: "depth", label: "幅度", min: 0, max: 0.85, step: 0.02, def: 0.4, unit: "" },
    ],
  },
  {
    id: "limiter", name: "Master Limiter", tag: "母带限制", color: "#64748b",
    params: [
      { key: "ceiling", label: "上限", min: -12, max: -0.5, step: 0.5, def: -2, unit: "dB" },
    ],
  },
];

function makeSaturationCurve(amount) {
  const k = Math.max(0.01, amount * 42);
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

function createSpaceIR(ctx, space = "hall") {
  const presets = {
    room:      { dur: 1.0, decay: 2.8 },
    plate:     { dur: 1.8, decay: 2.0 },
    hall:      { dur: 2.7, decay: 2.3 },
    cathedral: { dur: 4.5, decay: 1.8 },
  };
  const cfg = presets[space] || presets.hall;
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * cfg.dur);
  const ir = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, cfg.decay);
      d[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return ir;
}

export class StudioFxRack {
  constructor(ctx) {
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.output = ctx.createGain();

    // State of all 10 insert modules (default: Pro EQ, Compressor, Open AIR, Limiter active)
    this.state = {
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

    this._buildChain();
    this.syncAll();
  }

  _buildChain() {
    const ctx = this.ctx;

    // 1. Pro EQ (3-band)
    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = "lowshelf"; this.eqLow.frequency.value = 180;
    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = "peaking"; this.eqMid.frequency.value = 1200; this.eqMid.Q.value = 1.0;
    this.eqHigh = ctx.createBiquadFilter();
    this.eqHigh.type = "highshelf"; this.eqHigh.frequency.value = 5500;

    // 2. Redlight Tape Drive
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = "2x";
    this.driveTone = ctx.createBiquadFilter();
    this.driveTone.type = "lowpass";

    // 3. Vinyl Lo-Fi
    this.lofiLp = ctx.createBiquadFilter();
    this.lofiLp.type = "lowpass";
    this.lofiHp = ctx.createBiquadFilter();
    this.lofiHp.type = "highpass";

    // 4. Phaser (parallel wet/dry)
    this.phaserIn = ctx.createGain();
    this.phaserDry = ctx.createGain();
    this.phaserWet = ctx.createGain();
    this.phaserOut = ctx.createGain();
    this.phaserStages = [0, 1, 2, 3].map(() => {
      const f = ctx.createBiquadFilter();
      f.type = "allpass"; f.frequency.value = 900; f.Q.value = 3;
      return f;
    });
    this.phaserLfo = ctx.createOscillator();
    this.phaserLfoGain = ctx.createGain();
    this.phaserLfo.frequency.value = 0.6;
    this.phaserLfoGain.gain.value = 600;
    this.phaserLfo.connect(this.phaserLfoGain);
    this.phaserStages.forEach((st) => this.phaserLfoGain.connect(st.frequency));
    this.phaserLfo.start();

    this.phaserIn.connect(this.phaserDry);
    this.phaserDry.connect(this.phaserOut);
    this.phaserIn.connect(this.phaserStages[0]);
    this.phaserStages[0].connect(this.phaserStages[1]);
    this.phaserStages[1].connect(this.phaserStages[2]);
    this.phaserStages[2].connect(this.phaserStages[3]);
    this.phaserStages[3].connect(this.phaserWet);
    this.phaserWet.connect(this.phaserOut);

    // 5. Chorus (modulated short delay)
    this.chorusIn = ctx.createGain();
    this.chorusDry = ctx.createGain();
    this.chorusWet = ctx.createGain();
    this.chorusOut = ctx.createGain();
    this.chorusDelay = ctx.createDelay(0.1);
    this.chorusDelay.delayTime.value = 0.022;
    this.chorusLfo = ctx.createOscillator();
    this.chorusLfoGain = ctx.createGain();
    this.chorusLfo.frequency.value = 1.1;
    this.chorusLfoGain.gain.value = 0.004;
    this.chorusLfo.connect(this.chorusLfoGain);
    this.chorusLfoGain.connect(this.chorusDelay.delayTime);
    this.chorusLfo.start();

    this.chorusIn.connect(this.chorusDry);
    this.chorusDry.connect(this.chorusOut);
    this.chorusIn.connect(this.chorusDelay);
    this.chorusDelay.connect(this.chorusWet);
    this.chorusWet.connect(this.chorusOut);

    // 6. Auto-Tremolo
    this.tremoloGain = ctx.createGain();
    this.tremoloGain.gain.value = 1.0;
    this.tremoloLfo = ctx.createOscillator();
    this.tremoloLfoGain = ctx.createGain();
    this.tremoloLfo.frequency.value = 3.5;
    this.tremoloLfoGain.gain.value = 0;
    this.tremoloLfo.connect(this.tremoloLfoGain);
    this.tremoloLfoGain.connect(this.tremoloGain.gain);
    this.tremoloLfo.start();

    // 7. Compressor
    this.comp = ctx.createDynamicsCompressor();
    this.comp.attack.value = 0.006;
    this.comp.release.value = 0.16;

    // 8. Analog Delay (parallel send)
    this.delayNode = ctx.createDelay(1.0);
    this.delayFb = ctx.createGain();
    this.delayLp = ctx.createBiquadFilter();
    this.delayLp.type = "lowpass"; this.delayLp.frequency.value = 2800;
    this.delaySend = ctx.createGain();
    this.delaySend.connect(this.delayNode);
    this.delayNode.connect(this.delayLp);
    this.delayLp.connect(this.delayFb);
    this.delayFb.connect(this.delayNode);

    // 9. Open AIR Convolution Reverb (parallel send)
    this.reverbConvolver = ctx.createConvolver();
    this.reverbConvolver.buffer = createSpaceIR(ctx, "hall");
    this.reverbSend = ctx.createGain();
    this.reverbSend.connect(this.reverbConvolver);

    // 10. Master Limiter
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.08;

    // Connect main serial chain
    this.input.connect(this.eqLow);
    this.eqLow.connect(this.eqMid);
    this.eqMid.connect(this.eqHigh);
    this.eqHigh.connect(this.shaper);
    this.shaper.connect(this.driveTone);
    this.driveTone.connect(this.lofiHp);
    this.lofiHp.connect(this.lofiLp);
    this.lofiLp.connect(this.phaserIn);
    this.phaserOut.connect(this.chorusIn);
    this.chorusOut.connect(this.tremoloGain);
    this.tremoloGain.connect(this.comp);

    // Parallel Delay & Reverb after Compressor into Limiter
    this.comp.connect(this.limiter);
    this.comp.connect(this.delaySend);
    this.delayLp.connect(this.limiter);
    this.comp.connect(this.reverbSend);
    this.reverbConvolver.connect(this.limiter);

    this.limiter.connect(this.output);
    this._currentSpace = "hall";
  }

  updatePlugin(id, patch) {
    if (!this.state[id]) return;
    Object.assign(this.state[id], patch);
    this.syncAll();
  }

  syncAll() {
    const t = this.ctx.currentTime;
    const st = this.state;

    // Pro EQ
    this.eqLow.gain.setTargetAtTime(st.pro_eq.enabled ? st.pro_eq.low : 0, t, 0.02);
    this.eqMid.gain.setTargetAtTime(st.pro_eq.enabled ? st.pro_eq.mid : 0, t, 0.02);
    this.eqHigh.gain.setTargetAtTime(st.pro_eq.enabled ? st.pro_eq.high : 0, t, 0.02);

    // Tape Drive
    this.shaper.curve = st.tape_drive.enabled ? makeSaturationCurve(st.tape_drive.drive) : null;
    this.driveTone.frequency.setTargetAtTime(st.tape_drive.enabled ? st.tape_drive.tone : 18000, t, 0.02);

    // Lo-Fi
    this.lofiLp.frequency.setTargetAtTime(st.lofi_tone.enabled ? st.lofi_tone.cutoff : 18000, t, 0.02);
    this.lofiHp.frequency.setTargetAtTime(st.lofi_tone.enabled ? 120 + st.lofi_tone.warmth * 180 : 20, t, 0.02);

    // Phaser
    this.phaserLfo.frequency.setTargetAtTime(st.phaser.rate, t, 0.03);
    this.phaserLfoGain.gain.setTargetAtTime(st.phaser.enabled ? st.phaser.depth * 900 : 0, t, 0.03);
    this.phaserWet.gain.setTargetAtTime(st.phaser.enabled ? st.phaser.mix : 0, t, 0.02);
    this.phaserDry.gain.setTargetAtTime(st.phaser.enabled ? 1 - st.phaser.mix * 0.45 : 1, t, 0.02);

    // Chorus
    this.chorusLfo.frequency.setTargetAtTime(st.chorus.rate, t, 0.03);
    this.chorusLfoGain.gain.setTargetAtTime(st.chorus.enabled ? st.chorus.depth * 0.008 : 0, t, 0.03);
    this.chorusWet.gain.setTargetAtTime(st.chorus.enabled ? st.chorus.mix : 0, t, 0.02);
    this.chorusDry.gain.setTargetAtTime(st.chorus.enabled ? 1 - st.chorus.mix * 0.35 : 1, t, 0.02);

    // Tremolo
    this.tremoloLfo.frequency.setTargetAtTime(st.tremolo.rate, t, 0.03);
    this.tremoloLfoGain.gain.setTargetAtTime(st.tremolo.enabled ? st.tremolo.depth * 0.48 : 0, t, 0.02);
    this.tremoloGain.gain.setTargetAtTime(st.tremolo.enabled ? 1 - st.tremolo.depth * 0.48 : 1, t, 0.02);

    // Compressor
    this.comp.threshold.setTargetAtTime(st.compressor.enabled ? st.compressor.threshold : 0, t, 0.02);
    this.comp.ratio.setTargetAtTime(st.compressor.enabled ? st.compressor.ratio : 1, t, 0.02);

    // Delay
    this.delayNode.delayTime.setTargetAtTime(st.analog_delay.time, t, 0.03);
    this.delayFb.gain.setTargetAtTime(st.analog_delay.enabled ? st.analog_delay.feedback : 0, t, 0.02);
    this.delaySend.gain.setTargetAtTime(st.analog_delay.enabled ? st.analog_delay.mix : 0, t, 0.02);

    // Open AIR Reverb
    if (st.open_air.space !== this._currentSpace) {
      this._currentSpace = st.open_air.space;
      this.reverbConvolver.buffer = createSpaceIR(this.ctx, st.open_air.space);
    }
    this.reverbSend.gain.setTargetAtTime(st.open_air.enabled ? st.open_air.mix : 0, t, 0.03);

    // Master Limiter
    this.limiter.threshold.setTargetAtTime(st.limiter.enabled ? st.limiter.ceiling : 0, t, 0.02);
    this.limiter.ratio.setTargetAtTime(st.limiter.enabled ? 20 : 1, t, 0.02);
  }
}
