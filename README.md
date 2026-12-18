# Nidavellir

Browser-based tools for creators. Voice Studio imports a recording, reduces low-frequency rumble and quiet background noise, and offers original, cleaned, and rendered previews plus WAV export.

Serve the repository root with `python3 -m http.server 8000` and open http://localhost:8000. For GitHub Pages, use the repository root on main. Use HTTPS or localhost for neural model verification.

## Voices

Three built-in pitch and EQ profiles work without network requests. Two optional RVC speakers (VCTK p231 and p226) use on-device neural inference in a dedicated worker. The browser downloads roughly 490 MB of models plus runtime files on first use. Browser HTTP caching and available memory vary. A short desktop test clip is recommended. Recordings are never uploaded by the application.

The neural pipeline imports [VoxMorph](https://github.com/HAYMOHSEN/VoxMorph) at commit e953fb0efbc4acd0a0f6c7115b58685596ad252d and [ONNX Runtime Web](https://github.com/microsoft/onnxruntime). Voice weights derive from [Nekochu/RVC-VCTK_Voice-sample](https://huggingface.co/Nekochu/RVC-VCTK_Voice-sample) (Apache-2.0) using the VCTK corpus (CC BY 4.0), as documented in the [upstream model manifest](https://github.com/HAYMOHSEN/VoxMorph/blob/e953fb0efbc4acd0a0f6c7115b58685596ad252d/models/manifest.json). The manifest also identifies the third-party ContentVec export. Models are downloaded separately and retain their respective terms.

[Presentation utilities](https://github.com/Raghuramprabhu/presentation_utils) currently live in their existing repository.
