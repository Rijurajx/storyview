# Storyview

An early private scrapbook for Android and iOS, with a separate public river story. No account required. Optional on-device reflection and encrypted file export are available in the native build. The account service is a disabled-by-default prototype. No store release. Use fictional data while storage safeguards are under test. Uninstall or device loss can erase everything.

## Android development build

Storyview 0.1.0 runs on ARM64 Android devices with Android 7.0 or later. The APK uses development signing and includes the private scrapbook, capture, local playback and optional Firefly tools. Start with **Copy sample · By the river**. Use fictional entries for testing. See [device coverage and open checks](docs/QA.md).

Install the APK on a test device with `adb install -r Storyview-0.1.0-arm64.apk`. Check the downloaded file with `shasum -a 256 Storyview-0.1.0-arm64.apk`. The expected SHA-256 is `c2820f2d093993d6e996d9d0abb831e1ebfaebb73b7654a6a276477b4053ca0c`.

## Run from the directory containing AGENTS.md

Use Node 24.15, npm 11.12 and the checked-in lockfile. Install dependencies with network access including GitHub for llama.rn native frameworks. Commands below assume a macOS shell.

```sh
npm ci
npm run web
# In another terminal
npm run mobile
```

Open http://localhost:3000 for the introduction. Mobile starts offline Metro for a matching SDK 58 client. Use a native build with llama.rn and the backup config plugin. Expo Go lacks the required native modules. For a self-contained build follow the native steps below.

## Checks

```sh
npm run check
npm test
npm run build
npm run browser
```

The last command needs installed Google Chrome and free loopback port 3821. It starts the production site temporarily and writes fictional test screenshots under /tmp. For a persistent local preview after building use `npm run start -w apps/web -- -H 127.0.0.1`. Recreate the two sounds with `python3 scripts/water.py`.

## Android offline rehearsal

Install Android Studio with its JBR, SDK platform 37 and an ARM64 emulator. Start one test emulator. First Gradle build requires network access. Prebuild generates native projects, so keep native customisation in app.json and config plugins.

```sh
export ANDROID_HOME="$HOME/Library/Android/sdk"
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export PATH="$ANDROID_HOME/platform-tools:$PATH"
cd apps/mobile
EXPO_NO_TELEMETRY=1 CI=1 npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=3
adb install -r app/build/outputs/apk/release/app-release.apk
adb shell am start -n local.storyview.dev/.MainActivity
```

This local release variant uses development signing. Keep it out of stores. Choose **Copy sample** or **New board**. Try the [restart procedure](docs/QA.md).

## iOS

On macOS with Xcode 26.5, the first two commands generate native sources and a JS bundle. Native launch also needs CocoaPods, an installed simulator runtime and the third command, still unverified here.

```sh
cd apps/mobile
EXPO_NO_TELEMETRY=1 CI=1 npx expo prebuild --platform ios --no-install
EXPO_NO_TELEMETRY=1 CI=1 npx expo export --platform ios
npx expo run:ios --configuration Release
```

## Resume

Read [AGENTS.md](AGENTS.md), [the brief](Storyview-Codex-Brief.md), [handoff](docs/HANDOFF.md), [queue](docs/TASKS.md) and all design references before editing. The brief describes future capabilities. See [QA](docs/QA.md) for actual coverage.

## Exploring the river revision

On the website select **Boards** or open the main photograph. Drag the pearl between the sun and moon. Open each print, play the river with the record, or open the envelope and edit the postcard. **Fold & save** creates a local PNG. Leaving the chapter discards the draft. The sample is fictional.

On mobile use **Copy sample · By the river** for illustrated memories. Existing boards are preserved without adding fictional photographs. Pick **Sound & light** to switch between System, Day and Night. The [visual evidence](docs/evidence/) includes both original and revised captures.

## Making a memory

1. Open **My boards**, create a board and add a memory, or open **Paper boats** inside a sample copy.
2. Use **＋ Add** as often as you like. Capture a photo or short video, choose photos or videos, browse Files for local audio, record your voice, write or add a letter. Online storage appears only through installed system providers. Choose the files individually. A provider may download your selections.
3. Use **Date & place** or open an attachment and tap its details. Enter the local time and a place, or request the current position. Add a caption to tell Firefly what matters. Link a song on the board, memory or media. Provider playback requires a separate network action and may be unavailable.
4. Revisit entries from **Places** or **Songs** on My boards. Connect memories with **Threads**. In **Firefly** optionally download the verified 398 MB model. Select up to five details including any from one direct thread. Tap the focus, ask a question, then keep your own words as a note. Each visit starts with access off.
5. In **My boards → Backup & restore**, generate and save a random recovery code separately. Save an encrypted file to a dedicated folder. Restore with the same code to add copies. Never use a memorable substitute or lose the code. There is no reset. External copies survive local edits and removal.

For the optional account prototype, read [the private deployment notes](services/README.md). Test separately with `node services/check-vault.mjs` on loopback.

## Optional on-device AI

Use an updated native build. The local Expo module lives in apps/mobile/modules/keepsake and must remain in source control. Rebuild both native projects after adding it. The website never opens the mobile library.

1. Open **My boards → On-device AI**. Install just the models you want. Voice is 44 MB, Photos & film is 279 MB and Firefly is 398 MB. Allow additional room for staging and inference. These models need no account. Downloads contact Hugging Face. Removal is on the same screen.
2. To install from Files offline, transfer the exact supported files from a trusted machine. Use [Whisper ggml-tiny-q8_0.bin](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1), [SmolVLM-256M-Instruct-Q8_0.gguf and its matching Q8_0 mmproj](https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF/tree/b9e4379657e1450d04d02eec8e345667265b0a00), or [Qwen2.5-0.5B-Instruct-Q4_K_M.gguf](https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/tree/41ba88dbac95fed2528c92514c131d73eb5a174b). The app checks the size and digest of each. Choose **Install verified models from Files**. Select both vision files together.
3. Open the attachment and tap its date, place or caption. In **When & where** choose a description or transcription. Videos support three separate frames and speech. Voice processing covers the first two minutes. Correct the draft, tap **Append to caption**, then **Save details**. Saved text is included in manual backups.
4. In a memory open **Firefly**. From **Places** select a name and choose **Talk to**. From **Songs** choose **Talk to** under the track. Choose a tone and optionally use **Choose details** to include up to five passages. The model gets the subject name, selected passages and recent turns. Streaming providers and audio tracks are never fetched for chat.
5. Write or tap **Record a message**, review the transcript and tap **Send on this device**. Replies appear as text with optional playback. The first microphone permission prompt can clear chat on Android. The tone persists. Conversation clears when leaving or backgrounding. Keep your words as a note before leaving. Responses are creative and may invent details. Check against the source.

## Listening to Firefly

Open **Sound & light**, disable mute and set master volume above zero. **Preview spoken replies** reads a sample sentence. In chat, use **Listen to reply** and **Stop reading**. This sends just the chosen reply to the installed system speech service. Android requires a preinstalled default engine with an offline voice for the device language. iOS requires an installed Apple voice for the current speech language. Missing or incompatible voices leave text usable. Nothing is read automatically. Full native builds are required.
