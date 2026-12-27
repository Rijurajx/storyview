# Asset register

The four PNGs under references are supplied design mockups for internal guidance. The depicted people, names, memories and song titles are examples. No audio, model weights, production photography or font files are supplied.

For each shipping asset record path, creator, source, rights or licence, attribution, modifications, file size, offline availability and fallback. Include fonts, photographs, ambient loops, effects, illustrative voice recordings and downloadable models. Use original or properly licensed materials. Keep private and demo content separate.

## Local first slice · 25 December 2026

- apps/web/public/2012.jpg (571412 bytes) and 2026.jpg (600988 bytes). Generated for Storyview using OpenAI image generation from text, converted to JPEG quality 89. Fictional river scenes, no mockup pixels. Local after site load. Semantic scene description, time labels and warm background survive image failure. Review output rights and likenesses before distribution.
- apps/web/public/Lora_400Regular.ttf and Lora_400Regular_Italic.ttf (131 and 136 KiB). Unmodified Lora Project Authors via @expo-google-fonts/lora 0.4.2. Mobile bundles the same two files through Metro. SIL OFL 1.1 in apps/web/public/Lora-license.txt. System fallbacks. Include licence in mobile distribution notices before release.
- apps/mobile/assets holds river.wav (517 KiB) and drop.wav (12 KiB). Original Storyview procedural water noise and droplet by Codex, source scripts/water.py. No third-party samples. The website no longer ships them.
- apps/web/app/sound.ts writes all website music and sound as it plays: an original tune for Storyview (felt piano by day, flute at night), river, birds, crickets and touches. Synthesised with Web Audio. No samples, recordings or third-party melody.
- apps/web/public/app holds eight screens (about 800 KiB) captured from the Android release build on an emulator, with the fictional sample board only. Recapture them when those app screens change.
- Inline mark, envelope, threads and fireflies drawn in source for Storyview. Sample text in packages/demo is fictional. docs/evidence contains test captures only. No external music files.

## Reference 02 artwork · 25 December 2026
Generated from the supplied board and letter reference using OpenAI image generation. These are fictional illustrations with photographic styling. Review reference and derivative rights before release. The supplied PNG stays in docs. No controls are baked into app backgrounds.

Files in apps/web/public/river, with the image set copied to apps/mobile/assets/river for Metro. The web uses the postmarked postcard. Mobile private letters use the blank paper. JPEGs split and encoded with Sharp, PNGs extracted with alpha. Approximate sizes in KiB.

- day.jpg and night.jpg 148 each. Split the two river plates and aligned the shoreline. The night sky and water use separate scaling.
- boat.jpg 92, ferry.jpg 148, hands.jpg 112, bench.jpg 184. Four independent crops from a contact sheet.
- tape.png 92, paper.png 216, vinyl.png 196, envelope.png 200. Four objects cut from the transparent asset sheet. Decorative materials, paired with live text or accessible object names.
- postcard.jpg 392. Trimmed blank stationery with a fictional postmark. Browser canvas export includes the locally entered text.
- hand.ttf 252. Caveat Medium via @expo-google-fonts/caveat 0.4.2, unmodified, Copyright 2014 The Caveat Project Authors. SIL OFL 1.1 in Caveat-license.txt. Native imports the installed TTF. Include notices before release. Fallback system text if font loading fails.

Web items load from the same origin. Mobile display assets are bundled offline. These assets need no third-party playback. Native playback of user-selected media and optional online provider links is described in ARCHITECTURE.md.

### Firefly · 25 December 2026
Optional model, never bundled. [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) by Qwen, [GGUF quantization by bartowski](https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/tree/41ba88dbac95fed2528c92514c131d73eb5a174b), Apache 2.0 per repository metadata. See Firefly.tsx for exact file and expected LFS SHA-256. Downloaded from Hugging Face on request, used locally and removable. Manual writing remains available. Before release review distribution notices for the runtime and model and evaluate quality and memory on target devices.

### Additional local models · 26 December 2026
[SmolVLM 256M Instruct](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct) by Hugging Face, [ggml-org Q8_0 weights and projection](https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF/tree/b9e4379657e1450d04d02eec8e345667265b0a00) and [Whisper tiny multilingual](https://github.com/openai/whisper) by OpenAI, [ggerganov Q8_0](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1). Exact sizes and SHA-256 in LocalAI.tsx, now also the source of the Firefly pin. Downloads only. Check upstream licences, notices and commercial distribution requirements for models and native runtimes before release. No new music. QA speech uses a synthetic sentence and fictional local visuals.

### Icon, splash and new packages · 26 December 2026 · Claude

apps/mobile/assets/brand holds the icon, adaptive layers, monochrome icon, notification icon and both splash images. All are original geometry drawn by make.mjs in that folder. No third-party artwork. icons.tsx is also original line work. The Voices chapter reuses the river artwork already listed and contains written fiction only.

Added expo-notifications 58.1.12, expo-task-manager 58.0.17, expo-splash-screen 58.0.16 and expo-haptics 58.0.8, all MIT. expo-notifications brings Google's messaging library on Android. No Firebase project is configured and the app requests no push token.

### Firefly models · 27 December 2026 · Claude

Replaces both model entries above. Never bundled, downloaded on request, pinned by revision and SHA-256 in LocalAI.tsx.

| File | Source | Bytes | SHA-256 |
| --- | --- | --- | --- |
| Qwen3.5-2B-Q4_K_M.gguf | unsloth/Qwen3.5-2B-GGUF @ f6d5376b | 1280835840 | aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223 |
| mmproj-F16.gguf | same | 668227264 | 7035e9cb8d7c6a9681d07eef9a364783e86ea4cd73faab2eabb4f43a101830c7 |
| Qwen3.5-0.8B-Q4_0.gguf | ggml-org/Qwen3.5-0.8B-GGUF @ 1c0b5292 | 563036064 | 57d1997790d1744fba5b40a7317df71ea5e2acee28c47e78f0cce39c0703f8cf |
| mmproj-Qwen3.5-0.8B-Q8_0.gguf | same | 115923616 | 6c956be1be0cedf25f0c0452c0ec3d084608a5207ffca064f28ced88ace4d84d |
| ggml-small-q5_1.bin | ggerganov/whisper.cpp @ 5359861c | 190085487 | ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb |

Confirm each repository's licence and notices before release. Test speech, tones and tags were generated locally and are not in the repo. The YouTube screenshot shows Big Buck Bunny (Blender Foundation, CC BY 3.0) under an invented title. The scenes in the other screenshots are the project's own river artwork.

### River scenes, relit · 27 December 2026 · Claude

In apps/web/public/river, dusk.jpg and night.jpg (about 80 and 62 KB) are made from day.jpg. bench-day.jpg, bench-dusk.jpg and bench-night.jpg (about 365, 292 and 201 KB) are made from 2026.jpg. Source: scripts/light.py. The bridge lamps in the bench scene are drawn by the script. The rights notes of the two source pictures apply. This web night.jpg replaces the earlier one. The copy in apps/mobile is unchanged.

### Voice and Bengali models · 27 December 2026 · Claude

Never bundled, downloaded on request, pinned by revision and SHA-256 in LocalAI.tsx.

| File | Source | Bytes | Licence |
| --- | --- | --- | --- |
| ~~gemma-4-E2B-it-qat-UD-Q4_K_XL.gguf~~ (replaced 28 December, still opens if present) | unsloth/gemma-4-E2B-it-qat-GGUF @ 66a399f6 | 2620370976 | Apache 2.0 |
| gemma-4-E2B-it.litertlm, kept as model-wide.litertlm | litert-community/gemma-4-E2B-it-litert-lm @ c6a1202a | 2481831936 | Apache 2.0 |
| ~~ggml-bengaliai-whisper-medium-q5_0.bin~~ (replaced 28 December) | winshades/bengaliai-whisper-medium-ggml @ 11cf5cbd | 539257671 | Apache 2.0, original by Erdene-Ochir Tuguldur |
| model.int8.onnx, kept as model-ears-bangla.onnx | OpenVoiceOS-Model-Exports/ai4bharat-indicconformer-bn-onnx @ 46053d8f | 137677313 | MIT, original [IndicConformer](https://huggingface.co/ai4bharat/indicconformer_stt_bn_hybrid_ctc_rnnt_large) by AI4Bharat |
| backbone-ptq.gguf | Zyphra/ZONOS3-Mini @ 8843977b | 663150624 | Apache 2.0 |
| zac-keep2.gguf | same | 452325440 | Apache 2.0 |
| steer.gguf | same | 204960 | Apache 2.0 |

**The voice.** The 192 numbers in firefly.cpp were measured from speech made by the [SYSPIN Bengali female model](https://huggingface.co/codebucketsolutions/bolo-syspin-bengali-female) @ c344ee11 (MIT), trained on the SYSPIN recordings by SPIRE Lab, Indian Institute of Science, Bengaluru (CC BY 4.0). The credit is shown on the models page and must stay there. No recording is in the repo.

**Code in modules/voice.** ggml (MIT, Zyphra fork a05c9922), ZONOS3 decoder (MIT, 9d9dfaae, with changes for phone speed) and whisper.cpp from whisper.rn 0.7.4 (MIT). Texts are in android/src/main/cpp/licenses. Include them before any release.

**Added 28 December 2026.** assets/bangla-pieces.txt is the vocab.txt that comes with the IndicConformer export (MIT). Gradle fetches ONNX Runtime 1.32.0 (MIT, Microsoft) and LiteRT-LM 0.21.0 (Apache 2.0, Google). LiteRT-LM carries its licence and third-party notices in its package. ONNX Runtime does not, so add [its licence](https://github.com/microsoft/onnxruntime/blob/v1.32.0/LICENSE) before any release. Accuracy was measured on the Bengali part of [Google FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0), which is not in the repo.
