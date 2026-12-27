# Storyview

An early private scrapbook for Android and iOS, with a separate public river story. No account required. Optional on-device reflection and encrypted file export are available in the native build. The account service is a disabled-by-default prototype. No store release. Use fictional data while storage safeguards are under test. Uninstall or device loss can erase everything.

## Android development build

Storyview 0.1.0 runs on ARM64 Android devices with Android 7.0 or later. The APK uses development signing and includes the private scrapbook, capture, local playback and optional Firefly tools. Start with **Copy sample · By the river**. Use fictional entries for testing. See [device coverage and open checks](docs/QA.md).

Install the APK on a test device with `adb install -r Storyview-0.1.0-arm64.apk`. Check the downloaded file with `shasum -a 256 Storyview-0.1.0-arm64.apk`. The expected SHA-256 is `c2820f2d093993d6e996d9d0abb831e1ebfaebb73b7654a6a276477b4053ca0c`.

For a smaller transfer, use `Storyview-0.1.0-arm64-compressed.apk` (73 MiB). Its SHA-256 is `eb4b08b0688285331f4b1fc9d8348c4f6ba3bc22fbc7a2d1dede9e8b1c643c85`. Add `-Pexpo.useLegacyPackaging=true` to the Gradle build command to compress the native libraries. When opening through Google Drive stalls, download the file first and open it from Downloads.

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
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a -Pexpo.useLegacyPackaging=true --max-workers=3
adb install -r app/build/outputs/apk/release/app-release.apk
adb shell am start -n local.storyview.dev/.MainActivity
```

This local release variant uses development signing. Keep it out of stores. Choose the sample board or **New board**. Try the [restart procedure](docs/QA.md).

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

The website is one long page. **Begin with sound** starts the music and river, the small window at the top turns day into night, and the bar at the bottom moves between chapters. Touch the water, slide the bench from 2012 to 2026, drag the papers on the table or tap to open them, and write the postcard. **Fold & save** creates a PNG on your device.

On the website, **Voices** shows three written conversations with captions. On mobile, open the sample board for illustrated memories. Existing boards are preserved without adding fictional photographs. Use **Settings** to switch between Match phone, Day and Night. The [visual evidence](docs/evidence/) includes both original and revised captures.

## Finding your way

**Boards, Moments, Places** and **Songs** are always in the bar at the bottom. **＋** adds to the page you are on. **⋯** holds rename, song and delete. The back button names the page it returns to.

- **Table.** On a board, hold a memory to move it. Let go without moving to get buttons for nudging, bringing forward and tying a thread. The list button shows the same board in order.
- **Seasons and feelings.** Tap the chips at the top of a memory. Filter by them in Moments.
- **Then & now.** Open it from Moments or a place to set two kept years or seasons side by side, or one over the other.
- **After a visit.** On a place, tap **I was just there**. Or choose **Set this up** to be invited after you leave. That needs notifications and location “all the time”. It is off until you turn it on.
- **Unfinished words and recordings** wait on Boards.

Regenerate the icon and splash with `node apps/mobile/assets/brand/make.mjs`.

## Making a memory

1. Open **Boards**, create a board and add a memory, or open **Paper boats** inside a sample board.
2. Use **＋** as often as you like. Capture a photo or short video, choose photos or videos, open another gallery such as Google Photos (Android), browse Files for photos, videos and recordings, add music, record your voice, write or add a letter. Online storage appears only through installed system providers. Choose the files individually. A provider may download your selections.
3. Tap **When?** or **Where?**, or open an attachment and tap its details. Choose a year, month, day or time, and name a place. You can also save the exact spot. Add a caption to tell Firefly what matters. Link a song on the board, memory or media. See Songs and the player below.
4. Revisit entries from **Moments**, **Places** or **Songs**. Tie memories together from **⋯** or on the table. In **Sit with this memory** you can talk with the optional Firefly, then keep your own words as a note.
5. In **Settings → Backup & restore**, generate and save a random recovery code separately. Save an encrypted file to a dedicated folder. Restore with the same code to add copies. Never use a memorable substitute or lose the code. There is no reset. External copies survive local edits and removal.

For the optional account prototype, read [the private deployment notes](services/README.md). Test separately with `node services/check-vault.mjs` on loopback.

## Firefly, the optional on-device AI

Use a native build. The local module in apps/mobile/modules/keepsake must stay in source control, and native projects need rebuilding after it changes.

1. Open **Settings → Models & what it has seen**. Choose **Firefly, full** (1.9 GB, for phones with 6 GB of memory or more) or **Firefly, light** (679 MB). **Listening** (190 MB) turns voice into text. The app suggests a size for the phone. Downloads come from Hugging Face, can pause and resume, and are checked against a pinned SHA-256. Removal is on the same page.
2. To install offline, copy the exact files listed in [ASSETS.md](docs/ASSETS.md) to the phone and choose **Add model files from this phone**.
3. Talk from a memory (**Sit with this memory**), a board (**⋯ → Talk about this board**), a place, a song, or **Talk with Firefly** on Boards. Beside a memory it looks at anything new first. Elsewhere it answers at once and offers **Look at what’s new**. **Look at all now** on the models page does everything at once.
4. **⋯ → What Firefly knows here** shows the pages it looks at. It reads them only when a message is about your own life. Everyday chat is answered without the scrapbook. Open an attachment's details to correct what it saw or heard. **Keep it from Firefly** on a board makes that board private.
5. Conversations are kept on the phone until you choose **Forget**. They are not in backups. Firefly can be wrong, and says it is an AI. The light size is weakest on facts, languages other than English, and long talks.

### Talking out loud, in Bengali and English (Android)

Voice mode needs three downloads from the same page: **Firefly’s voice** (1.1 GB), a mind, and ears. For Bengali choose **Firefly, Bengali and English** (2.5 GB) and **Listening in Bengali** (138 MB). For English alone, any mind and **Listening** will do. A phone with 8 GB of memory is advised. If you had these from a version before 28 December 2026, download both again: the new ones are quicker and take the place of the old.

Tap the round wave button beside the message box. Firefly listens, answers aloud, and listens again until you press **End**. Tap the circle to interrupt, or simply speak if you wear earphones. Choose **বাংলা + English**, **English** or **Other** at the bottom. The microphone goes off after a long silence and when you leave the app. No sound is saved, but the words join the conversation. Typed Bengali works in Bengali letters and in English letters (“ami khub klanto”), and is answered in Bengali letters.

The speech engine is C++ in apps/mobile/modules/voice and is built by Gradle with NDK 27.1.12297006 and CMake, for ARM64 only. Its tests on a computer or a connected phone are android/src/main/cpp/check/try.cpp and hear.cpp, built by adding `-DTRY=` and `-DHEAR=` with their full paths to CMake.

## Songs and the player

**＋ → Music** lists the music on the phone (Android asks for audio access) or opens Files. A memory, photo or board can also carry a song: **Give it a song**, then pick a file or paste a link. Files play in Storyview's own player, with a small bar above the tabs, and continue in the background and on the lock screen. YouTube and Spotify links play in the same page through each service's official embedded player, only after you press play, and stop when the page closes. Other links open their own app.

## Listening to Firefly

Open **Settings**, turn off **Silence everything** and set the overall volume above zero. **Hear a voice** reads a sample sentence. In chat, use **Listen to reply** and **Stop reading**. When Firefly’s voice is downloaded it reads the reply. Otherwise the chosen reply goes to the installed system speech service. Android requires a preinstalled default engine with an offline voice for the device language. iOS requires an installed Apple voice for the current speech language. Missing or incompatible voices leave text usable. Nothing is read automatically. Full native builds are required.
