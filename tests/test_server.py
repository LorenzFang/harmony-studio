"""Automated test suite for Harmony Studio backend (music21, librosa, Auto-Tune, mido)."""

import io
import unittest

import numpy as np
import soundfile as sf
from fastapi.testclient import TestClient

import server


class TestHarmonyStudioBackend(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(server.app)

    def test_health(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertIn("librosa", data)
        self.assertIn("music21", data)

    def test_flat_and_sharp_chord_parsing(self) -> None:
        bb = server.parse_chord_pitches("Bbmaj7")
        self.assertEqual(bb[0] % 12, 10)  # Bb = 10
        fsharp = server.parse_chord_pitches("F#m7")
        self.assertEqual(fsharp[0] % 12, 6)  # F# = 6

    def test_arrange_chords_textures(self) -> None:
        chord_track = [
            {"bar": 0, "lengthBars": 1, "symbol": "Am"},
            {"bar": 1, "lengthBars": 1, "symbol": "Dm7"},
            {"bar": 2, "lengthBars": 1, "symbol": "G7"},
            {"bar": 3, "lengthBars": 1, "symbol": "Cmaj7"},
        ]
        for tex in ("chopin_nocturne", "alberti_bass", "guitar_fingerstyle", "pentatonic_flow"):
            resp = self.client.post(
                "/api/arrange-chords",
                json={"chordTrack": chord_track, "texture": tex, "beatsPerBar": 4, "humanize": 0.25},
            )
            self.assertEqual(resp.status_code, 200)
            payload = resp.json()
            self.assertTrue(payload["ok"])
            self.assertGreater(payload["count"], 8)

    def test_autotune_dsp_endpoint(self) -> None:
        sr = 22050
        t = np.linspace(0, 1.0, sr, endpoint=False)
        # Slightly sharp A4 (452 Hz instead of 440 Hz)
        wave = (0.45 * np.sin(2 * np.pi * 452.0 * t)).astype(np.float32)
        buf = io.BytesIO()
        sf.write(buf, wave, sr, format="WAV", subtype="PCM_16")
        buf.seek(0)

        resp = self.client.post(
            "/api/autotune",
            files={"file": ("test.wav", buf.read(), "audio/wav")},
            data={"tonic": "C", "scale": "major", "strength": "0.95", "humanize": "0.1"},
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertTrue(len(data["audio_base64_wav"]) > 100)
        self.assertTrue(len(data["contour"]) > 5)

    def test_multitrack_midi_export(self) -> None:
        resp = self.client.post(
            "/api/export-midi",
            json={
                "title": "CI Test Song",
                "bpm": 80,
                "beatsPerBar": 3,
                "tracks": [
                    {
                        "name": "Grand Piano",
                        "instrument": "acoustic_grand_piano",
                        "notes": [
                            {"startBeat": 0, "durationBeats": 2, "midi": 60, "velocity": 0.8},
                            {"startBeat": 2, "durationBeats": 1, "midi": 64, "velocity": 0.75},
                        ],
                    }
                ],
            },
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.content.startswith(b"MThd"))


if __name__ == "__main__":
    unittest.main()
