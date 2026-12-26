import React, { useEffect, useRef, useState } from "react";
import { Alert, AppState, Image, Text, View } from "react-native";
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
import { Action, type Palette } from "./Details";
import { makeMedia } from "./media";
import { now, type Media } from "./store";

export function Capture({
  voice,
  p,
  save,
  dictation = false,
}: {
  voice: boolean;
  dictation?: boolean;
  p: Palette;
  save: (media: Media) => Promise<boolean>;
}) {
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
      if (recorder.isRecording)
        recorder
          .stop()
          .catch(() => {})
          .finally(() => {
            roll(false);
            setAudioModeAsync({ allowsRecording: false });
          });
    });
    return () => {
      live.current = false;
      listener.remove();
      clear();
      if (recorder.isRecording) recorder.stop().catch(() => {});
      setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
  }, [recorder]);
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
    <Action p={p} label={label} press={press} solid={solid} />
  );
  const text = (s: string) => (
    <Text
      style={{
        fontSize: 17,
        color: p.soft,
        lineHeight: 25,
        textAlign: "center",
      }}
    >
      {s}
    </Text>
  );
  if (draft)
    return (
      <>
        {draft.kind === "photo" ? (
          <Image
            style={{ height: 330, width: "100%" }}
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
          async () => {
            if (busy) return;
            setBusy(true);
            try {
              if (await save(draft)) clear();
            } finally {
              setBusy(false);
            }
          },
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
          <Text style={{ fontSize: 46, color: p.ink }}>◉</Text>
          {text(
            rolling
              ? "Recording · " + Math.floor(state.durationMillis / 1000) + " s"
              : "Take your time.",
          )}
        </View>
      ) : (
        <View
          style={{
            borderWidth: 7,
            borderColor: "#ecdcc3",
            height: 365,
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
