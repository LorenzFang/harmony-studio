/**
 * Studio One-style Project Templates & Classic Chord Progressions
 * Focused on real acoustic, classical, orchestral, folk, eastern, and jazz music — ZERO disco beatbox!
 */

export const CLASSIC_PROGRESSIONS = [
  {
    id: "chopin_waltz",
    name: "肖邦式浪漫夜曲",
    desc: "忧郁深情的小调回旋",
    key: "A minor",
    chords: ["Am", "Dm7", "G7", "Cmaj7", "Fmaj7", "Dm7", "E7", "Am"],
  },
  {
    id: "canon",
    name: "帕赫贝尔卡农进行",
    desc: "古典最经典温暖走向",
    key: "C major",
    chords: ["C", "G", "Am", "Em", "F", "C", "F", "G"],
  },
  {
    id: "hisaishi",
    name: "久石让 / 动漫清新",
    desc: "四级大七起手，清澈治愈",
    key: "C major",
    chords: ["Fmaj7", "G7", "Em7", "Am7", "Dm7", "G7", "Cmaj7", "Cmaj7"],
  },
  {
    id: "cinematic_epic",
    name: "电影管弦史诗",
    desc: "宽阔情绪推进，适合弦乐圆号",
    key: "D minor",
    chords: ["Dm", "Bb", "F", "C", "Dm", "Bb", "Gm", "A7"],
  },
  {
    id: "jazz_autumn",
    name: "爵士秋叶 II-V-I",
    desc: "丝滑七和弦与九和弦",
    key: "C major",
    chords: ["Dm9", "G7", "Cmaj7", "Fmaj7", "Bm7", "E7", "Am9", "Am9"],
  },
  {
    id: "eastern_poem",
    name: "东方古风五声",
    desc: "留白典雅，适合古筝长笛",
    key: "D minor",
    chords: ["Dm", "C", "Bb", "Am", "Gm", "F", "C", "Dm"],
  },
];

export const PROJECT_TEMPLATES = {
  chopin_nocturne: {
    id: "chopin_nocturne",
    name: "🎹 肖邦式夜曲（3/4 浪漫钢琴+大提琴）",
    bpm: 76,
    beatsPerBar: 3,
    totalBars: 8,
    keyLabel: "A 小调 (A minor)",
    arranger: [
      { name: "主题 A", bar: 0, lengthBars: 4, color: "#60a5fa" },
      { name: "情绪展开", bar: 4, lengthBars: 4, color: "#a78bfa" },
    ],
    chordTrack: [
      { bar: 0, lengthBars: 1, symbol: "Am" },
      { bar: 1, lengthBars: 1, symbol: "Dm7" },
      { bar: 2, lengthBars: 1, symbol: "G7" },
      { bar: 3, lengthBars: 1, symbol: "Cmaj7" },
      { bar: 4, lengthBars: 1, symbol: "Fmaj7" },
      { bar: 5, lengthBars: 1, symbol: "Dm7" },
      { bar: 6, lengthBars: 1, symbol: "E7" },
      { bar: 7, lengthBars: 1, symbol: "Am" },
    ],
    tracks: [
      {
        id: "t_melody", name: "主旋律 / 哼唱轨", instrument: "acoustic_grand_piano",
        texture: "free", followChords: false, color: "#f59e0b",
        volume: 0.9, pan: 0.05, muted: false, solo: false,
        notes: [
          { startBeat: 0, durationBeats: 2, midi: 76, name: "E5", velocity: 0.78 },
          { startBeat: 2, durationBeats: 1, midi: 72, name: "C5", velocity: 0.68 },
          { startBeat: 3, durationBeats: 2, midi: 74, name: "D5", velocity: 0.76 },
          { startBeat: 5, durationBeats: 1, midi: 72, name: "C5", velocity: 0.66 },
          { startBeat: 6, durationBeats: 2, midi: 71, name: "B4", velocity: 0.75 },
          { startBeat: 8, durationBeats: 1, midi: 74, name: "D5", velocity: 0.7 },
          { startBeat: 9, durationBeats: 3, midi: 72, name: "C5", velocity: 0.74 },
          { startBeat: 12, durationBeats: 2, midi: 77, name: "F5", velocity: 0.84 },
          { startBeat: 14, durationBeats: 1, midi: 76, name: "E5", velocity: 0.74 },
          { startBeat: 15, durationBeats: 2, midi: 74, name: "D5", velocity: 0.76 },
          { startBeat: 17, durationBeats: 1, midi: 72, name: "C5", velocity: 0.68 },
          { startBeat: 18, durationBeats: 2, midi: 71, name: "B4", velocity: 0.78 },
          { startBeat: 20, durationBeats: 1, midi: 68, name: "G#4", velocity: 0.7 },
          { startBeat: 21, durationBeats: 3, midi: 69, name: "A4", velocity: 0.74 },
        ],
      },
      {
        id: "t_piano_lh", name: "古典钢琴左手", instrument: "acoustic_grand_piano",
        texture: "chopin_nocturne", followChords: true, color: "#38bdf8",
        volume: 0.76, pan: -0.15, muted: false, solo: false, notes: [],
      },
      {
        id: "t_cello", name: "独奏大提琴", instrument: "cello",
        texture: "cello_counterpoint", followChords: true, color: "#a78bfa",
        volume: 0.68, pan: -0.25, muted: false, solo: false, notes: [],
      },
    ],
  },

  hisaishi_strings: {
    id: "hisaishi_strings",
    name: "🎻 久石让清新配乐（4/4 钢琴+弦乐+长笛）",
    bpm: 86,
    beatsPerBar: 4,
    totalBars: 8,
    keyLabel: "C 大调 (C major)",
    arranger: [
      { name: "微风主题", bar: 0, lengthBars: 4, color: "#34d399" },
      { name: "晴空弦乐", bar: 4, lengthBars: 4, color: "#38bdf8" },
    ],
    chordTrack: [
      { bar: 0, lengthBars: 1, symbol: "Fmaj7" },
      { bar: 1, lengthBars: 1, symbol: "G7" },
      { bar: 2, lengthBars: 1, symbol: "Em7" },
      { bar: 3, lengthBars: 1, symbol: "Am7" },
      { bar: 4, lengthBars: 1, symbol: "Dm7" },
      { bar: 5, lengthBars: 1, symbol: "G7" },
      { bar: 6, lengthBars: 2, symbol: "Cmaj7" },
    ],
    tracks: [
      {
        id: "t_melody", name: "银笛主旋律 / 哼唱轨", instrument: "flute",
        texture: "free", followChords: false, color: "#f59e0b",
        volume: 0.78, pan: 0.12, muted: false, solo: false,
        notes: [
          { startBeat: 0, durationBeats: 1.5, midi: 76, name: "E5", velocity: 0.74 },
          { startBeat: 1.5, durationBeats: 0.5, midi: 74, name: "D5", velocity: 0.68 },
          { startBeat: 2, durationBeats: 2, midi: 72, name: "C5", velocity: 0.76 },
          { startBeat: 4, durationBeats: 1.5, midi: 74, name: "D5", velocity: 0.74 },
          { startBeat: 5.5, durationBeats: 0.5, midi: 76, name: "E5", velocity: 0.7 },
          { startBeat: 6, durationBeats: 2, midi: 79, name: "G5", velocity: 0.8 },
          { startBeat: 8, durationBeats: 2, midi: 76, name: "E5", velocity: 0.74 },
          { startBeat: 10, durationBeats: 2, midi: 74, name: "D5", velocity: 0.7 },
          { startBeat: 12, durationBeats: 4, midi: 72, name: "C5", velocity: 0.76 },
          { startBeat: 16, durationBeats: 2, midi: 77, name: "F5", velocity: 0.78 },
          { startBeat: 18, durationBeats: 2, midi: 76, name: "E5", velocity: 0.74 },
          { startBeat: 20, durationBeats: 2, midi: 74, name: "D5", velocity: 0.72 },
          { startBeat: 22, durationBeats: 2, midi: 71, name: "B4", velocity: 0.7 },
          { startBeat: 24, durationBeats: 6, midi: 72, name: "C5", velocity: 0.76 },
        ],
      },
      {
        id: "t_piano", name: "三角钢琴流动琶音", instrument: "acoustic_grand_piano",
        texture: "classical_arpeggio", followChords: true, color: "#38bdf8",
        volume: 0.8, pan: -0.1, muted: false, solo: false, notes: [],
      },
      {
        id: "t_strings", name: "交响弦乐合奏", instrument: "string_ensemble_1",
        texture: "strings_sustained", followChords: true, color: "#34d399",
        volume: 0.62, pan: 0.2, muted: false, solo: false, notes: [],
      },
    ],
  },

  acoustic_guitar_folk: {
    id: "acoustic_guitar_folk",
    name: "🎸 午后尼龙吉他指弹（4/4 木吉他+大提琴+竖琴）",
    bpm: 84,
    beatsPerBar: 4,
    totalBars: 8,
    keyLabel: "C 大调 (C major)",
    arranger: [
      { name: "午后主歌", bar: 0, lengthBars: 4, color: "#fb923c" },
      { name: "温暖副歌", bar: 4, lengthBars: 4, color: "#34d399" },
    ],
    chordTrack: [
      { bar: 0, lengthBars: 1, symbol: "C" },
      { bar: 1, lengthBars: 1, symbol: "G" },
      { bar: 2, lengthBars: 1, symbol: "Am" },
      { bar: 3, lengthBars: 1, symbol: "Em" },
      { bar: 4, lengthBars: 1, symbol: "F" },
      { bar: 5, lengthBars: 1, symbol: "C" },
      { bar: 6, lengthBars: 1, symbol: "Dm7" },
      { bar: 7, lengthBars: 1, symbol: "G7" },
    ],
    tracks: [
      {
        id: "t_melody", name: "小提琴主旋律 / 哼唱轨", instrument: "violin",
        texture: "free", followChords: false, color: "#f59e0b",
        volume: 0.72, pan: 0.15, muted: false, solo: false,
        notes: [
          { startBeat: 0, durationBeats: 2, midi: 76, name: "E5", velocity: 0.7 },
          { startBeat: 2, durationBeats: 2, midi: 72, name: "C5", velocity: 0.68 },
          { startBeat: 4, durationBeats: 2, midi: 74, name: "D5", velocity: 0.72 },
          { startBeat: 6, durationBeats: 2, midi: 71, name: "B4", velocity: 0.66 },
          { startBeat: 8, durationBeats: 4, midi: 72, name: "C5", velocity: 0.7 },
          { startBeat: 16, durationBeats: 2, midi: 77, name: "F5", velocity: 0.74 },
          { startBeat: 18, durationBeats: 2, midi: 76, name: "E5", velocity: 0.7 },
          { startBeat: 20, durationBeats: 4, midi: 74, name: "D5", velocity: 0.72 },
        ],
      },
      {
        id: "t_guitar", name: "古典尼龙吉他", instrument: "acoustic_guitar_nylon",
        texture: "guitar_fingerstyle", followChords: true, color: "#fb923c",
        volume: 0.86, pan: -0.18, muted: false, solo: false, notes: [],
      },
      {
        id: "t_cello", name: "大提琴暖底", instrument: "cello",
        texture: "cello_counterpoint", followChords: true, color: "#a78bfa",
        volume: 0.65, pan: 0.22, muted: false, solo: false, notes: [],
      },
    ],
  },

  eastern_poetic: {
    id: "eastern_poetic",
    name: "🎋 东方诗意五声（古筝+长笛+弦乐）",
    bpm: 74,
    beatsPerBar: 4,
    totalBars: 8,
    keyLabel: "D 小调五声 (D minor)",
    arranger: [
      { name: "山水起兴", bar: 0, lengthBars: 4, color: "#14b8a6" },
      { name: "云雾舒展", bar: 4, lengthBars: 4, color: "#60a5fa" },
    ],
    chordTrack: [
      { bar: 0, lengthBars: 1, symbol: "Dm" },
      { bar: 1, lengthBars: 1, symbol: "C" },
      { bar: 2, lengthBars: 1, symbol: "Bb" },
      { bar: 3, lengthBars: 1, symbol: "Am" },
      { bar: 4, lengthBars: 1, symbol: "Gm" },
      { bar: 5, lengthBars: 1, symbol: "F" },
      { bar: 6, lengthBars: 1, symbol: "C" },
      { bar: 7, lengthBars: 1, symbol: "Dm" },
    ],
    tracks: [
      {
        id: "t_melody", name: "竹笛/长笛旋律", instrument: "flute",
        texture: "free", followChords: false, color: "#f59e0b",
        volume: 0.78, pan: 0.1, muted: false, solo: false,
        notes: [
          { startBeat: 0, durationBeats: 2, midi: 74, name: "D5", velocity: 0.72 },
          { startBeat: 2, durationBeats: 1, midi: 77, name: "F5", velocity: 0.74 },
          { startBeat: 3, durationBeats: 1, midi: 79, name: "G5", velocity: 0.76 },
          { startBeat: 4, durationBeats: 4, midi: 81, name: "A5", velocity: 0.78 },
          { startBeat: 8, durationBeats: 2, midi: 79, name: "G5", velocity: 0.72 },
          { startBeat: 10, durationBeats: 2, midi: 77, name: "F5", velocity: 0.7 },
          { startBeat: 12, durationBeats: 4, midi: 74, name: "D5", velocity: 0.74 },
        ],
      },
      {
        id: "t_koto", name: "古筝五声拨弦", instrument: "koto",
        texture: "pentatonic_flow", followChords: true, color: "#14b8a6",
        volume: 0.84, pan: -0.2, muted: false, solo: false, notes: [],
      },
      {
        id: "t_strings", name: "东方弦乐铺底", instrument: "string_ensemble_1",
        texture: "strings_sustained", followChords: true, color: "#60a5fa",
        volume: 0.56, pan: 0.2, muted: false, solo: false, notes: [],
      },
    ],
  },

  blank_piano: {
    id: "blank_piano",
    name: "📄 空白钢琴草稿（从你哼的第一句开始）",
    bpm: 84,
    beatsPerBar: 4,
    totalBars: 8,
    keyLabel: "C 大调 (待你哼唱判调)",
    arranger: [{ name: "我的灵感", bar: 0, lengthBars: 8, color: "#60a5fa" }],
    chordTrack: [
      { bar: 0, lengthBars: 2, symbol: "Cmaj7" },
      { bar: 2, lengthBars: 2, symbol: "Am7" },
      { bar: 4, lengthBars: 2, symbol: "Fmaj7" },
      { bar: 6, lengthBars: 2, symbol: "G7" },
    ],
    tracks: [
      {
        id: "t_melody", name: "我的哼唱旋律", instrument: "acoustic_grand_piano",
        texture: "free", followChords: false, color: "#f59e0b",
        volume: 0.9, pan: 0, muted: false, solo: false, notes: [],
      },
      {
        id: "t_piano_lh", name: "三角钢琴伴奏", instrument: "acoustic_grand_piano",
        texture: "chopin_nocturne", followChords: true, color: "#38bdf8",
        volume: 0.78, pan: -0.1, muted: false, solo: false, notes: [],
      },
      {
        id: "t_strings", name: "弦乐氛围托底", instrument: "string_ensemble_1",
        texture: "strings_sustained", followChords: true, color: "#a78bfa",
        volume: 0.55, pan: 0.15, muted: true, solo: false, notes: [],
      },
    ],
  },
};
