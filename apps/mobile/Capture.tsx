import React, { useEffect, useRef, useState } from "react";
import { AppState, Image, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
} from "expo-camera";
import {
  setAudioModeAsync,
  useAudioRecorder,
  RecordingPresets,
  useAudioRecorderState,
} from "expo-audio";
import { File } from "expo-file-system";
import { Action, Alert, Copy, Drift, Title, useLook } from "./kit";
import { Icon } from "./icons";
import { useGuard } from "./nav";
import { makeMedia } from "./media";
import { now, type Media } from "./store";

export function Capture({
  voice,
  save,
  hold,
  dictation = false,
}: {
  voice: boolean;
  dictation?: boolean;
  save: (media: Media) => Promise<boolean>;
  // Takes a voice note that stopped early, before the system can clear it.
  hold?: (media: Media) => Promise<void>;
}) {
  const { p } = useLook();
  const [camera, askCamera] = useCameraPermissions();
  const [mic, askMic] = useMicrophonePermissions();
  const [video, setVideo] = useState(false),
    [front, flip] = useState(false);
  const [ready, setReady] = useState(false),
    [rolling, roll] = useState(false),
    [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Media | null>(null);
  const view = useRef<CameraView>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 500);
  const started = useRef("");
  const temporary = useRef<string | null>(null);
  const live = useRef(true);
  // Expo pauses the recorder before we hear about the background, so its own
  // isRecording is already false by then. Remember it here instead.
  const taping = useRef(false);
  const clear = () => {
    try {
      if (temporary.current) {
        const f = new File(temporary.current);
        if (f.exists) f.delete();
      }
    } catch {}
    temporary.current = null;
  };
  useEffect(() => {
    live.current = true;
    const listener = AppState.addEventListener("change", (s) => {
      if (s === "active") return;
      view.current?.stopRecording();
      if (taping.current) void interrupted();
    });
    return () => {
      live.current = false;
      listener.remove();
      clear();
      if (taping.current) recorder.stop().catch(() => {});
      setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
  }, [recorder]);
  // A call, a lock or another app ends the recording but never discards it.
  async function interrupted() {
    taping.current = false;
    try {
      await recorder.stop();
      if (recorder.uri && !dictation) {
        temporary.current = recorder.uri;
        const media = makeMedia(
          "voice",
          recorder.uri,
          recorder.uri,
          started.current,
          "Voice note",
        );
        if (hold)
          await hold(media).then(clear, () => live.current && setDraft(media));
        else if (live.current) setDraft(media);
      }
    } catch {
    } finally {
      roll(false);
      setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
  }
  useGuard(() => {
    if (rolling) {
      void capture();
      return true;
    }
    if (!draft || busy || dictation) return false;
    Alert.alert(
      "Keep this " + (voice ? "recording" : video ? "video" : "photo") + "?",
      "It hasn’t been added to your memory yet.",
      [
        {
          text: "Keep it",
          onPress: () => void keepDraft(),
        },
        {
          text: "Let it go",
          style: "destructive",
          onPress: () => {
            clear();
            setDraft(null);
          },
        },
        { text: "Cancel", style: "cancel" },
      ],
    );
    return true;
  });
  async function keepDraft() {
    if (busy || !draft) return;
    setBusy(true);
    try {
      if (await save(draft)) clear();
    } finally {
      setBusy(false);
    }
  }
  function review(uri: string) {
    temporary.current = uri;
    if (!live.current) return clear();
    setDraft(
      makeMedia(
        voice ? "voice" : video ? "video" : "photo",
        uri,
        uri,
        started.current,
        voice ? "Voice note" : null,
      ),
    );
  }
  async function capture() {
    if (busy) return;
    if (rolling && !voice) {
      view.current?.stopRecording();
      return;
    }
    setBusy(true);
    try {
      if (!rolling) started.current = now();
      if (voice) {
        if (rolling) {
          taping.current = false;
          await recorder.stop();
          roll(false);
          await setAudioModeAsync({ allowsRecording: false });
          if (!recorder.uri) throw Error();
          review(recorder.uri);
        } else {
          await setAudioModeAsync({
            allowsRecording: true,
            playsInSilentMode: false,
          });
          await recorder.prepareToRecordAsync();
          recorder.record();
          taping.current = true;
          roll(true);
        }
      } else if (ready) {
        if (video) {
          roll(true);
          setBusy(false);
        }
        const result = video
          ? await view.current?.recordAsync({ maxDuration: 120 })
          : await view.current?.takePictureAsync({ quality: 0.95 });
        roll(false);
        if (!result?.uri) throw Error();
        review(result.uri);
      }
    } catch {
      roll(false);
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      if (live.current)
        Alert.alert(
          "Couldn’t capture this moment",
          "Check permissions and free space, or choose a file.",
        );
    } finally {
      setBusy(false);
    }
  }
  const button = (label: string, press: () => void, solid = false) => (
    <Action label={label} press={press} solid={solid} />
  );
  const text = (s: string) => <Copy center>{s}</Copy>;
  if (draft)
    return (
      <>
        {draft.kind === "photo" ? (
          <Image
            style={{ height: 380, width: "100%", borderRadius: 20 }}
            resizeMode="contain"
            source={{ uri: draft.source }}
          />
        ) : (
          text(voice ? "Voice note ready" : "Video ready")
        )}
        {text(draft.stamp || "")}
        {button(
          busy
            ? dictation
              ? "Transcribing…"
              : "Saving…"
            : dictation
              ? "Transcribe for review"
              : "Keep in this memory",
          () => void keepDraft(),
          true,
        )}
        {button("Discard and try again", () => {
          if (!busy) {
            clear();
            setDraft(null);
            setReady(false);
          }
        })}
      </>
    );
  if (!voice && !camera?.granted)
    return (
      <>
        {text("Use the camera for this memory. Nothing goes to your gallery.")}
        {button(
          "Allow camera",
          async () => {
            if (!(await askCamera()).granted)
              Alert.alert(
                "Camera unavailable",
                "Allow camera access in device settings or choose an existing photo.",
              );
          },
          true,
        )}
      </>
    );
  if ((voice || video) && !mic?.granted)
    return (
      <>
        {text(
          dictation
            ? "The permission screen may clear this private conversation and your draft. Cancel to keep your words first. If it closes, tap Record a message again."
            : "Use the microphone to record sound for this " +
                (voice ? "note." : "video."),
        )}
        {button(
          "Allow microphone",
          async () => {
            if (!(await askMic()).granted)
              Alert.alert(
                "Microphone unavailable",
                "Allow access in device settings or write a note.",
              );
          },
          true,
        )}
        {!voice && button("Photo instead", () => setVideo(false))}
      </>
    );
  return (
    <>
      {voice ? (
        <View
          style={{
            minHeight: 160,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Drift distance={rolling ? 7 : 3}>
            <View
              style={{
                width: 112,
                height: 112,
                borderRadius: 56,
                backgroundColor: rolling ? p.accent : p.wash,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 14,
              }}
            >
              <Icon name="mic" size={46} color={rolling ? p.paper : p.ink} />
            </View>
          </Drift>
          {rolling && (
            <Title size={30}>
              {Math.floor(state.durationMillis / 60000) +
                ":" +
                String(Math.floor(state.durationMillis / 1000) % 60).padStart(
                  2,
                  "0",
                )}
            </Title>
          )}
          {text(
            rolling
              ? "Listening. Pauses are part of it."
              : "Take your time. You can listen before you keep it.",
          )}
        </View>
      ) : (
        <View
          style={{
            borderWidth: 7,
            borderColor: "#ecdcc3",
            borderRadius: 22,
            height: 420,
            overflow: "hidden",
          }}
        >
          <CameraView
            key={String(video) + String(front)}
            style={{ flex: 1 }}
            ref={view}
            mode={video ? "video" : "picture"}
            facing={front ? "front" : "back"}
            videoQuality="720p"
            onCameraReady={() => setReady(true)}
            onMountError={() => Alert.alert("Camera unavailable")}
          />
        </View>
      )}
      {!voice && !rolling && (
        <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
          {button(video ? "Switch to photo" : "Switch to video", () => {
            setReady(false);
            setVideo(!video);
          })}
          {button("Flip camera", () => {
            setReady(false);
            flip(!front);
          })}
        </View>
      )}
      {video && text("Up to two minutes with sound")}
      {button(
        rolling
          ? "Stop recording"
          : voice
            ? "Record voice"
            : !ready
              ? "Preparing…"
              : video
                ? "Record video"
                : "Take photo",
        capture,
        true,
      )}
    </>
  );
}
