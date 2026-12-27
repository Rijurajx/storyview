# Storyview · Codex build brief

*What if the places you loved could remember you too?*

## Start here, Codex

Build Storyview for Android and iOS, plus a separate public introductory website. Begin by inspecting the repository, its instructions and the four visual references. Use the existing stack where it works. In an empty repo use the defaults below. Write down the plan, then implement and test the first working slice in the same session. Continue in dependency order as time allows. Preserve unrelated work. Never claim a feature works based on a mockup.

Keep the project understandable without this conversation. Maintain root AGENTS.md, this brief, docs/DESIGN.md, docs/ARCHITECTURE.md, docs/TASKS.md, docs/DECISIONS.md, docs/QA.md and docs/HANDOFF.md alongside the code. Create missing files if given only this brief. Merge existing instructions carefully. Read the handoff and task list before every session. End each meaningful change by recording actual status, files, verification, unresolved risks and the next executable step. Keep the product vision distinct from shipped capabilities.

## What someone should feel

Imagine returning to Prinsep Ghat after years away. You sit by the river. Storyview stays quiet. Later, after you leave, an invitation appears. You open a voice note from July, find a photo of a paper boat, and remember your father folding the corners twice. You can say something, write a letter, or close it. All three are good outcomes.

The product is a private scrapbook of places across time. Give the user control over when to remember. No streaks, feeds, followers, guilt, forced sign-in, autoplay or pressure to confide. Keep emotionally heavy stories optional. Build the experience so it still feels complete when every optional permission is declined.

## What lives where

**The app is the product.** Users create boards, capture favourite places, connect memories, explore changes across seasons and years, and reflect after visits. Support light, dark and system appearance. The app works offline on first use with manual entry. Start on My boards. Offer a quiet Map view and chronological Moments view of the same material.

**The website introduces the product.** Tell one story through a responsive interactive landscape. Let visitors explore a curated example board, listen to a sample, try a postcard locally and discover the app. Keep personal accounts, cloud libraries and board editing out of the site. Use real store destinations only when available. Until then state the release status honestly.

## The mental model

A **board** is a collection such as *By the river*. It can span places and years and carry its own favourite song. A **memory** is one movable board element, such as *Paper boats*. It groups any mix of text, letters, photos, short video, voice notes, feelings and song links. A photograph may have its own song even when the board already has one. Keep those choices independent. Name a place once and reuse it across visits and boards. Show approximate or unknown dates honestly.

1. Create a board, add a memory and optionally choose a place by name, map or current position. Support a photo, one sentence or a recording as a complete first memory.
2. Arrange memory stacks freely. Link two stacks with a curved thread and optional explanation. Save positions, layering and links. Provide a list and accessible actions for everything normally done by dragging.
3. Open a stack to browse and reorder its parts. Let people edit, remove, undo, listen or write. Open a photo to see its song and revisit other moments at that place. Let users link a song to a board, memory or photo by pasting a link and entering a title. Show the destination before leaving the app.
4. Scrub seasons and years to revisit actual saved moments. Never fabricate a missing year or alter someone's photo to imply an event happened. Show a gentle empty state. Keep theme, season and year independent.
5. Offer optional visit prompts, on-device reflections, selected photo import and encrypted backup separately. Explain each at the moment it becomes useful.

## Shared emotional interactions

| Motif | Intro site | Private app |
| --- | --- | --- |
| Window of time | Move from two children on a bench in 2012 to the same empty bench in 2026 | Navigate saved memories by date and season |
| Letters on the wind | Catch and unfold a fictional letter | Open a saved letter, compose a new one, or turn resurfacing off |
| A place speaks | Play a scripted, captioned example | Play your own note or ask for an optional local reflection |
| Fireflies | Reveal sample stories, then gather into a quiet closing landscape | Each light opens a real memory. Cluster dense groups and offer a list |
| A letter to somewhere | Fold and download a postcard locally | Attach a letter or import a saved postcard into a memory |
| Returning | With local preference enabled, remember season and last visit | After departure, offer one invitation with a dismiss action |
| Soundscape | Optional river, rainfall, breeze and distant evening sounds | Optional per-board ambience, quiet while listening or recording |

End the website with “Where would you go if you could visit a memory?” and a bookmark leading to the download options. Let visitors skip straight there.

## Motion, sound and visual identity

Use the four supplied bundles as art direction. Build real components with selectable text, semantic controls and responsive layouts. Never place an entire mockup behind invisible buttons. Keep the warm paper, river palette, handwritten details, serif headlines, fine ink paths and golden fireflies. Give controls a soft, bubbly response through small compressions and spring releases. Keep scenery slower than gestures. Avoid bouncing paragraphs or continuous camera movement. Support reduced motion and a still scene.

Start silent. Both products need a reachable master mute, adjustable volume, separate effects and ambience levels, and persistent local preferences. Use soft original or licensed paper, water and glass sounds. Respect system silence, avoid layering rapid sounds, pause when hidden, and stop sound before recording. Playback of voice notes is explicit. Song links never autoplay or fetch previews in the background.

## Trust and engineering

Keep private content, coordinates, files, derived context and AI inference on the device by default. No trackers, remote fonts, automatic uploads, remote inference fallback or transmission of memories to the website. Treat downloads, external song links, user-selected cloud imports and optional backup as distinct, clearly disclosed actions. Avoid network map tiles that reveal a saved location. A named-place list must work without maps. Account backup is off by default. Explain that without backup or an export, device loss or uninstall can lose memories.

Offer a small, removable on-device model only on request. Let users choose a board or individual memories and revoke that choice. Use their words to ask a tentative question, with a link to its source. Do not diagnose, invent feelings, imitate absent people or speak as if the model observed a visit. A firefly beside a memory can invite a reply. The user can ignore or disable it. Preserve an equally good manual experience.

*Scope change, 27 December 2026, asked for by the user.* Firefly should also talk out loud, hands-free, in a natural voice with feeling, in Bengali, English and both mixed, with a Kolkata accent, and understand Bengali in Bengali or English letters. Firefly should understand every board, photo, video, song, letter and recording, remember earlier talks and the feelings people chose, hold emotional conversations and begin them. So it now knows all boards by default once its model is installed. Each board can be kept from it, everything it reads can be seen and corrected, and conversations can be forgotten. It still runs only on the phone, never infers a feeling as fact and never imitates a person. Songs linked to a memory play in Storyview's own player.

*Added 28 December 2026, asked for by the user.* Firefly should answer quickly in text and voice on a mid-range phone, never make the app feel stuck, and hear Bengali accurately.

Suggested starting stack for a new repo is TypeScript, React Native and Expo development builds for mobile, SQLite and private files, native adapters as needed, and Next.js for the public site. Share visual tokens and synthetic fixtures only where useful. Confirm dependency compatibility before installation. Ship no backend dependency for the core app.

## First working slice

Build a local board with two connected memories. Open Paper boats, add a photo and text, attach different board and photo song links, close the app and verify everything survives an offline restart. Create the matching responsive website hero with an accessible chapter index, time scrubber, day/night arc and mute/volume control. Use synthetic content. Test both themes, reduced motion, denied permissions and narrow screens. Document the actual commands and evidence. Then proceed through the tracked backlog. Do not let AI, accounts or store publication delay the core experience.

## Visual revision · 25 December 2026
Use reference 02 as the day and night environment for the website. Change actual light sources, reflections and objects smoothly. Carry realistic photographic prints, tape, vinyl and paper into app screens. Preserve readable, interactive controls and the original private boundaries.

## Capture and reflection revision
A memory brings together photos, videos, timestamps, place, songs, voice, letters and replies. Capture inside the themed app or choose media from system photo and file providers. Play local songs in context. Support Spotify and YouTube Music links with explicit provider boundaries. Treat places and parts as addressable sources for optional on-device conversation. Keep accounts and backup independent and optional.

## Local understanding and dialogue · 26 December 2026
Offer optional on-device review of photos, video and voice recordings. A person can address a memory, a place or a song, type or speak, choose its tone, and have a continuing exchange while it is open. Make the creative voice explicit. Avoid impersonation, invented biographical facts and emotional dependency. Let people check and correct generated material before saving it. An attachment alone never grants AI access.

## Navigation and scrapbook revision · 26 December 2026

The user asked for free board arrangement, seasons and feelings, year comparisons, visit prompts and the website's Voices chapter, then for the whole app flow to be rethought so nobody gets lost. The app must stay soothing, feel bubbly under the finger, and offer clear options, paging and reach. It gets its own icon, splash and page transitions. Boards and memories can be renamed and deleted with Undo. Unfinished words and interrupted recordings survive. A missing file no longer stops a backup. The check for invented details covers ten languages. Background location is allowed only for a place the person turns on, after an explanation. See docs/DESIGN.md and D21–D30.
