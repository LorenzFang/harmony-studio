# Harmony Studio · Studio One 风格真实乐器编曲工作站

一款基于 **Web Audio 真实乐器采样（MusyngKite 128 GM SoundFont）+ `librosa` + `music21` + `mido`** 的开源浏览器多轨编曲工作站，专注真实原声、古典、弦乐、民乐、吉他、爵士与人声创作。

## 核心功能

- **Studio One 风格多轨工作区**
  - 全局 **Arranger 段落轨** + **Chord Track 和弦轨（Follow Chords 全局跟随重配声部）**
  - 支持自由拍号（`3/4 华尔兹`、`4/4`、`6/8 抒情`）、自由小节数与拟人呼吸感（Humanize）
  - 底部六合一停靠区：钢琴卷帘编辑器、10 款效果器机架、Auto-Tune 人声修音、和弦织体助手、128 乐器浏览器、混音台 Console
- **10 款实时 Web Audio 效果器机架（FX Rack）**
  - `Pro EQ`（3 段参数均衡）、`Compressor`（压缩器）、`Open AIR Reverb`（4 种卷积混响空间）、`Analog Delay`、`Chorus Ensemble`、`Phaser`、`Redlight Drive`（磁带/电子管饱和）、`Vinyl Lo-Fi`、`Auto-Tremolo`、`Master Limiter`
- **Auto-Tune Pro 人声自动修音（`librosa` DSP）**
  - 支持录音或上传干声，按指定调性/音阶、修音力度与自然保留度（支持「自然精修」与「硬核电音 T-Pain」模式）实时修音并绘制原声/修音音高对比曲线，可直通效果器机架回放或下载 WAV
- **哼唱作曲（Hum-to-Score）**
  - `librosa.pyin` 连续提取人声旋律与强弱 → `music21` 自动判调并推导 4 套和声进行（古典 / 浪漫 / 电影 / 爵士）→ 自动生成平滑声部连接（Voice Leading）伴奏
- **128 种真实采样乐器 + 导出多轨 MIDI**
  - 内置 `smplr` + MusyngKite 完整 128 种真实录音采样，一键导出标准 SMF Type 1 多轨 `.mid`（可直接导入 Studio One / Cubase / Logic / MuseScore）

## 快速启动

```bash
pip install -r requirements.txt
python server.py
```

打开浏览器访问：`http://127.0.0.1:8765`

## 运行自动化测试

```bash
python -m unittest discover -s tests -v
```
