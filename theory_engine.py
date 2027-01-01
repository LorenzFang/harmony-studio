"""
Harmony Studio — Rigorous Music Theory Engine (powered by music21)
- Roman numeral functional analysis per chord & cadence detection
- Real orchestral/acoustic instrument playable range clamping & validation
- Voice-leading audit (parallel 5ths/8ths detection, average voice movement score)
- Composable Parametric Composer (NOT hardcoded genre templates!)
"""

from __future__ import annotations

import math
import random
import re
from typing import Any

import music21

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# Real acoustic/orchestral playable MIDI ranges (inclusive)
INSTRUMENT_RANGES: dict[str, tuple[int, int]] = {
    "acoustic_grand_piano":  (21, 108),
    "bright_acoustic_piano": (21, 108),
    "electric_piano_1":      (28, 103),
    "harpsichord":           (29, 89),
    "celesta":               (60, 108),
    "church_organ":          (24, 96),
    "violin":                (55, 100),  # G3..E7
    "viola":                 (48, 88),   # C3..E6
    "cello":                 (36, 76),   # C2..E5
    "contrabass":            (28, 60),   # E1..C4
    "acoustic_bass":         (28, 62),
    "string_ensemble_1":     (36, 96),
    "pizzicato_strings":     (36, 92),
    "acoustic_guitar_nylon": (40, 83),   # E2..B5
    "acoustic_guitar_steel": (40, 84),
    "electric_guitar_jazz":  (40, 86),
    "electric_guitar_clean": (40, 86),
    "orchestral_harp":       (24, 103),
    "koto":                  (48, 84),
    "flute":                 (60, 96),   # C4..C7
    "oboe":                  (58, 91),   # Bb3..G6
    "clarinet":              (50, 94),   # D3..Bb6
    "bassoon":               (34, 75),   # Bb1..Eb5
    "french_horn":           (35, 77),   # B1..F5
    "trumpet":               (54, 86),   # F#3..D6
    "trombone":              (40, 72),   # E2..C5
    "alto_sax":              (49, 81),   # Db3..A5
    "tenor_sax":             (44, 76),   # Ab2..E5
    "choir_aahs":            (48, 81),
    "vibraphone":            (53, 89),
    "marimba":               (45, 96),
    "timpani":               (36, 57),
}

DYNAMICS_MAP: dict[str, float] = {
    "pp": 0.30,
    "p":  0.44,
    "mp": 0.58,
    "mf": 0.72,
    "f":  0.84,
    "ff": 0.95,
}


def midi_to_name(m: int) -> str:
    return f"{NOTE_NAMES[m % 12]}{(m // 12) - 1}"


def clamp_to_instrument_range(midi: int, instrument: str) -> int:
    lo, hi = INSTRUMENT_RANGES.get(instrument, (36, 96))
    m = int(midi)
    while m < lo:
        m += 12
    while m > hi:
        m -= 12
    return max(lo, min(hi, m))


def normalize_chord_for_music21(symbol: str) -> str:
    cleaned = (symbol or "C").strip()
    norm = re.sub(r"^([A-G])b", r"\1-", cleaned)
    norm = re.sub(r"/([A-G])b", r"/\1-", norm)
    norm = norm.replace("maj9", "M9").replace("maj7", "M7").replace("min7", "m7").replace("min", "m")
    return norm


def parse_chord_symbol(symbol: str, base_octave: int = 4) -> tuple[int, list[int]]:
    """Return (root_pc, sorted_midi_pitches_near_base_octave) via music21."""
    norm = normalize_chord_for_music21(symbol)
    try:
        cs = music21.harmony.ChordSymbol(norm)
        pcs = [p.pitchClass for p in cs.pitches]
        root_pc = cs.root().pitchClass
    except Exception:
        pcs = [0, 4, 7]
        root_pc = 0

    base = (base_octave + 1) * 12 + root_pc
    notes = [base]
    for pc in pcs:
        if pc == root_pc:
            continue
        c = (base_octave + 1) * 12 + pc
        while c <= base:
            c += 12
        notes.append(c)
    notes.sort()
    return root_pc, notes


def apply_voicing_style(
    chord_pcs: list[int],
    prev_voicing: list[int] | None,
    voicing_style: str = "close",
    center_midi: int = 62,
) -> list[int]:
    """Build smooth voice-led chord voicings in close, open, drop2, quartal, or shell styles."""
    if not chord_pcs:
        chord_pcs = [0, 4, 7]

    # Shell voicing keeps root + 3rd + 7th (jazz/neo-soul clarity)
    pcs = list(chord_pcs)
    if voicing_style == "shell" and len(pcs) >= 4:
        pcs = [pcs[0], pcs[1], pcs[3]]

    if not prev_voicing:
        res = []
        for idx, pc in enumerate(pcs):
            target = center_midi - 6 + idx * (5 if voicing_style == "open" else 3)
            best = min(range(target - 6, target + 7), key=lambda m: (m % 12 != pc, abs(m - target)))
            res.append(best)
        res.sort()
    else:
        avg_prev = sum(prev_voicing) / len(prev_voicing)
        res = []
        for pc in pcs:
            cands = [m for m in range(center_midi - 14, center_midi + 15) if m % 12 == pc]
            if not cands:
                continue
            best = min(cands, key=lambda m: min(abs(m - p) for p in prev_voicing) + 0.25 * abs(m - avg_prev))
            if best not in res:
                res.append(best)
        res.sort()

    if voicing_style == "drop2" and len(res) >= 3:
        res[-2] -= 12
        res.sort()
    elif voicing_style == "open" and len(res) >= 3:
        res[1] += 12
        res.sort()
    elif voicing_style == "quartal" and len(res) >= 2:
        root = res[0]
        res = [root, root + 5, root + 10]

    return res


def analyze_project_theory(
    chord_track: list[dict[str, Any]],
    tracks: list[dict[str, Any]],
    key_hint: str = "A minor",
) -> dict[str, Any]:
    """
    Rigorous music21 Music Theory Audit:
    - Computes Roman numeral functional analysis for every chord on the Chord Track
    - Detects cadences (Authentic / Half / Plagal / Deceptive)
    - Audits instrument playable ranges across all tracks
    - Checks voice-leading smoothness & parallel 5ths/8ths on chord-following tracks
    """
    # Parse key hint like "A minor", "C major", "A 小调 (A minor)"
    m = re.search(r"([A-G][#b]?)\s*(major|minor)", key_hint, re.IGNORECASE)
    tonic = m.group(1) if m else "C"
    mode = m.group(2).lower() if m else "major"
    try:
        m21_key = music21.key.Key(tonic.replace("b", "-"), mode)
    except Exception:
        m21_key = music21.key.Key("C", "major")

    roman_list: list[dict[str, Any]] = []
    voicings: list[list[int]] = []
    prev_v: list[int] | None = None

    for blk in chord_track:
        sym = str(blk.get("symbol", "C"))
        norm = normalize_chord_for_music21(sym)
        try:
            cs = music21.harmony.ChordSymbol(norm)
            rn = music21.roman.romanNumeralFromChord(cs, m21_key)
            figure = rn.figure
            func = _degree_function(rn.scaleDegree)
        except Exception:
            figure = "?"
            func = "色彩和弦"

        _, pitches = parse_chord_symbol(sym, 4)
        v = apply_voicing_style([p % 12 for p in pitches], prev_v, "close", 62)
        prev_v = v
        voicings.append(v)

        roman_list.append(
            {
                "bar": int(blk.get("bar", 0)),
                "symbol": sym,
                "roman": figure,
                "function": func,
            }
        )

    # Detect closing cadence from last two Roman numerals
    cadence = "开放进行"
    if len(roman_list) >= 2:
        r1 = roman_list[-2]["roman"].upper()
        r2 = roman_list[-1]["roman"].upper()
        if r1.startswith("V") and (r2 == "I" or r2.startswith("I7") or r2.startswith("IM")):
            cadence = "正格终止 (V → I · 完满收束)"
        elif r1.startswith("IV") and (r2 == "I" or r2.startswith("IM")):
            cadence = "变格终止 (IV → I · 宗教/抒情收束)"
        elif r1.startswith("V") and r2.startswith("VI"):
            cadence = "阻碍终止 (V → VI · 意外戏剧转折)"
        elif r2.startswith("V"):
            cadence = "半终止 (→ V · 悬念留白)"

    # Voice-leading smoothness & parallel 5th/8th audit
    total_steps = 0
    step_count = 0
    parallel_warnings = 0
    for i in range(len(voicings) - 1):
        a, b = voicings[i], voicings[i + 1]
        k = min(len(a), len(b))
        for j in range(k):
            total_steps += abs(b[j] - a[j])
            step_count += 1
        for u in range(k):
            for w in range(u + 1, k):
                iv1 = (a[w] - a[u]) % 12
                iv2 = (b[w] - b[u]) % 12
                if iv1 == iv2 and iv1 in (0, 7) and a[u] != b[u] and ((b[u] - a[u]) * (b[w] - a[w]) > 0):
                    parallel_warnings += 1

    avg_leap = round(total_steps / max(1, step_count), 2)
    smoothness = max(40, min(100, int(round(100 - max(0.0, avg_leap - 1.2) * 14))))

    # Instrument playable range audit
    range_issues: list[str] = []
    for tr in tracks:
        inst = tr.get("instrument", "acoustic_grand_piano")
        lo, hi = INSTRUMENT_RANGES.get(inst, (21, 108))
        out_notes = [n for n in tr.get("notes", []) if n["midi"] < lo or n["midi"] > hi]
        if out_notes:
            range_issues.append(
                f"「{tr.get('name', inst)}」有 {len(out_notes)} 个音符超出真实乐器音域 ({midi_to_name(lo)}–{midi_to_name(hi)})"
            )

    return {
        "key": f"{m21_key.tonic.name.replace('-', 'b')} {m21_key.mode}",
        "roman_analysis": roman_list,
        "cadence": cadence,
        "voice_leading_score": smoothness,
        "avg_voice_leap_semitones": avg_leap,
        "parallel_5th_8th_count": parallel_warnings,
        "range_issues": range_issues,
        "rigorous": len(range_issues) == 0 and smoothness >= 72,
    }


def _degree_function(deg: int | None) -> str:
    if deg in (1, 3, 6):
        return "主功能 T"
    if deg in (2, 4):
        return "下属功能 S"
    if deg in (5, 7):
        return "属功能 D"
    return "色彩和弦"


def compose_parametric_track(
    chord_track: list[dict[str, Any]],
    instrument: str = "acoustic_grand_piano",
    beats_per_bar: int = 4,
    pattern: str = "arpeggio_wave",
    voicing_style: str = "close",
    register_octave: int = 4,
    subdivision: int = 2,
    dynamics: str = "mf",
    dynamics_arc: str = "flat",
    articulation: str = "normal",
    humanize: float = 0.35,
    start_bar: int | None = None,
    end_bar: int | None = None,
) -> list[dict[str, Any]]:
    """
    Universal Composable Music-Theory Accompaniment Generator (NOT fixed genre presets).
    Any LLM or user can freely combine pattern × voicing × register × subdivision ×
    dynamics_arc × articulation × bar range, strictly clamped to the real instrument's range.
    """
    notes: list[dict[str, Any]] = []
    prev_v: list[int] | None = None
    rng = random.Random(108)
    base_vel = DYNAMICS_MAP.get(dynamics, 0.72)
    gate = 1.25 if articulation == "legato" else 0.42 if articulation == "staccato" else 0.92
    center_midi = (register_octave + 1) * 12 + 2

    # Filter chord blocks inside optional [start_bar, end_bar)
    active_blocks = []
    for blk in chord_track:
        b0 = int(blk.get("bar", 0))
        b1 = b0 + max(1, int(blk.get("lengthBars", 1)))
        if start_bar is not None and b1 <= start_bar:
            continue
        if end_bar is not None and b0 >= end_bar:
            continue
        active_blocks.append(blk)

    total_bars_span = max(1, sum(max(1, int(b.get("lengthBars", 1))) for b in active_blocks))
    bar_counter = 0

    def emit(start_b: float, dur_b: float, midi_raw: int, vel_scale: float, bar_progress: float) -> None:
        arc_mult = 1.0
        if dynamics_arc == "crescendo":
            arc_mult = 0.65 + 0.55 * bar_progress
        elif dynamics_arc == "decrescendo":
            arc_mult = 1.15 - 0.55 * bar_progress
        elif dynamics_arc == "swell":
            arc_mult = 0.68 + 0.52 * math.sin(bar_progress * math.pi)

        m_safe = clamp_to_instrument_range(midi_raw, instrument)
        jt = rng.uniform(-0.02, 0.02) * humanize
        jv = rng.uniform(-0.07, 0.07) * humanize
        vel = max(0.18, min(0.98, base_vel * vel_scale * arc_mult + jv))
        notes.append(
            {
                "startBeat": round(max(0.0, start_b + jt), 3),
                "durationBeats": round(max(0.15, dur_b * gate), 3),
                "midi": m_safe,
                "name": midi_to_name(m_safe),
                "velocity": round(vel, 3),
            }
        )

    for blk in active_blocks:
        b_start = int(blk.get("bar", 0))
        length_bars = max(1, int(blk.get("lengthBars", 1)))
        sym = str(blk.get("symbol", "C"))
        root_pc, raw_pitches = parse_chord_symbol(sym, register_octave)
        pcs = [p % 12 for p in raw_pitches]
        voicing = apply_voicing_style(pcs, prev_v, voicing_style, center_midi)
        prev_v = voicing

        bass = clamp_to_instrument_range((max(2, register_octave - 1) + 1) * 12 + root_pc, instrument)
        fifth = clamp_to_instrument_range(bass + 7, instrument)

        for local_b in range(length_bars):
            abs_bar = b_start + local_b
            if start_bar is not None and abs_bar < start_bar:
                continue
            if end_bar is not None and abs_bar >= end_bar:
                continue
            bar_pos = abs_bar * beats_per_bar
            prog = bar_counter / max(1, total_bars_span - 1) if total_bars_span > 1 else 0.5
            bar_counter += 1
            step = 1.0 / max(1, min(4, subdivision))
            n_steps = int(round(beats_per_bar / step))

            if pattern in ("sustained", "strings_sustained"):
                for idx, m in enumerate(voicing):
                    emit(bar_pos + idx * 0.025, beats_per_bar, m, 0.92 - idx * 0.04, prog)

            elif pattern == "pedal_point":
                emit(bar_pos, beats_per_bar * 0.96, bass, 1.0, prog)
                emit(bar_pos, beats_per_bar * 0.96, fifth, 0.72, prog)

            elif pattern in ("waltz", "chopin_nocturne"):
                emit(bar_pos, beats_per_bar * 0.92, bass, 1.0, prog)
                if beats_per_bar >= 3:
                    for m in voicing:
                        emit(bar_pos + 1.0, 0.9, m, 0.76, prog)
                        emit(bar_pos + 2.0, 0.85, m, 0.68, prog)
                else:
                    for i, m in enumerate([bass, fifth] + voicing):
                        off = i * (beats_per_bar / max(2, len(voicing) + 2))
                        emit(bar_pos + off, 1.1, m, 0.82, prog)

            elif pattern == "alberti":
                tri = [voicing[0], voicing[-1], voicing[min(1, len(voicing) - 1)], voicing[-1]]
                for i in range(n_steps):
                    emit(bar_pos + i * step, step, tri[i % 4], 0.95 if i % 4 == 0 else 0.72, prog)

            elif pattern in ("arpeggio_up", "arpeggio_down", "arpeggio_wave", "classical_arpeggio"):
                arp = [bass, fifth] + voicing + [voicing[0] + 12]
                if pattern == "arpeggio_down":
                    arp = list(reversed(arp))
                elif pattern in ("arpeggio_wave", "classical_arpeggio"):
                    arp = arp + list(reversed(arp[1:-1]))
                for i in range(n_steps):
                    emit(bar_pos + i * step, step * 1.8, arp[i % len(arp)], 0.98 if i == 0 else 0.76, prog)

            elif pattern in ("walking_bass", "cello_counterpoint"):
                # Descending or stepwise walking bass leading toward next bar
                walk = [bass, bass + 2, fifth, bass + 5]
                for b in range(beats_per_bar):
                    m = walk[b % len(walk)] if pattern == "walking_bass" else (bass if b == 0 else fifth if b == beats_per_bar - 1 else None)
                    if m is not None:
                        dur = 0.95 if pattern == "walking_bass" else (beats_per_bar - 1 if b == 0 else 1.0)
                        emit(bar_pos + b, dur, m, 1.0 if b == 0 else 0.82, prog)

            elif pattern == "ostinato":
                # Cinematic rhythmic pulse on root + voicing top note
                for i in range(n_steps):
                    accent = 1.0 if i % subdivision == 0 else 0.68
                    m = voicing[i % len(voicing)] if i % 2 else bass
                    emit(bar_pos + i * step, step * 0.85, m, accent, prog)

            elif pattern == "staccato_pulse":
                for b in range(beats_per_bar):
                    for m in voicing:
                        emit(bar_pos + b, 0.38, m, 0.92 if b == 0 else 0.72, prog)

            elif pattern in ("fingerstyle", "guitar_fingerstyle"):
                picks = [bass, voicing[0], voicing[1 % len(voicing)], voicing[-1], fifth, voicing[0], voicing[-1], voicing[1 % len(voicing)]]
                for i in range(min(n_steps, len(picks))):
                    emit(bar_pos + i * step, step * 2.2, picks[i], 1.0 if i in (0, 4) else 0.74, prog)

            elif pattern == "counterpoint":
                # Melodic upper/inner voice moving gently by chord tones + passing step
                top = voicing[-1]
                mid = voicing[len(voicing) // 2]
                emit(bar_pos, beats_per_bar * 0.5, top, 0.88, prog)
                emit(bar_pos + beats_per_bar * 0.5, beats_per_bar * 0.25, (top + mid) // 2, 0.76, prog)
                emit(bar_pos + beats_per_bar * 0.75, beats_per_bar * 0.25, mid, 0.82, prog)

            else:
                # Warm rolled block chord
                for idx, m in enumerate([bass] + voicing):
                    emit(bar_pos + idx * 0.03, beats_per_bar * 0.94, m, 0.95 if idx == 0 else 0.82, prog)

    notes.sort(key=lambda n: (n["startBeat"], n["midi"]))
    return notes
