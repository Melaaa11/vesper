# Vesper 4.0 — Krul

**Local-first Windows desktop AI companion: an animated 3D character, Russian speech, a chat powered by local Ollama, and guarded file editing.**

This repository is the **source code**, not a ready-to-run distribution. The character artwork, 3D models, synthetic voice samples, model weights, compiled native bridges and other large runtime resources are not included.

## Highlights

- Interactive 3D desktop companion with 53 animations, 50 gestures, facial animation and cloth/hair motion.
- Local chat and image description through Ollama with `qwen3.5:4b`.
- Russian text-to-speech locally, fallback voice and speech-to-text.
- Music-aware dance system driven by local system-audio analysis.
- File editing for text, code, Office documents and PDF with scope checks, hashes, previews and undo.
- Native C# bridges for Windows audio and window management.

## Repository map

- `app/` — Electron application source (main process, 25 `Core` modules, renderer, C# bridges, tests, vendored libraries).
- `tools/atelier/` — Blender 4.5 asset/animation/voice pipeline scripts retained as working material; they expect the original `work/`/`outputs/` layout.
- `tools/library/` — helper bundler configuration for local browser libraries.
- `installer/` — Inno Setup and PowerShell sources. Their runtime `stage/` payload is not included.
- `docs/verification.txt` — verification log from the complete local bundle.

## Running from source

The checkout is intentionally not self-contained. To run the app you need Windows x64, Node.js 26, Electron 45.7.0, compatible 3D/voice libraries in `app/Assets/`, the native bridge/model directories (`app/Models/`, `app/VoiceDesign/`, `app/Bridge/`, `app/Orbit/VesperMotion.exe`) and local Ollama with `qwen3.5:4b`. Then:

```powershell
cd app
npm install
npm start
```

In the complete local bundle 45 of 45 Node tests passed; some tests need `app/Assets/Crimson.glb`, absent here.

## License

Original source code, documentation and scripts are licensed under **GPL-3.0-or-later** — see [LICENSE](LICENSE). Bundled third-party libraries in `app/Vendor/` remain under their own licenses — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Character artwork/name and generated or third-party assets, models and voices are **not** covered by that license and are not included — see [NOTICE.md](NOTICE.md).

Vesper is a personal experimental project, not a commercial product or independently audited software. It is not affiliated with the rights holders of any referenced character.
