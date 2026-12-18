# Installer sources

These files are the source of the Vesper 4.0 Windows installer (Inno Setup 6.7.4):

- `Vesper.iss` — Russian-language per-user installer. It installs the embedded release payload, creates shortcuts and an uninstaller, offers to download official Ollama when it is missing, and asks `Ensure-Model.ps1` to check/pull `qwen3.5:4b`.
- `Ensure-Model.ps1` — Windows PowerShell helper. It checks the local Ollama API, starts `ollama serve` if needed, pulls `qwen3.5:4b` when missing, and supports `-CheckOnly` and `-Remove`.

The compiled build and its runtime payload are **not** stored in Git. `Vesper.iss` expects:

- a `stage/` directory next to the script containing the application and runtime resources available to you under compatible licenses;
- `tools/InnoSetup/ISCC.exe` from Inno Setup 6.7.4 (or a matching installation), and the Inno Setup Russian language file.

Build command from this directory:

```powershell
.\tools\InnoSetup\ISCC.exe /Qp Vesper.iss
```

The release installer uses a pinned official Ollama 0.40.24 download and verifies its SHA-256 before running it. The neural model is fetched from the Ollama registry by `ollama pull qwen3.5:4b`; neither the Ollama installer nor the model is bundled in this repository or in the installer.

The app, assets and any software you put into `stage/` must be your own or covered by compatible licenses. The proprietary/fan-character assets used for the local 4.0 demo are excluded — see `../NOTICE.md`.
