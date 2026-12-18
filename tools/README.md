# Asset pipeline tools

These are working scripts from the local Vesper 4.0 workspace, kept for transparency and reuse.

- `atelier/` contains Blender 4.5 Python scripts and Electron/JS harnesses for character modelling, clothing, animation, rendering, voice tests and playback review.
- `library/` contains the small esbuild wrapper used to build locally served browser libraries.

They expect the original `work/`/`outputs/` directory layout and external tools/assets (Blender, 3D scene, voice models, browser profiles). Paths and sample inputs are not adjusted for a clean clone. Treat them as reference material rather than a turnkey build system.

No generated scenes, renders, voice files, models or third-party binaries are included. Make sure the outputs you create do not reproduce third-party characters or voices without permission.
