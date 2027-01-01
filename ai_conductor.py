"""
Harmony Studio — Universal AI Conductor (Zero Hardcoded Genre Enumeration!)
Exposes the ENTIRE DAW as an atomic, composable JSON Tool/Op Protocol so ANY LLM
(Gemini Helium / Gemini 2.5 Flash / OpenAI-compatible DeepSeek/Qwen / Local Ollama /
or Antigravity Live Bridge) can freely compose, orchestrate, modulate, shape dynamics,
and configure FX from arbitrary natural language — strictly audited by music21!
"""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from typing import Any

import music21

from theory_engine import (
    analyze_project_theory,
    clamp_to_instrument_range,
    compose_parametric_track,
    midi_to_name,
)

CONDUCTOR_SYSTEM_PROMPT = """你是 Harmony Studio 的专业 AI 编曲大师与作曲家（仿 Studio One 工作站）。
你的职责是把用户的任意自然语言音乐构想（情感、画面、古典/爵士/电影/民族/流行编排、段落起伏、织体、声部对位、转调、效果器、混音）翻译成严谨、可直接执行的原子化 DAW 操作列表（JSON）。

你必须严格遵守以下乐理与格式规范：
1. 只能输出一个合法 JSON 对象，禁止 Markdown 代码块外多余文字，格式如下：
{
  "explanation": "用 1-2 句简洁专业但易懂的中文解释你做了什么编曲与乐理处理",
  "ops": [ ... ]
}

2. 可用原子操作（ops 数组可自由组合任意多条，不做死板模板套用）：
- {"op": "set_tempo", "bpm": 45..180}
- {"op": "set_time_signature", "beatsPerBar": 3|4|6}
- {"op": "set_bars", "totalBars": 4..32}
- {"op": "set_key", "tonic": "C|D|Eb|F|G|A|...", "mode": "major|minor"}
- {"op": "transpose_all", "semitones": -12..12}
- {"op": "set_chord_track", "chords": [{"bar": 0, "lengthBars": 1, "symbol": "Am9"}, ...]}
- {"op": "add_track", "id": "t_custom_1", "name": "大提琴对位", "instrument": "cello", "volume": 0.75, "pan": -0.2, "followChords": true}
- {"op": "update_track", "trackId": "...", "name": "...", "instrument": "...", "volume": 0.8, "pan": 0.1, "muted": false, "solo": false}
- {"op": "remove_track", "trackId": "..."}
- {"op": "compose_track", "trackId": "...", "pattern": "sustained|waltz|alberti|arpeggio_up|arpeggio_down|arpeggio_wave|walking_bass|ostinato|staccato_pulse|fingerstyle|counterpoint|pedal_point|block_warm", "voicing_style": "close|open|drop2|quartal|shell", "register_octave": 2..6, "subdivision": 1..4, "dynamics": "pp|p|mp|mf|f|ff", "dynamics_arc": "flat|crescendo|decrescendo|swell", "articulation": "legato|normal|staccato", "start_bar": null, "end_bar": null, "replace": true}
- {"op": "write_notes", "trackId": "...", "replace": true|false, "notes": [{"startBeat": 0.0, "durationBeats": 1.5, "midi": 72, "velocity": 0.78}, ...]}
- {"op": "set_fx", "plugin": "pro_eq|compressor|open_air|analog_delay|chorus|phaser|tape_drive|lofi_tone|tremolo|limiter", "enabled": true|false, "params": {...}}

3. 常用真实采样乐器 instrument ID（支持全部 128 GM SoundFont）：
acoustic_grand_piano, bright_acoustic_piano, electric_piano_1, harpsichord, celesta, church_organ,
string_ensemble_1, cello, violin, viola, pizzicato_strings, contrabass, acoustic_bass,
acoustic_guitar_nylon, acoustic_guitar_steel, electric_guitar_jazz, orchestral_harp, koto, shakuhachi,
flute, oboe, clarinet, bassoon, french_horn, trumpet, trombone, alto_sax, tenor_sax, choir_aahs, vibraphone, marimba, timpani.

4. 乐理严谨性要求：
- 保证和弦进行有清晰的功能性（主-下属-属-主，或合理的离调/爵士 II-V-I/模态色彩）；
- 为不同乐器分配合理音域（大提琴/贝斯 register_octave=2-3，钢琴/吉他=3-4，小提琴/长笛/主旋律=4-5），避免声部打架；
- 尽量利用 dynamics_arc（crescendo/decrescendo/swell）与分段 start_bar/end_bar 做出真实的音乐呼吸与起伏！
"""

# Runtime LLM config (in-memory only; never persisted into Git)
AI_CONFIG: dict[str, Any] = {
    "provider": "auto",  # auto | gemini | openai | ollama
    "api_key": "",
    "base_url": "",
    "model": "",
}


def get_ai_status() -> dict[str, Any]:
    provider = AI_CONFIG["provider"]
    key = AI_CONFIG["api_key"] or os.getenv("GEMINI_API_KEY") or os.getenv("OPENAI_API_KEY") or ""
    ollama_models = _list_ollama_models()

    active_mode = "antigravity-bridge"
    active_model = "Live Bridge (可用 Antigravity 直控)"

    if provider == "gemini" or (provider == "auto" and (AI_CONFIG["api_key"] and not AI_CONFIG["base_url"] or os.getenv("GEMINI_API_KEY"))):
        if AI_CONFIG["api_key"] or os.getenv("GEMINI_API_KEY"):
            active_mode = "gemini"
            active_model = AI_CONFIG["model"] or os.getenv("GEMINI_MODEL") or "gemini-2.5-flash"
    elif provider == "openai" or (provider == "auto" and (os.getenv("OPENAI_API_KEY") or (AI_CONFIG["api_key"] and AI_CONFIG["base_url"]))):
        active_mode = "openai"
        active_model = AI_CONFIG["model"] or os.getenv("OPENAI_MODEL") or "gpt-4o-mini"
    elif ollama_models:
        active_mode = "ollama"
        active_model = AI_CONFIG["model"] or ollama_models[0]

    return {
        "active_mode": active_mode,
        "active_model": active_model,
        "has_api_key": bool(key),
        "ollama_models": ollama_models,
        "provider": provider,
    }


def _list_ollama_models() -> list[str]:
    try:
        req = urllib.request.Request("http://127.0.0.1:11434/api/tags", method="GET")
        with urllib.request.urlopen(req, timeout=0.6) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return [m.get("name", "") for m in data.get("models", []) if m.get("name")]
    except Exception:
        return []


def _extract_json_block(text: str) -> dict[str, Any]:
    s = text.strip()
    m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", s, re.DOTALL)
    if m:
        s = m.group(1)
    else:
        i0 = s.find("{")
        i1 = s.rfind("}")
        if i0 != -1 and i1 > i0:
            s = s[i0 : i1 + 1]
    return json.loads(s)


def call_llm_conductor(prompt: str, project_snapshot: dict[str, Any]) -> dict[str, Any]:
    """
    Ask the configured LLM (Gemini / OpenAI-compatible / Local Ollama) to compose
    freeform atomic DAW ops from natural language.
    """
    status = get_ai_status()
    mode = status["active_mode"]
    model = status["active_model"]

    # Compact state summary for token efficiency
    compact_state = {
        "bpm": project_snapshot.get("bpm"),
        "beatsPerBar": project_snapshot.get("beatsPerBar"),
        "totalBars": project_snapshot.get("totalBars"),
        "key": project_snapshot.get("keyLabel"),
        "chordTrack": project_snapshot.get("chordTrack", []),
        "tracks": [
            {
                "id": t.get("id"),
                "name": t.get("name"),
                "instrument": t.get("instrument"),
                "texture": t.get("texture"),
                "muted": t.get("muted"),
                "volume": t.get("volume"),
                "noteCount": len(t.get("notes", [])),
            }
            for t in project_snapshot.get("tracks", [])
        ],
    }

    user_msg = (
        f"当前工程状态：\n{json.dumps(compact_state, ensure_ascii=False)}\n\n"
        f"用户要求：{prompt}\n\n"
        "请输出严格 JSON（包含 explanation 和 ops 数组）。"
    )

    if mode == "gemini":
        api_key = AI_CONFIG["api_key"] or os.getenv("GEMINI_API_KEY", "")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        payload = {
            "systemInstruction": {"parts": [{"text": CONDUCTOR_SYSTEM_PROMPT}]},
            "contents": [{"role": "user", "parts": [{"text": user_msg}]}],
            "generationConfig": {"temperature": 0.45, "responseMimeType": "application/json"},
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        text = raw["candidates"][0]["content"]["parts"][0]["text"]
        parsed = _extract_json_block(text)
        return {"ok": True, "engine": f"Gemini ({model})", **parsed}

    if mode == "openai":
        api_key = AI_CONFIG["api_key"] or os.getenv("OPENAI_API_KEY", "")
        base = (AI_CONFIG["base_url"] or os.getenv("OPENAI_BASE_URL") or "https://api.openai.com/v1").rstrip("/")
        url = f"{base}/chat/completions"
        payload = {
            "model": model,
            "temperature": 0.45,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": CONDUCTOR_SYSTEM_PROMPT},
                {"role": "user", "content": user_msg},
            ],
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=35) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        text = raw["choices"][0]["message"]["content"]
        parsed = _extract_json_block(text)
        return {"ok": True, "engine": f"OpenAI-Compat ({model})", **parsed}

    if mode == "ollama":
        url = "http://127.0.0.1:11434/api/chat"
        payload = {
            "model": model,
            "stream": False,
            "format": "json",
            "messages": [
                {"role": "system", "content": CONDUCTOR_SYSTEM_PROMPT},
                {"role": "user", "content": user_msg},
            ],
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        text = raw["message"]["content"]
        parsed = _extract_json_block(text)
        return {"ok": True, "engine": f"Local Ollama ({model})", **parsed}

    return {
        "ok": False,
        "needs_ai_brain": True,
        "engine": "none",
        "explanation": (
            "当前尚未配置外部 LLM API Key，也未检测到正在运行的本地 Ollama 模型。"
            "点击右上角「🔑 AI 大脑设置」填入任意 Gemini / DeepSeek / Qwen / OpenAI Key（或启动本地 Ollama），"
            "或者直接把你的自然语言需求发给 Antigravity 聊天窗口，我会通过 Live Bridge 实时推到你的 Studio One 面板里！"
        ),
        "ops": [],
    }


def execute_daw_ops(project: dict[str, Any], ops: list[dict[str, Any]]) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any]]:
    """
    Execute an arbitrary sequence of atomic DAW operations on `project` cleanly,
    applying music21 parametric composition & real instrument range clamping,
    then run the full music21 Theory Auditor!
    Returns (updated_project, fx_updates, theory_audit).
    """
    proj = json.loads(json.dumps(project))
    fx_updates: list[dict[str, Any]] = []
    colors = ["#f59e0b", "#38bdf8", "#a78bfa", "#34d399", "#fb7185", "#fb923c", "#2dd4bf"]

    def find_track(tid: str | None) -> dict[str, Any] | None:
        if not proj.get("tracks"):
            return None
        if tid:
            for t in proj["tracks"]:
                if t.get("id") == tid or t.get("name") == tid:
                    return t
        return proj["tracks"][0]

    for op_item in ops:
        op = op_item.get("op")
        if op == "set_tempo":
            proj["bpm"] = max(45, min(180, float(op_item.get("bpm", 80))))

        elif op == "set_time_signature":
            bpb = int(op_item.get("beatsPerBar", 4))
            proj["beatsPerBar"] = bpb if bpb in (3, 4, 6) else 4

        elif op == "set_bars":
            nb = max(4, min(32, int(op_item.get("totalBars", 8))))
            proj["totalBars"] = nb
            cur = proj.get("chordTrack", [])
            if cur:
                expanded = []
                for i in range(nb):
                    src = cur[i % len(cur)]
                    expanded.append({"bar": i, "lengthBars": 1, "symbol": src["symbol"]})
                proj["chordTrack"] = expanded

        elif op == "set_key":
            tonic = str(op_item.get("tonic", "C"))
            mode = str(op_item.get("mode", "major"))
            proj["keyLabel"] = f"{tonic} {'大调' if mode == 'major' else '小调'} ({tonic} {mode})"

        elif op == "transpose_all":
            st = max(-12, min(12, int(op_item.get("semitones", 0))))
            if st != 0:
                for tr in proj.get("tracks", []):
                    inst = tr.get("instrument", "acoustic_grand_piano")
                    for n in tr.get("notes", []):
                        m_new = clamp_to_instrument_range(int(n["midi"]) + st, inst)
                        n["midi"] = m_new
                        n["name"] = midi_to_name(m_new)
                # Transpose chord track symbols via music21
                for blk in proj.get("chordTrack", []):
                    try:
                        cs = music21.harmony.ChordSymbol(blk["symbol"].replace("b", "-").replace("maj7", "M7"))
                        cs = cs.transpose(st)
                        blk["symbol"] = cs.figure.replace("-", "b").replace("M7", "maj7")
                    except Exception:
                        pass

        elif op == "set_chord_track":
            chords = op_item.get("chords") or []
            if chords:
                proj["chordTrack"] = [
                    {
                        "bar": int(c.get("bar", i)),
                        "lengthBars": max(1, int(c.get("lengthBars", 1))),
                        "symbol": str(c.get("symbol", "C")),
                    }
                    for i, c in enumerate(chords)
                ]
                max_bar = max(c["bar"] + c["lengthBars"] for c in proj["chordTrack"])
                proj["totalBars"] = max(4, min(32, max_bar))

        elif op == "add_track":
            tid = str(op_item.get("id") or f"t_{len(proj['tracks']) + 1}")
            # Avoid duplicate ID
            if not any(t.get("id") == tid for t in proj.get("tracks", [])):
                proj.setdefault("tracks", []).append(
                    {
                        "id": tid,
                        "name": str(op_item.get("name", "新声部")),
                        "instrument": str(op_item.get("instrument", "acoustic_grand_piano")),
                        "texture": str(op_item.get("texture", "classical_arpeggio")),
                        "followChords": bool(op_item.get("followChords", True)),
                        "color": colors[len(proj["tracks"]) % len(colors)],
                        "volume": float(op_item.get("volume", 0.78)),
                        "pan": float(op_item.get("pan", 0.0)),
                        "muted": bool(op_item.get("muted", False)),
                        "solo": bool(op_item.get("solo", False)),
                        "notes": [],
                    }
                )

        elif op == "update_track":
            tr = find_track(op_item.get("trackId"))
            if tr:
                for k in ("name", "instrument", "texture", "followChords", "volume", "pan", "muted", "solo"):
                    if k in op_item:
                        tr[k] = op_item[k]

        elif op == "remove_track":
            tid = op_item.get("trackId")
            if tid and len(proj.get("tracks", [])) > 1:
                proj["tracks"] = [t for t in proj["tracks"] if t.get("id") != tid]

        elif op == "compose_track":
            tr = find_track(op_item.get("trackId"))
            if tr:
                generated = compose_parametric_track(
                    chord_track=proj.get("chordTrack", []),
                    instrument=tr.get("instrument", "acoustic_grand_piano"),
                    beats_per_bar=int(proj.get("beatsPerBar", 4)),
                    pattern=str(op_item.get("pattern", "arpeggio_wave")),
                    voicing_style=str(op_item.get("voicing_style", "close")),
                    register_octave=int(op_item.get("register_octave", 4)),
                    subdivision=int(op_item.get("subdivision", 2)),
                    dynamics=str(op_item.get("dynamics", "mf")),
                    dynamics_arc=str(op_item.get("dynamics_arc", "flat")),
                    articulation=str(op_item.get("articulation", "normal")),
                    humanize=float(proj.get("humanize", 0.35)),
                    start_bar=op_item.get("start_bar"),
                    end_bar=op_item.get("end_bar"),
                )
                if op_item.get("replace", True) and op_item.get("start_bar") is None:
                    tr["notes"] = generated
                else:
                    # Merge into bar slice without wiping other bars!
                    b0 = (op_item.get("start_bar") or 0) * int(proj.get("beatsPerBar", 4))
                    b1 = (op_item.get("end_bar") or proj.get("totalBars", 8)) * int(proj.get("beatsPerBar", 4))
                    kept = [n for n in tr.get("notes", []) if not (b0 <= n["startBeat"] < b1)]
                    tr["notes"] = sorted(kept + generated, key=lambda n: (n["startBeat"], n["midi"]))

        elif op == "write_notes":
            tr = find_track(op_item.get("trackId"))
            if tr:
                inst = tr.get("instrument", "acoustic_grand_piano")
                clean_notes = []
                for n in op_item.get("notes", []):
                    m_safe = clamp_to_instrument_range(int(n["midi"]), inst)
                    clean_notes.append(
                        {
                            "startBeat": round(max(0.0, float(n["startBeat"])), 3),
                            "durationBeats": round(max(0.15, float(n.get("durationBeats", 1.0))), 3),
                            "midi": m_safe,
                            "name": midi_to_name(m_safe),
                            "velocity": round(max(0.15, min(0.98, float(n.get("velocity", 0.75)))), 3),
                        }
                    )
                if op_item.get("replace", True):
                    tr["notes"] = clean_notes
                else:
                    tr["notes"] = sorted(tr.get("notes", []) + clean_notes, key=lambda n: (n["startBeat"], n["midi"]))

        elif op == "set_fx":
            fx_updates.append(
                {
                    "plugin": op_item.get("plugin"),
                    "enabled": op_item.get("enabled"),
                    "params": op_item.get("params", {}),
                }
            )

    theory = analyze_project_theory(
        chord_track=proj.get("chordTrack", []),
        tracks=proj.get("tracks", []),
        key_hint=str(proj.get("keyLabel", "A minor")),
    )
    return proj, fx_updates, theory
