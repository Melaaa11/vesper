# Licensing scope and notices

Copyright (C) 2026 Vesper contributors. The project was created by Melaaa11.

## 1. What the GPL covers

Unless a file or directory states otherwise, the original Vesper source code in `app/` (excluding `app/Vendor/`), the scripts in `tools/`, the installer sources in `installer/`, the documentation and the test sources are licensed under the **GNU General Public License, version 3 or (at your option) any later version** (`GPL-3.0-or-later`). The full license text is in `LICENSE`.

This is a free-software license, not a warranty. In particular, there is **no warranty of merchantability or fitness for a particular purpose**. See `LICENSE` for the full disclaimer.

## 2. Third-party components included in this repository

`app/Vendor/` contains unmodified third-party libraries used by the application. They are **not** relicensed by this project: each remains under its own license. Attribution and full license texts are included in:

- `app/Vendor/lucide/LICENSE` — Lucide icons (ISC; portions contain Feather/MIT notices);
- `app/Vendor/manrope/LICENSE` — Manrope font (SIL Open Font License 1.1);
- `app/Vendor/three/LICENSE` — Three.js (MIT);
- `app/Vendor/extras/NOTICES.txt` — bundled extras, including @pixiv/three-vrm, pdf.js, docx, PptxGenJS, write-excel-file/SheetJS-related code, chess.js, qrcode, fflate, xmldom and their transitive dependencies.

A summary is in `THIRD_PARTY_NOTICES.md`. These licenses are compatible with GPLv3. The third-party notices must be kept in redistributions.

## 3. Materials NOT included and NOT relicensed

The following are deliberately absent from this repository and are **not** licensed under GPL by this project:

- character name, likeness, artwork, renders, animations and their editable source files (`Krul.blend`, images, video);
- generated 3D models and textures (for example `Crimson.glb`, `Citywear.glb`, `Krul.ico` or the application icon derived from them);
- synthetic voice samples and voice cloning data (`Voices/`, speaker embeddings, voice-design outputs);
- neural-network weights and model files (for example `*.gguf`, YAMNet `.onnx`, speech and TTS models);
- compiled executables/libraries and other vendor runtime payloads (`Vesper.exe`, `*.dll`, `Bridge/`, `Orbit/bin/`, `Orbit/obj/`, `Voice/bin/`, `Voice/obj/`, model caches);
- any third-party assets distributed with a release build.

If you add such materials to a fork or release, you are responsible for having the right to redistribute them. The names **Vesper**, **Крул / Krul**, and any third-party names or marks are not licensed for trademark use. This is an unofficial fan/personal project and is not affiliated with or endorsed by the rights holders of any referenced character.

## 4. Optional external dependencies (not distributed here)

The full application can use separate software and model downloads, each under its own terms. Among them: **Ollama** (MIT), the **Ollama model `qwen3.5:4b`** (its embedded license text is Apache 2.0 at the time of the 4.0 release), **Qwen3-TTS-GGUF** (Apache-2.0 per its Hugging Face model card), **ggml / qwentts.cpp** (bundled MIT notices in the release), **YAMNet** (Apache-2.0 per the release's notice), Vosk, sherpa-onnx/Piper, NAudio and Electron (45.7.0). Their versions, license files and availability should be checked when building a distribution; they are not part of the GPL-licensed source tree.

## 5. No legal advice

This notice describes how the repository is organized and licensed; it is not legal advice. If a planned publication or commercial distribution involves third-party characters, voices, datasets or model weights, review the applicable rights first.
