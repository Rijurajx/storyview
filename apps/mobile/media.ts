import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { launchImageLibraryAsync } from "expo-image-picker";
import { native, type DeviceSong } from "./LocalAI";
import { exifDate, type Media, type MediaKind } from "./store";
export function makeMedia(
  kind: MediaKind,
  source: string,
  filename: string,
  stamp: string | null,
  caption: string | null = null,
): Media {
  const suffix =
    kind === "photo"
      ? "jpg"
      : kind === "voice"
        ? "m4a"
        : filename.split(".").pop()?.toLowerCase();
  const name =
    Date.now() + "-" + Math.random().toString(36).slice(2) + "." + suffix;
  return { kind, source, name, stamp, caption };
}
// "photos" is the phone's own picker, which includes Google Photos when it is
// the phone's cloud library. "gallery" offers any gallery app on the phone.
export type From = "photos" | "gallery" | "files" | "music";
export const hasGalleries = () => {
  try {
    return native.galleries() > 0;
  } catch {
    return false;
  }
};
const songName = async (uri: string, filename: string) => {
  const tags = await native.tags(uri).catch(() => null);
  const title = tags?.title?.trim() || filename.replace(/\.[^.]+$/, "");
  const artist = tags?.artist?.trim();
  return artist ? title + "\n" + artist : title;
};
export async function chooseMedia(from: From) {
  if (from === "files" || from === "music") {
    const result = await getDocumentAsync({
      type: from === "music" ? "audio/*" : ["image/*", "video/*", "audio/*"],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return [];
    const chosen: Media[] = [];
    for (const asset of result.assets) {
      const kind = asset.mimeType?.startsWith("image/")
        ? "photo"
        : asset.mimeType?.startsWith("video/")
          ? "video"
          : "audio";
      const named =
        kind === "audio" ? await songName(asset.uri, asset.name) : null;
      // Phone recorders save .m4a with no artist. That is a voice, not a song.
      const recorded =
        from === "files" &&
        !!named &&
        !named.includes("\n") &&
        /\.m4a$/i.test(asset.name);
      chosen.push(
        makeMedia(
          recorded ? "voice" : kind,
          asset.uri,
          asset.name,
          null,
          named,
        ),
      );
    }
    return chosen;
  }
  if (from === "gallery")
    return (await native.gallery()).map((x) =>
      makeMedia(
        x.type.startsWith("video/") ? "video" : "photo",
        x.uri,
        x.uri,
        exifDate(x.taken),
      ),
    );
  const result = await launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit: 30,
    exif: true,
    videoExportPreset: 0,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) =>
    makeMedia(
      asset.type === "video" ? "video" : "photo",
      asset.uri,
      /\.(mp4|mov|m4v|webm)$/i.test(asset.uri)
        ? asset.uri
        : asset.fileName || "clip.mp4",
      exifDate(asset.exif?.DateTimeOriginal),
    ),
  );
}
// A copy of a song from the phone's music library, ready to be kept.
export async function borrow(song: DeviceSong) {
  const media = makeMedia(
    "audio",
    "",
    song.name || "song.mp3",
    null,
    song.artist ? song.title + "\n" + song.artist : song.title,
  );
  const copy = new File(Paths.cache, media.name);
  await native.bring(song.uri, copy.uri);
  return { ...media, source: copy.uri };
}
