"""
Harmony Studio — Studio One-Inspired Acoustic & Classical Composition Backend
Powered by:
  - librosa.pyin: high-precision continuous vocal/humming pitch & phrasing extraction
  - music21: real key detection (Krumhansl-Schmuckler), chord parsing, auto-harmonization,
             and smooth voice-leading accompaniment generation across textures & time signatures
  - mido: true multi-track Standard MIDI File (SMF Type 1) export compatible with Studio One / Cubase / MuseScore
"""

from __future__ import annotations

import asyncio
import base64
import io
import json
import math
import os
import random
import re
from pathlib import Path
from typing import Any

import librosa
import mido
import music21
import numpy as np
import soundfile as sf
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from ai_conductor import AI_CONFIG, call_llm_conductor, execute_daw_ops, get_ai_status
from theory_engine import analyze_project_theory

ROOT = Path(__file__).resolve().parent
STATIC_DIR = ROOT / "static"

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# General MIDI program numbers for multi-track MIDI export (Studio One compatible)
INSTRUMENT_GM_PROGRAM: dict[str, int] = {
    "acoustic_grand_piano": 0,
    "bright_acoustic_piano": 1,
    "electric_piano_1": 4,
    "celesta": 8,
    "vibraphone": 11,
    "marimba": 12,
    "acoustic_guitar_nylon": 24,
    "acoustic_guitar_steel": 25,
    "acoustic_bass": 32,
    "violin": 40,
    "cello": 42,
    "contrabass": 43,
    "pizzicato_strings": 45,
    "orchestral_harp": 46,
    "string_ensemble_1": 48,
    "choir_aahs": 52,
    "french_horn": 60,
    "alto_sax": 65,
    "oboe": 68,
    "clarinet": 71,
    "flute": 73,
    "koto": 107,
}

app = FastAPI(title="Harmony Studio (Studio One-Inspired DAW)")


def midi_to_name(midi_num: int) -> str:
    return f"{NOTE_NAMES[midi_num % 12]}{(midi_num // 12) - 1}"


def parse_chord_pitches(symbol: str, base_octave: int = 4) -> list[int]:
    """Use music21.harmony.ChordSymbol to parse rich chord symbols accurately."""
    cleaned = symbol.strip()
    if not cleaned:
        cleaned = "C"
    # Normalize common aliases for music21 (music21 uses '-' for flats, 'M7' for maj7)
    norm = re.sub(r"^([A-G])b", r"\1-", cleaned)
    norm = norm.replace("maj7", "M7").replace("min7", "m7").replace("min", "m")
    try:
        cs = music21.harmony.ChordSymbol(norm)
        pcs = [p.pitchClass for p in cs.pitches]
        root_pc = cs.root().pitchClass
    except Exception:
        pcs = [0, 4, 7]
        root_pc = 0

    # Build ascending voicing starting near base_octave
    base = (base_octave + 1) * 12 + root_pc
    notes = [base]
    for pc in pcs:
        if pc == root_pc:
            continue
        candidate = (base_octave + 1) * 12 + pc
        while candidate <= base:
            candidate += 12
        notes.append(candidate)
    notes.sort()
    return notes


def smooth_voice_lead(target_pcs: list[int], prev_voicing: list[int] | None, center_midi: int = 62) -> list[int]:
    """Place chord pitch-classes close to the previous voicing for silky classical voice leading."""
    if not prev_voicing:
        # Initial open-ish voicing around center_midi
        res = []
        for idx, pc in enumerate(target_pcs):
            base = center_midi - 6 + idx * 4
            best = min(range(base - 6, base + 7), key=lambda m: (m % 12 != pc, abs(m - base)))
            res.append(best)
        res.sort()
        return res

    avg_prev = sum(prev_voicing) / len(prev_voicing)
    chosen: list[int] = []
    for pc in target_pcs:
        candidates = [m for m in range(48, 80) if m % 12 == pc]
        if not candidates:
            continue
        best = min(
            candidates,
            key=lambda m: min(abs(m - p) for p in prev_voicing) + 0.25 * abs(m - avg_prev),
        )
        if best not in chosen:
            chosen.append(best)
    chosen.sort()
    return chosen or prev_voicing


def generate_texture_notes(
    chord_track: list[dict[str, Any]],
    texture: str,
    beats_per_bar: int = 4,
    humanize: float = 0.35,
) -> list[dict[str, Any]]:
    """
    Generate expressive, non-mechanical notes for a track following the Chord Track.
    Supports classical, acoustic, orchestral, jazz, and eastern textures in 4/4, 3/4, and 6/8.
    """
    notes: list[dict[str, Any]] = []
    prev_voicing: list[int] | None = None
    rng = random.Random(42)

    def add_note(start: float, dur: float, midi: int, vel: float) -> None:
        jitter_t = rng.uniform(-0.018, 0.018) * humanize
        jitter_v = rng.uniform(-0.08, 0.08) * humanize
        notes.append(
            {
                "startBeat": round(max(0.0, start + jitter_t), 3),
                "durationBeats": round(max(0.15, dur), 3),
                "midi": int(max(28, min(96, midi))),
                "name": midi_to_name(int(max(28, min(96, midi)))),
                "velocity": round(max(0.18, min(0.98, vel + jitter_v)), 3),
            }
        )

    for block in chord_track:
        bar_idx = int(block.get("bar", 0))
        length_bars = max(1, int(block.get("lengthBars", 1)))
        symbol = str(block.get("symbol", "C"))

        raw_pitches = parse_chord_pitches(symbol, base_octave=4)
        root_pc = raw_pitches[0] % 12
        chord_pcs = [p % 12 for p in raw_pitches]
        voicing = smooth_voice_lead(chord_pcs, prev_voicing, center_midi=64)
        prev_voicing = voicing

        bass_midi = 36 + root_pc
        if bass_midi < 40:
            bass_midi += 12  # warm piano/cello low register (E2..D#3)
        fifth_midi = bass_midi + 7
        octave_midi = bass_midi + 12

        for b in range(length_bars):
            bar_start = (bar_idx + b) * beats_per_bar

            if texture == "chopin_nocturne":
                # Lush Romantic left-hand sweeping bass + rolling chord + warm sustain
                if beats_per_bar == 3:
                    add_note(bar_start + 0.0, 2.8, bass_midi, 0.72)
                    add_note(bar_start + 0.5, 2.2, fifth_midi, 0.54)
                    add_note(bar_start + 1.0, 1.8, voicing[0], 0.58)
                    for idx, m in enumerate(voicing[1:]):
                        add_note(bar_start + 1.5 + idx * 0.05, 1.4, m, 0.55)
                    add_note(bar_start + 2.0, 0.95, voicing[-1], 0.48)
                    add_note(bar_start + 2.5, 0.45, voicing[0], 0.44)
                else:
                    seq = [bass_midi, fifth_midi, octave_midi, voicing[0], voicing[1 % len(voicing)], voicing[-1], voicing[1 % len(voicing)], voicing[0]]
                    sub = beats_per_bar / len(seq)
                    for i, m in enumerate(seq):
                        vel = 0.72 if i == 0 else 0.56 if i == 4 else 0.48
                        add_note(bar_start + i * sub, sub * 2.2, m, vel)

            elif texture == "alberti_bass":
                # Classic Mozart/Beethoven Alberti pattern (low - high - mid - high)
                triad = [voicing[0] - 12 if voicing[0] > 60 else voicing[0]]
                triad += [voicing[1 % len(voicing)] - (12 if voicing[0] > 60 else 0)]
                triad += [voicing[2 % len(voicing)] - (12 if voicing[0] > 60 else 0)]
                pattern = [triad[0], triad[2], triad[1], triad[2]]
                steps = beats_per_bar * 2
                for i in range(steps):
                    m = pattern[i % 4]
                    vel = 0.66 if i % 4 == 0 else 0.48
                    add_note(bar_start + i * 0.5, 0.48, m, vel)

            elif texture == "classical_arpeggio":
                # Flowing harp/piano broken chord wave across the bar
                arp = [bass_midi, fifth_midi] + voicing + [voicing[0] + 12]
                steps = beats_per_bar * 2
                for i in range(steps):
                    idx = i if i < len(arp) else max(0, 2 * len(arp) - 2 - i)
                    m = arp[idx % len(arp)]
                    vel = 0.68 if i == 0 else 0.52 + 0.08 * math.sin(i * 0.8)
                    add_note(bar_start + i * 0.5, 1.15, m, vel)

            elif texture == "guitar_fingerstyle":
                # Acoustic / nylon guitar Travis & lyrical fingerpicking
                g_bass = bass_midi
                g_notes = [m - 12 if m > 67 else m for m in voicing]
                if beats_per_bar == 3:
                    picks = [(0.0, g_bass, 0.72), (0.5, g_notes[0], 0.54), (1.0, g_notes[1 % len(g_notes)], 0.58),
                             (1.5, g_notes[-1], 0.62), (2.0, g_notes[1 % len(g_notes)], 0.52), (2.5, g_notes[0], 0.48)]
                else:
                    picks = [(0.0, g_bass, 0.74), (0.5, g_notes[0], 0.52), (1.0, g_notes[1 % len(g_notes)], 0.6),
                             (1.5, g_notes[-1], 0.64), (2.0, fifth_midi, 0.62), (2.5, g_notes[0], 0.5),
                             (3.0, g_notes[-1], 0.6), (3.5, g_notes[1 % len(g_notes)], 0.52)]
                for off, m, v in picks:
                    if off < beats_per_bar:
                        add_note(bar_start + off, 1.35, m, v)

            elif texture == "strings_sustained":
                # Warm orchestral string pad with slight staggered bow entry
                for idx, m in enumerate(voicing):
                    add_note(bar_start + idx * 0.03, beats_per_bar * 0.98, m, 0.56 - idx * 0.03)

            elif texture == "cello_counterpoint":
                # Deep singing cello bass + passing note into the next bar
                add_note(bar_start, beats_per_bar * 0.72, bass_midi, 0.74)
                passing = fifth_midi if b % 2 == 0 else bass_midi + 2
                add_note(bar_start + beats_per_bar * 0.75, beats_per_bar * 0.25, passing, 0.62)

            elif texture == "jazz_voicing":
                # Warm acoustic jazz piano comping with syncopated gentle chords
                for idx, m in enumerate(voicing):
                    add_note(bar_start + 0.0 + idx * 0.02, 1.4, m, 0.62)
                if beats_per_bar >= 4:
                    for idx, m in enumerate(voicing):
                        add_note(bar_start + 2.5 + idx * 0.02, 1.2, m, 0.54)

            elif texture == "pentatonic_flow":
                # Poetic Chinese / Eastern guzheng-like flowing pentatonic ornaments
                penta = [bass_midi, bass_midi + 7, bass_midi + 12, bass_midi + 14, bass_midi + 16, bass_midi + 19]
                for i, off in enumerate([0.0, 0.25, 0.5, 1.5, 2.0, 2.5, 3.0]):
                    if off >= beats_per_bar:
                        break
                    m = penta[i % len(penta)]
                    add_note(bar_start + off, 1.6, m, 0.64 if i in (0, 4) else 0.5)

            else:
                # block_warm: Rolled warm piano chords with sustain pedal feel
                for idx, m in enumerate([bass_midi] + voicing):
                    add_note(bar_start + idx * 0.035, beats_per_bar * 0.94, m, 0.64 if idx == 0 else 0.56)

    return notes


def harmonize_melody_music21(
    notes: list[dict[str, Any]],
    beats_per_bar: int = 4,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """
    Use music21 to detect the exact key of a hummed melody and compute 4 musical
    chord progression options (classical, romantic, cinematic, jazz).
    """
    s = music21.stream.Stream()
    max_beat = 0.0
    for n in notes:
        mn = music21.note.Note(int(n["midi"]))
        mn.quarterLength = max(0.25, float(n["durationBeats"]))
        s.insert(float(n["startBeat"]), mn)
        max_beat = max(max_beat, float(n["startBeat"]) + float(n["durationBeats"]))

    total_bars = max(4, min(16, int(math.ceil(max_beat / beats_per_bar))))

    try:
        key_obj = s.analyze("key")
        tonic_name = key_obj.tonic.name.replace("-", "b")
        mode = key_obj.mode  # 'major' or 'minor'
        conf = round(float(key_obj.correlationCoefficient), 3)
    except Exception:
        tonic_name = "C"
        mode = "major"
        conf = 0.7

    key_info = {
        "tonic": tonic_name,
        "mode": mode,
        "label": f"{tonic_name} {'大调' if mode == 'major' else '小调'} ({tonic_name} {mode})",
        "confidence": conf,
    }

    # Build diatonic chord palette using music21
    k = music21.key.Key(tonic_name.replace("b", "-"), mode)
    scale_pitches = [p.name.replace("-", "b") for p in k.getPitches()[:7]]

    def diatonic_symbol(degree: int, flavor: str) -> str:
        root = scale_pitches[(degree - 1) % 7]
        if mode == "major":
            qual_map = {
                "classical": {1: "", 2: "m", 3: "m", 4: "", 5: "7", 6: "m", 7: "dim"},
                "romantic":  {1: "maj7", 2: "m7", 3: "m7", 4: "maj7", 5: "9", 6: "m7", 7: "m7"},
                "cinematic": {1: "", 2: "m7", 3: "m", 4: "maj7", 5: "sus4", 6: "m", 7: ""},
                "jazz":      {1: "maj7", 2: "m9", 3: "m7", 4: "maj7", 5: "7", 6: "m7", 7: "m7"},
            }
        else:
            qual_map = {
                "classical": {1: "m", 2: "dim", 3: "", 4: "m", 5: "7", 6: "", 7: ""},
                "romantic":  {1: "m7", 2: "m7", 3: "maj7", 4: "m7", 5: "m7", 6: "maj7", 7: "7"},
                "cinematic": {1: "m", 2: "", 3: "", 4: "m", 5: "m", 6: "maj7", 7: ""},
                "jazz":      {1: "m9", 2: "m7", 3: "maj7", 4: "m7", 5: "7", 6: "maj7", 7: "7"},
            }
        return f"{root}{qual_map[flavor].get(degree, '')}"

    # Score candidate degrees per bar based on how well they cover the hummed melody notes in that bar
    bar_degrees: list[int] = []
    for bar in range(total_bars):
        b0 = bar * beats_per_bar
        b1 = b0 + beats_per_bar
        bar_pcs = [int(n["midi"]) % 12 for n in notes if b0 - 0.1 <= n["startBeat"] < b1]
        if not bar_pcs:
            # Cadential fallback
            fallback = [1, 6, 4, 5][bar % 4] if mode == "major" else [1, 6, 3, 7][bar % 4]
            bar_degrees.append(fallback)
            continue

        best_deg = 1
        best_score = -1.0
        for deg in [1, 2, 3, 4, 5, 6, 7]:
            sym = diatonic_symbol(deg, "classical")
            chord_pcs = {p % 12 for p in parse_chord_pitches(sym)}
            hits = sum(1.0 for pc in bar_pcs if pc in chord_pcs)
            # Prefer tonic on bar 0 and final bar, dominant on penultimate bar
            bonus = 0.0
            if bar == 0 and deg == 1:
                bonus += 0.6
            if bar == total_bars - 1 and deg == 1:
                bonus += 0.5
            if bar == total_bars - 2 and deg in (4, 5):
                bonus += 0.35
            if bar_degrees and deg == bar_degrees[-1]:
                bonus -= 0.25  # encourage harmonic movement
            score = hits + bonus
            if score > best_score:
                best_score = score
                best_deg = deg
        bar_degrees.append(best_deg)

    flavors = [
        ("classical", "古典优雅", "清晰功能进行，钢琴/弦乐最自然"),
        ("romantic", "浪漫抒情", "柔和七和弦，肖邦/久石让质感"),
        ("cinematic", "电影史诗", "宽阔色彩进行，适合管弦托底"),
        ("jazz", "爵士微醺", "丰满九和弦，温暖慵懒"),
    ]

    options = []
    for fid, fname, fdesc in flavors:
        chords = [
            {"bar": i, "lengthBars": 1, "symbol": diatonic_symbol(deg, fid)}
            for i, deg in enumerate(bar_degrees)
        ]
        options.append({"id": fid, "name": fname, "desc": fdesc, "chords": chords})

    return key_info, options


def extract_expressive_melody(
    audio: np.ndarray,
    sr: int,
    bpm: float,
    beats_per_bar: int = 4,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Use librosa.pyin to extract continuous, expressive vocal/humming notes
    preserving real durations, rests, and loudness (velocity) — NOT crushed into 16 rigid steps.
    """
    hop = 512
    frame_len = 2048
    f0, voiced_flag, voiced_probs = librosa.pyin(
        audio, fmin=80.0, fmax=1050.0, sr=sr, frame_length=frame_len, hop_length=hop
    )
    rms = librosa.feature.rms(y=audio, frame_length=frame_len, hop_length=hop)[0]
    rms_max = float(np.max(rms)) if len(rms) > 0 else 1.0
    if rms_max < 1e-6:
        rms_max = 1.0
    times = librosa.times_like(f0, sr=sr, hop_length=hop)

    contour: list[dict[str, Any]] = []
    raw_frames: list[tuple[float, int, float]] = []

    for t, freq, voiced, prob, energy in zip(times, f0, voiced_flag, voiced_probs, rms):
        if voiced and np.isfinite(freq) and (not np.isfinite(prob) or prob >= 0.35):
            midi_val = int(round(69.0 + 12.0 * math.log2(float(freq) / 440.0)))
            vel = float(0.45 + 0.5 * min(1.0, float(energy) / rms_max))
            raw_frames.append((float(t), midi_val, vel))
            contour.append({"t": round(float(t), 3), "freq": round(float(freq), 1)})
        else:
            contour.append({"t": round(float(t), 3), "freq": None})

    if not raw_frames:
        return [], contour

    # Group contiguous stable pitch segments into musical notes (eighth-note gentle grid: 0.25 beat)
    sec_per_beat = 60.0 / max(40.0, bpm)
    t0 = raw_frames[0][0]

    segments: list[dict[str, Any]] = []
    cur_midi = raw_frames[0][1]
    cur_start = raw_frames[0][0]
    cur_end = raw_frames[0][0]
    cur_vels = [raw_frames[0][2]]

    for t, m, v in raw_frames[1:]:
        if m == cur_midi and (t - cur_end) <= 0.14:
            cur_end = t
            cur_vels.append(v)
        else:
            if len(cur_vels) >= 3 and (cur_end - cur_start) >= 0.08:
                start_beat = round(((cur_start - t0) / sec_per_beat) * 4) / 4.0
                dur_beat = max(0.25, round(((cur_end - cur_start + 0.06) / sec_per_beat) * 4) / 4.0)
                segments.append(
                    {
                        "startBeat": start_beat,
                        "durationBeats": dur_beat,
                        "midi": cur_midi,
                        "name": midi_to_name(cur_midi),
                        "velocity": round(float(np.mean(cur_vels)), 3),
                    }
                )
            cur_midi = m
            cur_start = t
            cur_end = t
            cur_vels = [v]

    if len(cur_vels) >= 3 and (cur_end - cur_start) >= 0.08:
        start_beat = round(((cur_start - t0) / sec_per_beat) * 4) / 4.0
        dur_beat = max(0.25, round(((cur_end - cur_start + 0.06) / sec_per_beat) * 4) / 4.0)
        segments.append(
            {
                "startBeat": start_beat,
                "durationBeats": dur_beat,
                "midi": cur_midi,
                "name": midi_to_name(cur_midi),
                "velocity": round(float(np.mean(cur_vels)), 3),
            }
        )

    # Trim minor overlaps cleanly
    segments.sort(key=lambda x: x["startBeat"])
    cleaned: list[dict[str, Any]] = []
    for seg in segments:
        if cleaned and seg["startBeat"] < cleaned[-1]["startBeat"] + cleaned[-1]["durationBeats"]:
            prev = cleaned[-1]
            if seg["startBeat"] == prev["startBeat"]:
                if seg["durationBeats"] > prev["durationBeats"]:
                    cleaned[-1] = seg
                continue
            prev["durationBeats"] = max(0.25, round(seg["startBeat"] - prev["startBeat"], 3))
        cleaned.append(seg)

    step = max(1, len(contour) // 180)
    return cleaned, contour[::step]


# ---- API Endpoints ----

@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "engine": "Harmony Studio (librosa + music21 + mido)",
        "librosa": librosa.__version__,
        "music21": music21.__version__,
        "llm_configured": bool(os.getenv("GEMINI_API_KEY") or os.getenv("OPENAI_API_KEY")),
    }


@app.post("/api/hum-to-score")
async def hum_to_score(
    file: UploadFile = File(...),
    bpm: float = Form(88.0),
    beats_per_bar: int = Form(4),
) -> dict[str, Any]:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio upload")
    try:
        audio, sr = sf.read(io.BytesIO(raw), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        if sr != 22050:
            audio = librosa.resample(audio, orig_sr=sr, target_sr=22050)
            sr = 22050
    except Exception:
        try:
            audio, sr = librosa.load(io.BytesIO(raw), sr=22050, mono=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Audio decode failed: {exc}") from exc

    notes, contour = extract_expressive_melody(audio, sr, bpm=bpm, beats_per_bar=beats_per_bar)
    if not notes:
        return {
            "ok": False,
            "message": "没有识别到足够清晰的哼唱旋律，请靠近麦克风哼 2-4 秒再试。",
            "notes": [],
            "contour": contour,
        }

    key_info, harmonizations = harmonize_melody_music21(notes, beats_per_bar=beats_per_bar)
    return {
        "ok": True,
        "engine": f"librosa {librosa.__version__} + music21 {music21.__version__}",
        "detected_key": key_info,
        "notes": notes,
        "harmonizations": harmonizations,
        "contour": contour,
    }


class ArrangeRequest(BaseModel):
    chordTrack: list[dict[str, Any]]
    texture: str = "chopin_nocturne"
    beatsPerBar: int = 4
    humanize: float = 0.35


@app.post("/api/arrange-chords")
def arrange_chords(req: ArrangeRequest) -> dict[str, Any]:
    notes = generate_texture_notes(
        chord_track=req.chordTrack,
        texture=req.texture,
        beats_per_bar=req.beatsPerBar,
        humanize=req.humanize,
    )
    return {"ok": True, "notes": notes, "count": len(notes)}


class MidiExportRequest(BaseModel):
    title: str = "Harmony Studio Composition"
    bpm: float = 84.0
    beatsPerBar: int = 4
    tracks: list[dict[str, Any]]


@app.post("/api/export-midi")
def export_midi(req: MidiExportRequest) -> Response:
    mid = mido.MidiFile(type=1, ticks_per_beat=480)
    tpb = mid.ticks_per_beat

    # Meta tempo & time signature track
    meta_track = mido.MidiTrack()
    meta_track.append(mido.MetaMessage("track_name", name=req.title, time=0))
    meta_track.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(req.bpm), time=0))
    meta_track.append(
        mido.MetaMessage(
            "time_signature",
            numerator=req.beatsPerBar,
            denominator=8 if req.beatsPerBar == 6 else 4,
            time=0,
        )
    )
    mid.tracks.append(meta_track)

    for idx, tr in enumerate(req.tracks):
        if tr.get("muted"):
            continue
        channel = idx if idx < 9 else idx + 1  # skip GM drum channel 9
        if channel > 15:
            channel = 15
        mt = mido.MidiTrack()
        name = str(tr.get("name", f"Track {idx + 1}"))
        inst = str(tr.get("instrument", "acoustic_grand_piano"))
        program = INSTRUMENT_GM_PROGRAM.get(inst, 0)
        mt.append(mido.MetaMessage("track_name", name=name, time=0))
        mt.append(mido.Message("program_change", program=program, channel=channel, time=0))

        events: list[tuple[int, mido.Message]] = []
        for n in tr.get("notes", []):
            start_tick = max(0, int(round(float(n["startBeat"]) * tpb)))
            dur_tick = max(30, int(round(float(n["durationBeats"]) * tpb)))
            midi_note = max(0, min(127, int(n["midi"])))
            vel = max(1, min(127, int(round(float(n.get("velocity", 0.7)) * 115))))
            events.append((start_tick, mido.Message("note_on", note=midi_note, velocity=vel, channel=channel, time=0)))
            events.append((start_tick + dur_tick, mido.Message("note_off", note=midi_note, velocity=0, channel=channel, time=0)))

        events.sort(key=lambda x: (x[0], 0 if x[1].type == "note_off" else 1))
        last_tick = 0
        for tick, msg in events:
            msg.time = max(0, tick - last_tick)
            last_tick = tick
            mt.append(msg)
        mt.append(mido.MetaMessage("end_of_track", time=0))
        mid.tracks.append(mt)

    out = io.BytesIO()
    mid.save(file=out)
    return Response(
        content=out.getvalue(),
        media_type="audio/midi",
        headers={"Content-Disposition": 'attachment; filename="harmony-studio-project.mid"'},
    )


SCALES_PC: dict[str, list[int]] = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "minor": [0, 2, 3, 5, 7, 8, 10],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
    "pentatonic_major": [0, 2, 4, 7, 9],
    "pentatonic_minor": [0, 3, 5, 7, 10],
    "chromatic": list(range(12)),
}

TONIC_TO_PC: dict[str, int] = {
    "C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3,
    "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8,
    "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11,
}


def autotune_vocal_dsp(
    audio: np.ndarray,
    sr: int,
    tonic: str = "C",
    scale: str = "major",
    strength: float = 0.85,
    humanize: float = 0.25,
) -> tuple[np.ndarray, list[dict[str, Any]]]:
    """
    Real Auto-Tune pitch correction DSP using librosa.pyin + region-based overlap-add pitch shifting.
    - strength (0..1): 1.0 = full snap to scale, 0.5 = gentle 50% correction
    - humanize (0..1): smooths transitions to preserve natural vibrato; 0.0 = hard T-Pain snap
    """
    hop = 512
    frame_len = 2048
    root_pc = TONIC_TO_PC.get(tonic, 0)
    allowed = SCALES_PC.get(scale, SCALES_PC["major"])

    f0, voiced_flag, _ = librosa.pyin(
        audio, fmin=80.0, fmax=950.0, sr=sr, frame_length=frame_len, hop_length=hop
    )
    times = librosa.times_like(f0, sr=sr, hop_length=hop)

    n_frames = len(f0)
    shifts = np.zeros(n_frames, dtype=np.float32)
    contour: list[dict[str, Any]] = []

    for i in range(n_frames):
        freq = f0[i]
        if voiced_flag[i] and np.isfinite(freq) and freq > 0:
            mf = 69.0 + 12.0 * math.log2(float(freq) / 440.0)
            rounded = int(round(mf))
            best = rounded
            best_dist = 999.0
            for cand in range(rounded - 3, rounded + 4):
                if (cand - root_pc) % 12 in allowed:
                    d = abs(cand - mf)
                    if d < best_dist:
                        best_dist = d
                        best = cand
            raw_shift = float(best - mf) * float(np.clip(strength, 0.0, 1.0))
            # Clamp extreme octave jumps
            shifts[i] = float(np.clip(raw_shift, -5.0, 5.0))
            tuned_freq = float(freq) * (2.0 ** (float(shifts[i]) / 12.0))
            contour.append(
                {
                    "t": round(float(times[i]), 3),
                    "orig": round(float(freq), 1),
                    "tuned": round(float(tuned_freq), 1),
                    "shift": round(float(shifts[i]), 2),
                }
            )
        else:
            contour.append({"t": round(float(times[i]), 3), "orig": None, "tuned": None, "shift": 0.0})

    # Smooth shift curve according to humanize (moving average)
    win = max(1, int(round(1 + humanize * 8)))
    if win > 1 and n_frames >= win:
        kernel = np.ones(win, dtype=np.float32) / win
        shifts = np.convolve(shifts, kernel, mode="same")

    # Apply overlap-add pitch shift across ~0.18s musical blocks (fast & click-free)
    block_sec = 0.22
    block_len = max(2048, int(sr * block_sec))
    hop_samples = block_len // 2
    out = np.zeros(len(audio) + block_len, dtype=np.float32)
    norm = np.zeros(len(audio) + block_len, dtype=np.float32)
    window = np.hanning(block_len).astype(np.float32)

    for start in range(0, len(audio), hop_samples):
        seg = audio[start : start + block_len]
        if len(seg) < block_len:
            seg = np.pad(seg, (0, block_len - len(seg)))
        frame_idx = min(n_frames - 1, int((start + block_len // 2) / hop))
        st = float(shifts[frame_idx])
        if abs(st) > 0.08:
            try:
                shifted = librosa.effects.pitch_shift(seg, sr=sr, n_steps=st, n_fft=1024)
            except Exception:
                shifted = seg
        else:
            shifted = seg
        out[start : start + block_len] += shifted * window
        norm[start : start + block_len] += window

    valid = norm > 1e-6
    out[valid] /= norm[valid]
    tuned_audio = out[: len(audio)]

    # Normalize gently to avoid clipping
    peak = float(np.max(np.abs(tuned_audio))) if len(tuned_audio) else 1.0
    if peak > 0.95:
        tuned_audio = tuned_audio * (0.95 / peak)

    step = max(1, len(contour) // 180)
    return tuned_audio, contour[::step]


@app.post("/api/autotune")
async def autotune_endpoint(
    file: UploadFile = File(...),
    tonic: str = Form("C"),
    scale: str = Form("major"),
    strength: float = Form(0.88),
    humanize: float = Form(0.22),
) -> dict[str, Any]:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio upload")
    try:
        audio, sr = sf.read(io.BytesIO(raw), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        if sr != 22050:
            audio = librosa.resample(audio, orig_sr=sr, target_sr=22050)
            sr = 22050
    except Exception:
        try:
            audio, sr = librosa.load(io.BytesIO(raw), sr=22050, mono=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Audio decode failed: {exc}") from exc

    # Cap to 25 seconds for fast interactive processing
    audio = audio[: sr * 25]
    tuned, contour = autotune_vocal_dsp(
        audio, sr, tonic=tonic, scale=scale, strength=strength, humanize=humanize
    )
    buf = io.BytesIO()
    sf.write(buf, tuned, sr, format="WAV", subtype="PCM_16")
    wav_b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    return {
        "ok": True,
        "sample_rate": sr,
        "duration_sec": round(len(tuned) / float(sr), 2),
        "tonic": tonic,
        "scale": scale,
        "strength": strength,
        "humanize": humanize,
        "contour": contour,
        "audio_base64_wav": wav_b64,
    }


def _encode_wav_b64(audio: np.ndarray, sr: int) -> str:
    peak = float(np.max(np.abs(audio))) if len(audio) else 1.0
    if peak > 0.96:
        audio = audio * (0.96 / peak)
    buf = io.BytesIO()
    sf.write(buf, audio.astype(np.float32), sr, format="WAV", subtype="PCM_16")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _compute_peaks(audio: np.ndarray, bins: int = 240) -> list[float]:
    if len(audio) == 0:
        return []
    mono = audio.mean(axis=1) if audio.ndim > 1 else audio
    step = max(1, len(mono) // bins)
    peaks = []
    for i in range(0, len(mono), step):
        seg = mono[i : i + step]
        peaks.append(round(float(np.max(np.abs(seg))), 3))
    return peaks[:bins]


@app.post("/api/sample/separate")
async def sample_separate(
    file: UploadFile = File(...),
    mode: str = Form("hpss"),
) -> dict[str, Any]:
    """
    Separate an uploaded audio clip into stems + auto-detect transient slice points:
    - mode="hpss": Harmonic (melody/chords/vocals) + Percussive (drums/hits) via librosa.effects.hpss
    - mode="midside": Center (lead vocal/center) + Side (stereo accompaniment) for stereo files
    """
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio upload")

    try:
        audio, sr = sf.read(io.BytesIO(raw), dtype="float32")
    except Exception:
        try:
            audio, sr = librosa.load(io.BytesIO(raw), sr=22050, mono=False)
            if audio.ndim == 2:
                audio = audio.T
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Audio decode failed: {exc}") from exc

    # Cap to 35 seconds for fast interactive chopping
    max_samples = int(sr * 35)
    if len(audio) > max_samples:
        audio = audio[:max_samples]

    mono = audio.mean(axis=1) if audio.ndim > 1 else audio
    if sr != 22050:
        mono_22k = librosa.resample(mono, orig_sr=sr, target_sr=22050)
        sr_out = 22050
    else:
        mono_22k = mono
        sr_out = sr

    duration = round(len(mono_22k) / float(sr_out), 3)

    # Detect up to 8 transient slice markers for MPC auto-chop
    onsets = librosa.onset.onset_detect(y=mono_22k, sr=sr_out, units="time", backtrack=True)
    slice_points = [0.0]
    for t in onsets:
        tf = round(float(t), 3)
        if tf - slice_points[-1] >= max(0.25, duration / 12.0):
            slice_points.append(tf)
        if len(slice_points) >= 8:
            break

    stems: dict[str, dict[str, Any]] = {
        "original": {
            "label": "原曲 Original",
            "peaks": _compute_peaks(mono_22k),
            "audio_base64_wav": _encode_wav_b64(mono_22k, sr_out),
        }
    }

    if mode == "midside" and audio.ndim == 2 and audio.shape[1] >= 2:
        left = audio[:, 0]
        right = audio[:, 1]
        if sr != sr_out:
            left = librosa.resample(left, orig_sr=sr, target_sr=sr_out)
            right = librosa.resample(right, orig_sr=sr, target_sr=sr_out)
        side = (left - right) * 0.5
        # Soft center extraction (Mid minus high-energy side bleed)
        mid = (left + right) * 0.5
        stems["stem_a"] = {
            "label": "🎤 中置人声/主奏 (Center)",
            "peaks": _compute_peaks(mid),
            "audio_base64_wav": _encode_wav_b64(mid, sr_out),
        }
        stems["stem_b"] = {
            "label": "🌌 侧边伴奏/空间 (Sides)",
            "peaks": _compute_peaks(side),
            "audio_base64_wav": _encode_wav_b64(side, sr_out),
        }
    else:
        harm, perc = librosa.effects.hpss(mono_22k, margin=(1.5, 2.5))
        stems["stem_a"] = {
            "label": "🎹 旋律与人声层 (Harmonic)",
            "peaks": _compute_peaks(harm),
            "audio_base64_wav": _encode_wav_b64(harm, sr_out),
        }
        stems["stem_b"] = {
            "label": "🥁 鼓点与节奏层 (Percussive)",
            "peaks": _compute_peaks(perc),
            "audio_base64_wav": _encode_wav_b64(perc, sr_out),
        }

    return {
        "ok": True,
        "mode": mode,
        "sample_rate": sr_out,
        "duration_sec": duration,
        "slices": slice_points,
        "stems": stems,
    }


@app.post("/api/sample/process")
async def sample_process(
    file: UploadFile = File(...),
    start_sec: float = Form(0.0),
    end_sec: float = Form(0.0),
    reverse: bool = Form(False),
    pitch_semitones: float = Form(0.0),
    time_stretch: float = Form(1.0),
) -> dict[str, Any]:
    """
    Slice and transform an audio sample (Jabbawockeez / Sample One XT style):
    - Trim [start_sec, end_sec]
    - Independent Pitch Shift (-12..+12 semitones without changing speed)
    - Independent Time Stretch (0.5x..2.0x without changing pitch)
    - Reverse playback
    - Soft 12ms anti-click fade in/out
    """
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio upload")
    try:
        audio, sr = sf.read(io.BytesIO(raw), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        if sr != 22050:
            audio = librosa.resample(audio, orig_sr=sr, target_sr=22050)
            sr = 22050
    except Exception:
        try:
            audio, sr = librosa.load(io.BytesIO(raw), sr=22050, mono=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Audio decode failed: {exc}") from exc

    n = len(audio)
    i0 = max(0, min(n - 1, int(round(start_sec * sr))))
    i1 = n if end_sec <= start_sec else max(i0 + 512, min(n, int(round(end_sec * sr))))
    seg = audio[i0:i1].copy()

    # Clamp parameters safely
    pitch_semitones = float(np.clip(pitch_semitones, -12.0, 12.0))
    time_stretch = float(np.clip(time_stretch, 0.5, 2.0))

    if abs(time_stretch - 1.0) > 0.02 and len(seg) >= 1024:
        seg = librosa.effects.time_stretch(seg, rate=time_stretch)

    if abs(pitch_semitones) > 0.05 and len(seg) >= 1024:
        seg = librosa.effects.pitch_shift(seg, sr=sr, n_steps=pitch_semitones, n_fft=1024)

    if reverse:
        seg = seg[::-1].copy()

    # Anti-click short fade in/out (12ms)
    fade = min(len(seg) // 6, int(sr * 0.012))
    if fade > 4:
        ramp = np.linspace(0.0, 1.0, fade, dtype=np.float32)
        seg[:fade] *= ramp
        seg[-fade:] *= ramp[::-1]

    return {
        "ok": True,
        "duration_sec": round(len(seg) / float(sr), 3),
        "reverse": reverse,
        "pitch_semitones": pitch_semitones,
        "time_stretch": time_stretch,
        "peaks": _compute_peaks(seg, bins=160),
        "audio_base64_wav": _encode_wav_b64(seg, sr),
    }


# ---- Universal AI Conductor, Music Theory Audit & Live SSE Bridge ----

_LIVE_STATE: dict[str, Any] = {}
_SSE_QUEUES: list[asyncio.Queue] = []


async def _broadcast_sse(event_name: str, payload: dict[str, Any]) -> None:
    msg = f"event: {event_name}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"
    dead = []
    for q in _SSE_QUEUES:
        try:
            q.put_nowait(msg)
        except Exception:
            dead.append(q)
    for q in dead:
        if q in _SSE_QUEUES:
            _SSE_QUEUES.remove(q)


class TheoryAuditRequest(BaseModel):
    chordTrack: list[dict[str, Any]]
    tracks: list[dict[str, Any]]
    keyLabel: str = "A minor"


@app.post("/api/theory/audit")
def theory_audit(req: TheoryAuditRequest) -> dict[str, Any]:
    return {"ok": True, "theory": analyze_project_theory(req.chordTrack, req.tracks, req.keyLabel)}


@app.get("/api/ai/status")
def ai_status() -> dict[str, Any]:
    return {"ok": True, **get_ai_status()}


class AiConfigRequest(BaseModel):
    provider: str = "auto"
    api_key: str = ""
    base_url: str = ""
    model: str = ""


@app.post("/api/ai/config")
def ai_config(req: AiConfigRequest) -> dict[str, Any]:
    AI_CONFIG["provider"] = req.provider
    if req.api_key:
        AI_CONFIG["api_key"] = req.api_key.strip()
    AI_CONFIG["base_url"] = req.base_url.strip()
    AI_CONFIG["model"] = req.model.strip()
    return {"ok": True, **get_ai_status()}


class AiComposeRequest(BaseModel):
    prompt: str
    project: dict[str, Any]


@app.post("/api/ai/compose")
async def ai_compose(req: AiComposeRequest) -> dict[str, Any]:
    global _LIVE_STATE
    _LIVE_STATE = req.project
    try:
        llm_res = call_llm_conductor(req.prompt, req.project)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM 调用失败: {exc}") from exc

    if not llm_res.get("ok"):
        return llm_res

    ops = llm_res.get("ops") or []
    updated_proj, fx_updates, theory = execute_daw_ops(req.project, ops)
    _LIVE_STATE = updated_proj

    payload = {
        "ok": True,
        "engine": llm_res.get("engine"),
        "explanation": llm_res.get("explanation", "已完成编曲更新"),
        "ops": ops,
        "project": updated_proj,
        "fx_updates": fx_updates,
        "theory": theory,
    }
    await _broadcast_sse("daw_update", payload)
    return payload


class LiveOpsRequest(BaseModel):
    explanation: str = "实时推送编曲指令"
    ops: list[dict[str, Any]]
    project: dict[str, Any] | None = None


@app.post("/api/live/state")
def sync_live_state(state: dict[str, Any]) -> dict[str, Any]:
    global _LIVE_STATE
    _LIVE_STATE = state
    return {"ok": True}


@app.get("/api/live/state")
def get_live_state() -> dict[str, Any]:
    return {"ok": True, "project": _LIVE_STATE}


@app.post("/api/live/push-ops")
async def push_live_ops(req: LiveOpsRequest) -> dict[str, Any]:
    """
    Allows an external AI Conductor (such as Antigravity directly in chat!) to execute
    rigorous atomic DAW ops and push them live to the open browser tab via SSE!
    """
    global _LIVE_STATE
    base_proj = req.project if req.project else _LIVE_STATE
    if not base_proj:
        raise HTTPException(status_code=400, detail="No active DAW project state loaded in browser yet.")
    updated_proj, fx_updates, theory = execute_daw_ops(base_proj, req.ops)
    _LIVE_STATE = updated_proj
    payload = {
        "ok": True,
        "engine": "Antigravity Live Conductor",
        "explanation": req.explanation,
        "ops": req.ops,
        "project": updated_proj,
        "fx_updates": fx_updates,
        "theory": theory,
    }
    await _broadcast_sse("daw_update", payload)
    return payload


@app.get("/api/live/events")
async def live_events() -> StreamingResponse:
    q: asyncio.Queue = asyncio.Queue()
    _SSE_QUEUES.append(q)

    async def gen():
        try:
            yield 'event: connected\ndata: {"ok":true}\n\n'
            while True:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=20.0)
                    yield msg
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            if q in _SSE_QUEUES:
                _SSE_QUEUES.remove(q)

    return StreamingResponse(gen(), media_type="text/event-stream")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


if __name__ == "__main__":
    import uvicorn

    print("Starting Harmony Studio (Studio One-Inspired DAW) at http://127.0.0.1:8765")
    uvicorn.run(app, host="127.0.0.1", port=8765)
